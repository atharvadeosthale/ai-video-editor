import ffmpeg from 'fluent-ffmpeg'
import { promises as fs } from 'fs'
import * as os from 'os'
import * as path from 'path'
import { getFFmpegPath, getFFprobePath } from '../utils/binary-paths'

/**
 * Screenshot service for capturing video frames
 */
export class ScreenshotService {
  private initialized = false

  constructor() {
    this.initialize()
  }

  /**
   * Initialize FFmpeg with binary paths
   */
  private initialize(): void {
    if (this.initialized) return

    try {
      const ffmpegPath = getFFmpegPath()
      const ffprobePath = getFFprobePath()

      ffmpeg.setFfmpegPath(ffmpegPath)
      ffmpeg.setFfprobePath(ffprobePath)

      this.initialized = true
    } catch (error) {
      console.error('Failed to initialize FFmpeg paths:', error)
      throw new Error('FFmpeg initialization failed. Ensure FFmpeg binaries are available.')
    }
  }

  /**
   * Capture a single frame at the specified timestamp
   * @param videoPath - Path to the video file
   * @param timestamp - Time in seconds
   * @returns Base64 encoded PNG image with data URI prefix
   */
  async capture(videoPath: string, timestamp: number): Promise<string> {
    const tempDir = os.tmpdir()
    const tempFile = path.join(
      tempDir,
      `capture-${Date.now()}-${Math.random().toString(36).slice(2)}.png`
    )

    try {
      await new Promise<void>((resolve, reject) => {
        ffmpeg(videoPath)
          .seekInput(timestamp)
          .frames(1)
          .outputOptions(['-vf', 'scale=-1:720']) // Scale to 720p height, maintain aspect ratio
          .output(tempFile)
          .on('end', () => resolve())
          .on('error', (err) => reject(new Error(`Frame capture failed: ${err.message}`)))
          .run()
      })

      const buffer = await fs.readFile(tempFile)
      const base64 = buffer.toString('base64')

      return `data:image/png;base64,${base64}`
    } finally {
      // Clean up temp file
      try {
        await fs.unlink(tempFile)
      } catch {
        // Ignore cleanup errors
      }
    }
  }

  /**
   * Generate a thumbnail strip for timeline visualization
   * Creates multiple evenly-spaced thumbnails across the video duration
   * @param videoPath - Path to the video file
   * @param count - Number of thumbnails to generate
   * @param width - Width of each thumbnail in pixels
   * @returns Array of base64 encoded PNG images with data URI prefix
   */
  async generateThumbnailStrip(videoPath: string, count: number, width: number): Promise<string[]> {
    if (count <= 0) {
      return []
    }

    // Get video duration first
    const duration = await this.getVideoDuration(videoPath)
    if (duration <= 0) {
      throw new Error('Invalid video duration')
    }

    const tempDir = os.tmpdir()
    const tempPrefix = `thumb-${Date.now()}-${Math.random().toString(36).slice(2)}`
    const tempPattern = path.join(tempDir, `${tempPrefix}-%04d.png`)
    const tempFiles: string[] = []

    try {
      // Use FFmpeg's fps filter to generate thumbnails at specific intervals
      // This is more efficient than making multiple calls
      await new Promise<void>((resolve, reject) => {
        // Calculate the fps to get approximately the right number of frames
        const fps = count / duration

        ffmpeg(videoPath)
          .outputOptions([
            '-vf',
            `fps=${fps},scale=${width}:-1`,
            '-frames:v',
            count.toString()
          ])
          .output(tempPattern)
          .on('end', () => resolve())
          .on('error', (err) => reject(new Error(`Thumbnail generation failed: ${err.message}`)))
          .run()
      })

      // Read all generated thumbnails
      const thumbnails: string[] = []

      for (let i = 1; i <= count; i++) {
        const thumbPath = path.join(tempDir, `${tempPrefix}-${i.toString().padStart(4, '0')}.png`)
        tempFiles.push(thumbPath)

        try {
          const buffer = await fs.readFile(thumbPath)
          const base64 = buffer.toString('base64')
          thumbnails.push(`data:image/png;base64,${base64}`)
        } catch {
          // If a thumbnail file doesn't exist, skip it
          continue
        }
      }

      // If we didn't get enough thumbnails from the fps method, fall back to individual captures
      if (thumbnails.length < count) {
        const remaining = count - thumbnails.length
        const existingCount = thumbnails.length

        for (let i = 0; i < remaining; i++) {
          const timestamp = ((existingCount + i + 1) / (count + 1)) * duration
          try {
            const thumbnail = await this.captureThumbnail(videoPath, timestamp, width)
            thumbnails.push(thumbnail)
          } catch {
            // Skip failed captures
          }
        }
      }

      return thumbnails
    } finally {
      // Clean up temp files
      for (const tempFile of tempFiles) {
        try {
          await fs.unlink(tempFile)
        } catch {
          // Ignore cleanup errors
        }
      }
    }
  }

  /**
   * Capture a single thumbnail at specified timestamp with custom width
   * @param videoPath - Path to the video file
   * @param timestamp - Time in seconds
   * @param width - Width of the thumbnail
   * @returns Base64 encoded PNG image with data URI prefix
   */
  private async captureThumbnail(
    videoPath: string,
    timestamp: number,
    width: number
  ): Promise<string> {
    const tempDir = os.tmpdir()
    const tempFile = path.join(
      tempDir,
      `thumb-single-${Date.now()}-${Math.random().toString(36).slice(2)}.png`
    )

    try {
      await new Promise<void>((resolve, reject) => {
        ffmpeg(videoPath)
          .seekInput(timestamp)
          .frames(1)
          .outputOptions(['-vf', `scale=${width}:-1`])
          .output(tempFile)
          .on('end', () => resolve())
          .on('error', (err) => reject(new Error(`Thumbnail capture failed: ${err.message}`)))
          .run()
      })

      const buffer = await fs.readFile(tempFile)
      const base64 = buffer.toString('base64')

      return `data:image/png;base64,${base64}`
    } finally {
      try {
        await fs.unlink(tempFile)
      } catch {
        // Ignore cleanup errors
      }
    }
  }

  /**
   * Generate thumbnails at specific timestamps
   * @param videoPath - Path to the video file
   * @param timestamps - Array of timestamps in seconds
   * @param width - Width of each thumbnail
   * @returns Array of base64 encoded PNG images
   */
  async generateThumbnailsAtTimestamps(
    videoPath: string,
    timestamps: number[],
    width: number
  ): Promise<string[]> {
    const thumbnails: string[] = []

    for (const timestamp of timestamps) {
      try {
        const thumbnail = await this.captureThumbnail(videoPath, timestamp, width)
        thumbnails.push(thumbnail)
      } catch (error) {
        console.error(`Failed to capture thumbnail at ${timestamp}s:`, error)
        // Push empty string for failed captures to maintain array alignment
        thumbnails.push('')
      }
    }

    return thumbnails
  }

  /**
   * Get video duration using ffprobe
   * @param videoPath - Path to the video file
   * @returns Duration in seconds
   */
  private async getVideoDuration(videoPath: string): Promise<number> {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(videoPath, (err, metadata) => {
        if (err) {
          reject(new Error(`Failed to get video duration: ${err.message}`))
          return
        }

        const duration = metadata.format.duration || 0
        resolve(duration)
      })
    })
  }

  /**
   * Generate a preview image for a video (thumbnail at 10% of duration)
   * @param videoPath - Path to the video file
   * @param width - Width of the preview image
   * @returns Base64 encoded PNG image with data URI prefix
   */
  async generatePreview(videoPath: string, width: number = 320): Promise<string> {
    const duration = await this.getVideoDuration(videoPath)
    // Capture at 10% of the video duration (usually past any intro)
    const timestamp = Math.max(0, duration * 0.1)
    return this.captureThumbnail(videoPath, timestamp, width)
  }
}

// Singleton instance
export const screenshotService = new ScreenshotService()
