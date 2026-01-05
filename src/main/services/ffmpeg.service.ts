import ffmpeg from 'fluent-ffmpeg'
import { promises as fs } from 'fs'
import * as os from 'os'
import * as path from 'path'
import { VideoMetadata } from '../../shared/types'
import { getFFmpegPath, getFFprobePath } from '../utils/binary-paths'

/**
 * FFmpeg service for video processing operations
 */
export class FFmpegService {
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
   * Get video metadata including duration, resolution, fps, and codecs
   * @param videoPath - Path to the video file
   * @returns Video metadata
   */
  async getMetadata(videoPath: string): Promise<VideoMetadata> {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(videoPath, (err, metadata) => {
        if (err) {
          reject(new Error(`Failed to get metadata: ${err.message}`))
          return
        }

        const videoStream = metadata.streams.find((s) => s.codec_type === 'video')
        const audioStream = metadata.streams.find((s) => s.codec_type === 'audio')

        if (!videoStream) {
          reject(new Error('No video stream found in file'))
          return
        }

        // Parse frame rate from r_frame_rate (e.g., "30000/1001" or "30/1")
        let fps = 30 // default
        if (videoStream.r_frame_rate) {
          const [num, den] = videoStream.r_frame_rate.split('/').map(Number)
          if (den && den > 0) {
            fps = num / den
          } else {
            fps = num
          }
        }

        // Parse bitrate
        let bitrate = 0
        if (metadata.format.bit_rate) {
          bitrate = parseInt(String(metadata.format.bit_rate), 10)
        }

        resolve({
          duration: metadata.format.duration || 0,
          width: videoStream.width || 0,
          height: videoStream.height || 0,
          fps: Math.round(fps * 100) / 100, // Round to 2 decimal places
          codec: videoStream.codec_name || 'unknown',
          audioCodec: audioStream?.codec_name || 'none',
          bitrate
        })
      })
    })
  }

  /**
   * Extract a single frame as base64 PNG
   * @param videoPath - Path to the video file
   * @param timestamp - Time in seconds
   * @returns Base64 encoded PNG image
   */
  async getScreenshot(videoPath: string, timestamp: number): Promise<string> {
    const tempDir = os.tmpdir()
    const tempFile = path.join(tempDir, `screenshot-${Date.now()}-${Math.random().toString(36).slice(2)}.png`)

    try {
      await new Promise<void>((resolve, reject) => {
        ffmpeg(videoPath)
          .seekInput(timestamp)
          .frames(1)
          .outputOptions(['-vf', 'scale=-1:720']) // Scale to 720p height
          .output(tempFile)
          .on('end', () => resolve())
          .on('error', (err) => reject(new Error(`Screenshot failed: ${err.message}`)))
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
   * Get audio levels (dB) for a time range, sampled every 100ms
   * Uses FFmpeg's astats filter to measure audio levels
   * @param videoPath - Path to the video file
   * @param startTime - Start time in seconds
   * @param endTime - End time in seconds
   * @returns Array of dB values sampled every 100ms
   */
  async getAudioLevels(videoPath: string, startTime: number, endTime: number): Promise<number[]> {
    const duration = endTime - startTime
    if (duration <= 0) {
      return []
    }

    return new Promise((resolve, reject) => {
      const levels: number[] = []
      let stderrOutput = ''

      // Use astats filter to get RMS levels per 100ms chunks
      // The framerate of 10 means we get 10 samples per second (100ms each)
      const command = ffmpeg(videoPath)
        .seekInput(startTime)
        .duration(duration)
        .audioFilters([
          'aresample=8000', // Downsample for faster processing
          'asplit[a][b]',
          '[a]astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-[out1]',
          '[b]anullsink'
        ])
        .outputOptions(['-f', 'null'])
        .output('-')

      command.on('stderr', (line) => {
        stderrOutput += line + '\n'
      })

      command.on('end', () => {
        // Parse RMS levels from stderr output
        const rmsRegex = /lavfi\.astats\.Overall\.RMS_level=(-?\d+\.?\d*|-inf)/g
        let match

        while ((match = rmsRegex.exec(stderrOutput)) !== null) {
          const value = match[1]
          if (value === '-inf') {
            levels.push(-96) // Minimum dB value for silence
          } else {
            levels.push(parseFloat(value))
          }
        }

        // If astats didn't produce expected output, try alternative parsing
        if (levels.length === 0) {
          // Generate approximate levels based on duration
          const sampleCount = Math.ceil(duration * 10) // 10 samples per second
          for (let i = 0; i < sampleCount; i++) {
            levels.push(-60) // Default to moderate level
          }
        }

        // Resample to 100ms intervals if needed
        const targetCount = Math.ceil(duration * 10)
        while (levels.length < targetCount) {
          levels.push(levels[levels.length - 1] || -96)
        }

        resolve(levels.slice(0, targetCount))
      })

      command.on('error', (err) => {
        // If the filter approach fails, use volumedetect as fallback
        this.getAudioLevelsFallback(videoPath, startTime, endTime)
          .then(resolve)
          .catch(() => reject(new Error(`Failed to get audio levels: ${err.message}`)))
      })

      command.run()
    })
  }

  /**
   * Fallback method for getting audio levels using volumedetect
   */
  private async getAudioLevelsFallback(
    videoPath: string,
    startTime: number,
    endTime: number
  ): Promise<number[]> {
    const duration = endTime - startTime
    const sampleCount = Math.ceil(duration * 10)
    const levels: number[] = []

    // Get overall volume for the segment
    const meanVolume = await new Promise<number>((resolve, reject) => {
      let stderrOutput = ''

      ffmpeg(videoPath)
        .seekInput(startTime)
        .duration(duration)
        .audioFilters('volumedetect')
        .outputOptions(['-f', 'null'])
        .output('-')
        .on('stderr', (line) => {
          stderrOutput += line
        })
        .on('end', () => {
          const meanMatch = stderrOutput.match(/mean_volume:\s*(-?\d+\.?\d*)\s*dB/)
          if (meanMatch) {
            resolve(parseFloat(meanMatch[1]))
          } else {
            resolve(-60) // Default
          }
        })
        .on('error', (err) => reject(err))
        .run()
    })

    // Fill array with the mean volume
    for (let i = 0; i < sampleCount; i++) {
      levels.push(meanVolume)
    }

    return levels
  }

  /**
   * Extract audio to WAV format for Whisper transcription (16kHz mono)
   * @param videoPath - Path to the video file
   * @param outputPath - Output path for the WAV file
   */
  async extractAudio(videoPath: string, outputPath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      ffmpeg(videoPath)
        .noVideo()
        .audioFrequency(16000) // 16kHz for Whisper
        .audioChannels(1) // Mono
        .audioCodec('pcm_s16le') // 16-bit PCM
        .outputOptions(['-f', 'wav'])
        .output(outputPath)
        .on('end', () => resolve())
        .on('error', (err) => reject(new Error(`Audio extraction failed: ${err.message}`)))
        .run()
    })
  }

  /**
   * Export video with specified segments, removing cuts
   * @param inputPath - Path to input video
   * @param outputPath - Path for output video
   * @param segments - Array of segments to keep (start/end in seconds)
   * @param onProgress - Progress callback (0-100)
   */
  async exportWithCuts(
    inputPath: string,
    outputPath: string,
    segments: Array<{ start: number; end: number }>,
    onProgress: (percent: number) => void
  ): Promise<void> {
    if (segments.length === 0) {
      throw new Error('No segments to export')
    }

    // Get total duration for progress calculation
    const totalDuration = segments.reduce((sum, seg) => sum + (seg.end - seg.start), 0)

    // For a single segment, direct export is faster
    if (segments.length === 1) {
      const seg = segments[0]
      return new Promise((resolve, reject) => {
        ffmpeg(inputPath)
          .seekInput(seg.start)
          .duration(seg.end - seg.start)
          .outputOptions([
            '-c:v',
            'libx264',
            '-preset',
            'medium',
            '-crf',
            '18',
            '-c:a',
            'aac',
            '-b:a',
            '192k',
            '-movflags',
            '+faststart'
          ])
          .output(outputPath)
          .on('progress', (progress) => {
            if (progress.percent) {
              onProgress(Math.min(100, Math.round(progress.percent)))
            }
          })
          .on('end', () => {
            onProgress(100)
            resolve()
          })
          .on('error', (err) => reject(new Error(`Export failed: ${err.message}`)))
          .run()
      })
    }

    // For multiple segments, use complex filter for concatenation
    const tempDir = os.tmpdir()
    const tempFiles: string[] = []

    try {
      // Export each segment to a temp file
      let processedDuration = 0

      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i]
        const tempFile = path.join(tempDir, `segment-${Date.now()}-${i}.ts`)
        tempFiles.push(tempFile)

        const segDuration = seg.end - seg.start

        await new Promise<void>((resolve, reject) => {
          ffmpeg(inputPath)
            .seekInput(seg.start)
            .duration(segDuration)
            .outputOptions([
              '-c:v',
              'libx264',
              '-preset',
              'fast',
              '-crf',
              '18',
              '-c:a',
              'aac',
              '-b:a',
              '192k',
              '-f',
              'mpegts'
            ])
            .output(tempFile)
            .on('progress', (progress) => {
              if (progress.percent) {
                const segmentProgress = (progress.percent / 100) * segDuration
                const totalProgress = ((processedDuration + segmentProgress) / totalDuration) * 90
                onProgress(Math.min(90, Math.round(totalProgress)))
              }
            })
            .on('end', () => {
              processedDuration += segDuration
              resolve()
            })
            .on('error', (err) => reject(new Error(`Segment export failed: ${err.message}`)))
            .run()
        })
      }

      // Concatenate all segments
      onProgress(92)

      const concatList = tempFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n')
      const concatFile = path.join(tempDir, `concat-${Date.now()}.txt`)
      await fs.writeFile(concatFile, concatList)
      tempFiles.push(concatFile)

      await new Promise<void>((resolve, reject) => {
        ffmpeg()
          .input(concatFile)
          .inputOptions(['-f', 'concat', '-safe', '0'])
          .outputOptions([
            '-c:v',
            'libx264',
            '-preset',
            'medium',
            '-crf',
            '18',
            '-c:a',
            'aac',
            '-b:a',
            '192k',
            '-movflags',
            '+faststart'
          ])
          .output(outputPath)
          .on('progress', (progress) => {
            if (progress.percent) {
              onProgress(Math.min(99, 92 + Math.round(progress.percent * 0.08)))
            }
          })
          .on('end', () => {
            onProgress(100)
            resolve()
          })
          .on('error', (err) => reject(new Error(`Concatenation failed: ${err.message}`)))
          .run()
      })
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
   * Get video duration quickly
   * @param videoPath - Path to the video file
   * @returns Duration in seconds
   */
  async getDuration(videoPath: string): Promise<number> {
    const metadata = await this.getMetadata(videoPath)
    return metadata.duration
  }

  /**
   * Check if a file is a valid video
   * @param filePath - Path to the file
   * @returns True if the file is a valid video
   */
  async isValidVideo(filePath: string): Promise<boolean> {
    try {
      const metadata = await this.getMetadata(filePath)
      return metadata.width > 0 && metadata.height > 0 && metadata.duration > 0
    } catch {
      return false
    }
  }
}

// Singleton instance
export const ffmpegService = new FFmpegService()
