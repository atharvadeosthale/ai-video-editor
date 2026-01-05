import { BrowserWindow } from 'electron'
import { promises as fs } from 'fs'
import * as path from 'path'
import { CutDecision, Highlight, IPC_CHANNELS, VideoProject } from '../../shared/types'
import { ffmpegService } from './ffmpeg.service'

/**
 * Segment representing a portion of video to keep
 */
export interface KeptSegment {
  start: number
  end: number
}

/**
 * EDL Event entry for CMX 3600 format
 */
interface EDLEvent {
  eventNumber: number
  reelName: string
  trackType: string
  editType: string
  sourceIn: string
  sourceOut: string
  recordIn: string
  recordOut: string
}

/**
 * Export service for video and EDL export operations
 */
export class ExportService {
  /**
   * Calculate segments to keep based on cuts
   * Returns the inverse of cut regions
   * @param duration - Total video duration in seconds
   * @param cuts - Array of accepted cuts
   * @returns Array of segments to keep
   */
  getKeptSegments(duration: number, cuts: CutDecision[]): KeptSegment[] {
    if (cuts.length === 0) {
      return [{ start: 0, end: duration }]
    }

    // Sort cuts by start time
    const sortedCuts = [...cuts].sort((a, b) => a.startTime - b.startTime)

    // Merge overlapping cuts
    const mergedCuts: { start: number; end: number }[] = []
    for (const cut of sortedCuts) {
      if (mergedCuts.length === 0) {
        mergedCuts.push({ start: cut.startTime, end: cut.endTime })
      } else {
        const last = mergedCuts[mergedCuts.length - 1]
        if (cut.startTime <= last.end) {
          // Overlapping, merge them
          last.end = Math.max(last.end, cut.endTime)
        } else {
          mergedCuts.push({ start: cut.startTime, end: cut.endTime })
        }
      }
    }

    // Calculate kept segments (inverse of cuts)
    const segments: KeptSegment[] = []
    let currentStart = 0

    for (const cut of mergedCuts) {
      if (cut.start > currentStart) {
        segments.push({
          start: currentStart,
          end: cut.start
        })
      }
      currentStart = cut.end
    }

    // Add final segment if there's content after the last cut
    if (currentStart < duration) {
      segments.push({
        start: currentStart,
        end: duration
      })
    }

    // Filter out segments that are too short (less than 0.1 seconds)
    return segments.filter((seg) => seg.end - seg.start >= 0.1)
  }

  /**
   * Convert seconds to SMPTE timecode format (HH:MM:SS:FF)
   * @param seconds - Time in seconds
   * @param fps - Frame rate (default 30)
   * @returns SMPTE timecode string
   */
  private secondsToTimecode(seconds: number, fps: number = 30): string {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)
    const frames = Math.floor((seconds % 1) * fps)

    return [
      hours.toString().padStart(2, '0'),
      minutes.toString().padStart(2, '0'),
      secs.toString().padStart(2, '0'),
      frames.toString().padStart(2, '0')
    ].join(':')
  }

  /**
   * Generate CMX 3600 EDL file content
   * @param project - Video project with cuts information
   * @returns EDL file content as string
   */
  generateEDL(project: VideoProject): string {
    const title = project.fileName.replace(/\.[^/.]+$/, '') // Remove extension
    const fps = project.metadata?.fps || 30
    const duration = project.metadata?.duration || 0

    // Get accepted cuts
    const acceptedCuts = project.cuts.filter((cut) => cut.status === 'accepted')
    const segments = this.getKeptSegments(duration, acceptedCuts)

    // EDL Header
    const lines: string[] = [
      `TITLE: ${title}`,
      `FCM: NON-DROP FRAME`,
      ''
    ]

    // Calculate record timeline
    let recordPosition = 0

    // Generate EDL events
    segments.forEach((segment, index) => {
      const eventNumber = (index + 1).toString().padStart(3, '0')
      const segmentDuration = segment.end - segment.start

      const event: EDLEvent = {
        eventNumber: index + 1,
        reelName: 'AX', // Standard placeholder reel name
        trackType: 'V', // Video track
        editType: 'C', // Cut transition
        sourceIn: this.secondsToTimecode(segment.start, fps),
        sourceOut: this.secondsToTimecode(segment.end, fps),
        recordIn: this.secondsToTimecode(recordPosition, fps),
        recordOut: this.secondsToTimecode(recordPosition + segmentDuration, fps)
      }

      // Format: 001  AX       V     C        00:00:00:00 00:00:10:00 00:00:00:00 00:00:10:00
      lines.push(
        `${eventNumber}  ${event.reelName.padEnd(8)} ${event.trackType.padEnd(5)} ${event.editType}        ${event.sourceIn} ${event.sourceOut} ${event.recordIn} ${event.recordOut}`
      )

      // Add source file comment
      lines.push(`* FROM CLIP NAME: ${project.fileName}`)
      lines.push('')

      recordPosition += segmentDuration
    })

    // Add cuts summary as comments
    lines.push('* CUTS APPLIED:')
    acceptedCuts.forEach((cut, index) => {
      const startTC = this.secondsToTimecode(cut.startTime, fps)
      const endTC = this.secondsToTimecode(cut.endTime, fps)
      lines.push(`* ${index + 1}. ${cut.type.toUpperCase()} - ${startTC} to ${endTC}: ${cut.reason}`)
    })

    return lines.join('\n')
  }

  /**
   * Export video with cuts applied
   * @param inputPath - Path to source video
   * @param outputPath - Path for output video
   * @param cuts - Array of accepted cuts to apply
   * @param options - Export options (format, quality)
   * @param onProgress - Progress callback (0-100)
   */
  async exportVideo(
    inputPath: string,
    outputPath: string,
    cuts: CutDecision[],
    options: { videoFormat?: string; quality?: string } = {},
    onProgress?: (percent: number) => void
  ): Promise<void> {
    // Get video metadata for duration
    const metadata = await ffmpegService.getMetadata(inputPath)
    if (!metadata) {
      throw new Error('Failed to get video metadata')
    }

    // Calculate segments to keep
    const segments = this.getKeptSegments(metadata.duration, cuts)

    if (segments.length === 0) {
      throw new Error('No content remaining after cuts')
    }

    // Use FFmpeg service for export
    await ffmpegService.exportWithCuts(
      inputPath,
      outputPath,
      segments,
      onProgress || (() => {})
    )
  }

  /**
   * Get segments from highlights (highlights define what to KEEP)
   * @param highlights - Array of highlights
   * @returns Array of segments to keep
   */
  getHighlightSegments(highlights: Highlight[]): KeptSegment[] {
    if (highlights.length === 0) {
      return []
    }

    // Sort highlights by start time
    const sortedHighlights = [...highlights].sort((a, b) => a.startTime - b.startTime)

    // Merge overlapping highlights
    const mergedSegments: KeptSegment[] = []
    for (const highlight of sortedHighlights) {
      if (mergedSegments.length === 0) {
        mergedSegments.push({ start: highlight.startTime, end: highlight.endTime })
      } else {
        const last = mergedSegments[mergedSegments.length - 1]
        if (highlight.startTime <= last.end) {
          // Overlapping, merge them
          last.end = Math.max(last.end, highlight.endTime)
        } else {
          mergedSegments.push({ start: highlight.startTime, end: highlight.endTime })
        }
      }
    }

    // Filter out segments that are too short (less than 0.1 seconds)
    return mergedSegments.filter((seg) => seg.end - seg.start >= 0.1)
  }

  /**
   * Export video with only highlights (keeping only highlight segments)
   * @param inputPath - Path to source video
   * @param outputPath - Path for output video
   * @param highlights - Array of highlights to include
   * @param options - Export options (format, quality)
   * @param onProgress - Progress callback (0-100)
   */
  async exportHighlights(
    inputPath: string,
    outputPath: string,
    highlights: Highlight[],
    options: { videoFormat?: string; quality?: string } = {},
    onProgress?: (percent: number) => void
  ): Promise<void> {
    // Calculate segments to keep from highlights
    const segments = this.getHighlightSegments(highlights)

    if (segments.length === 0) {
      throw new Error('No highlights to export')
    }

    // Use FFmpeg service for export
    await ffmpegService.exportWithCuts(
      inputPath,
      outputPath,
      segments,
      onProgress || (() => {})
    )
  }

  /**
   * Send export progress to renderer
   * @param progress - Progress percentage
   * @param message - Status message
   * @param status - Current status
   */
  sendProgress(
    progress: number,
    message: string,
    status: 'idle' | 'processing' | 'complete' | 'error'
  ): void {
    const windows = BrowserWindow.getAllWindows()
    windows.forEach((window) => {
      window.webContents.send(IPC_CHANNELS.EXPORT_PROGRESS, {
        progress,
        message,
        status
      })
    })
  }

  /**
   * Save EDL file to disk
   * @param outputPath - Path for output EDL file
   * @param content - EDL content
   */
  async saveEDL(outputPath: string, content: string): Promise<void> {
    // Ensure directory exists
    const dir = path.dirname(outputPath)
    await fs.mkdir(dir, { recursive: true })

    // Write EDL file
    await fs.writeFile(outputPath, content, 'utf-8')
  }

  /**
   * Get estimated output duration
   * @param duration - Total video duration
   * @param cuts - Accepted cuts
   * @returns Estimated output duration in seconds
   */
  getEstimatedOutputDuration(duration: number, cuts: CutDecision[]): number {
    const segments = this.getKeptSegments(duration, cuts)
    return segments.reduce((total, seg) => total + (seg.end - seg.start), 0)
  }

  /**
   * Format duration for display
   * @param seconds - Duration in seconds
   * @returns Formatted string (e.g., "5:32" or "1:23:45")
   */
  formatDuration(seconds: number): string {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`
  }
}

// Singleton instance
export const exportService = new ExportService()
