import { ipcMain, BrowserWindow, app } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync, unlinkSync } from 'fs'
import { IPC_CHANNELS, WhisperModelSize } from '@shared/types'
import { whisperService, WhisperOptions } from '../services/whisper.service'
import { ffmpegService } from '../services/ffmpeg.service'

/**
 * Get the main window for sending events
 */
function getMainWindow(): BrowserWindow | null {
  return BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0] || null
}

/**
 * Send event to renderer if window is available
 */
function sendToRenderer(channel: string, data: unknown): void {
  const window = getMainWindow()
  if (window && !window.isDestroyed()) {
    window.webContents.send(channel, data)
  }
}

/**
 * Register all transcription-related IPC handlers
 */
export function registerTranscriptionHandlers(): void {
  /**
   * Start transcription process
   * 1. Extract audio from video to temp WAV file
   * 2. Run Whisper transcription
   * 3. Send progress updates to renderer
   * 4. Return transcript segments
   */
  ipcMain.handle(
    IPC_CHANNELS.TRANSCRIBE_START,
    async (_, videoPath: string, model: WhisperModelSize, language?: string) => {
      // Validate video path
      if (!videoPath || !existsSync(videoPath)) {
        throw new Error(`Video file not found: ${videoPath}`)
      }

      // Create temp directory for audio files
      const tempDir = join(app.getPath('temp'), 'ai-video-editor')
      if (!existsSync(tempDir)) {
        mkdirSync(tempDir, { recursive: true })
      }

      // Generate unique temp audio file path
      const timestamp = Date.now()
      const randomId = Math.random().toString(36).substring(2, 10)
      const tempAudioPath = join(tempDir, `audio-${timestamp}-${randomId}.wav`)

      try {
        // Step 1: Extract audio from video
        console.log(`[Transcription] Extracting audio from: ${videoPath}`)
        sendToRenderer(IPC_CHANNELS.TRANSCRIBE_PROGRESS, {
          status: 'extracting',
          percent: 0,
          message: 'Extracting audio from video...'
        })

        await ffmpegService.extractAudio(videoPath, tempAudioPath)

        console.log(`[Transcription] Audio extracted to: ${tempAudioPath}`)
        sendToRenderer(IPC_CHANNELS.TRANSCRIBE_PROGRESS, {
          status: 'extracting',
          percent: 100,
          message: 'Audio extraction complete'
        })

        // Step 2: Run Whisper transcription
        console.log(`[Transcription] Starting Whisper with model: ${model}`)
        sendToRenderer(IPC_CHANNELS.TRANSCRIBE_PROGRESS, {
          status: 'transcribing',
          percent: 0,
          message: 'Starting transcription...'
        })

        const whisperOptions: WhisperOptions = {
          model,
          language: language || undefined,
          wordTimestamps: true // Always enable word-level timestamps
        }

        const segments = await whisperService.transcribe(
          tempAudioPath,
          whisperOptions,
          (progress) => {
            sendToRenderer(IPC_CHANNELS.TRANSCRIBE_PROGRESS, {
              status: 'transcribing',
              percent: progress.percent,
              message: `Transcribing... ${progress.percent}%`,
              currentTime: progress.currentTime,
              totalTime: progress.totalTime
            })
          }
        )

        console.log(`[Transcription] Complete. Got ${segments.length} segments`)

        // Send completion
        sendToRenderer(IPC_CHANNELS.TRANSCRIBE_PROGRESS, {
          status: 'complete',
          percent: 100,
          message: 'Transcription complete!'
        })

        // Also send via the complete channel
        sendToRenderer(IPC_CHANNELS.TRANSCRIBE_COMPLETE, {
          success: true,
          segments
        })

        return { success: true, segments }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown transcription error'
        console.error('[Transcription] Error:', errorMessage)

        sendToRenderer(IPC_CHANNELS.TRANSCRIBE_PROGRESS, {
          status: 'error',
          percent: 0,
          message: errorMessage
        })

        sendToRenderer(IPC_CHANNELS.TRANSCRIBE_COMPLETE, {
          success: false,
          error: errorMessage
        })

        throw new Error(errorMessage)
      } finally {
        // Step 3: Clean up temp audio file
        cleanupTempFile(tempAudioPath)
      }
    }
  )

  /**
   * Cancel ongoing transcription
   */
  ipcMain.handle(IPC_CHANNELS.TRANSCRIBE_CANCEL, async () => {
    console.log('[Transcription] Cancel requested')

    try {
      whisperService.cancel()

      sendToRenderer(IPC_CHANNELS.TRANSCRIBE_PROGRESS, {
        status: 'cancelled',
        percent: 0,
        message: 'Transcription cancelled'
      })

      return { success: true }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to cancel'
      console.error('[Transcription] Cancel error:', errorMessage)
      return { success: false, error: errorMessage }
    }
  })

  /**
   * Get available Whisper models and their download status
   */
  ipcMain.handle(IPC_CHANNELS.WHISPER_GET_MODELS, async () => {
    try {
      const models = await whisperService.getModels()
      return { success: true, models }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get models'
      console.error('[Whisper] Get models error:', errorMessage)
      return { success: false, error: errorMessage, models: [] }
    }
  })

  /**
   * Download a Whisper model
   * Sends progress updates via WHISPER_MODEL_PROGRESS channel
   */
  ipcMain.handle(IPC_CHANNELS.WHISPER_DOWNLOAD_MODEL, async (_, model: string) => {
    console.log(`[Whisper] Downloading model: ${model}`)

    try {
      // Validate model name
      const validModels: WhisperModelSize[] = ['tiny', 'base', 'small', 'medium', 'large']
      if (!validModels.includes(model as WhisperModelSize)) {
        throw new Error(`Invalid model name: ${model}. Valid options: ${validModels.join(', ')}`)
      }

      await whisperService.downloadModel(model as WhisperModelSize, (percent) => {
        sendToRenderer(IPC_CHANNELS.WHISPER_MODEL_PROGRESS, {
          model,
          percent,
          downloading: percent < 100
        })
      })

      // Send final progress
      sendToRenderer(IPC_CHANNELS.WHISPER_MODEL_PROGRESS, {
        model,
        percent: 100,
        downloading: false,
        complete: true
      })

      console.log(`[Whisper] Model ${model} downloaded successfully`)
      return { success: true }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to download model'
      console.error('[Whisper] Download error:', errorMessage)

      sendToRenderer(IPC_CHANNELS.WHISPER_MODEL_PROGRESS, {
        model,
        percent: 0,
        downloading: false,
        error: errorMessage
      })

      return { success: false, error: errorMessage }
    }
  })
}

/**
 * Clean up temporary audio file
 */
function cleanupTempFile(filePath: string): void {
  try {
    if (existsSync(filePath)) {
      unlinkSync(filePath)
      console.log(`[Transcription] Cleaned up temp file: ${filePath}`)
    }
  } catch (error) {
    console.error(`[Transcription] Failed to cleanup temp file: ${filePath}`, error)
    // Don't throw - cleanup failures shouldn't break the main flow
  }
}

/**
 * Unregister all transcription handlers
 * Call this on app quit to clean up
 */
export function unregisterTranscriptionHandlers(): void {
  ipcMain.removeHandler(IPC_CHANNELS.TRANSCRIBE_START)
  ipcMain.removeHandler(IPC_CHANNELS.TRANSCRIBE_CANCEL)
  ipcMain.removeHandler(IPC_CHANNELS.WHISPER_GET_MODELS)
  ipcMain.removeHandler(IPC_CHANNELS.WHISPER_DOWNLOAD_MODEL)
}
