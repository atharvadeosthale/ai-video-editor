import { registerVideoHandlers } from './video.ipc'
import { registerExportHandlers } from './export.ipc'
import { registerTranscriptionHandlers } from './transcription.ipc'

/**
 * Initialize all IPC handlers for the main process.
 * This function should be called once during app initialization.
 */
export function initializeIpcHandlers(): void {
  console.log('[IPC] Registering handlers...')

  // Video-related handlers (open dialog, load, metadata, screenshot, audio levels)
  console.log('[IPC] Registering video handlers...')
  registerVideoHandlers()
  console.log('[IPC] Video handlers registered')

  // Export-related handlers (video export, EDL export, save dialog)
  console.log('[IPC] Registering export handlers...')
  registerExportHandlers()
  console.log('[IPC] Export handlers registered')

  // Transcription-related handlers (Whisper transcription, model management)
  console.log('[IPC] Registering transcription handlers...')
  registerTranscriptionHandlers()
  console.log('[IPC] Transcription handlers registered')

  console.log('[IPC] All handlers registered successfully')
}
