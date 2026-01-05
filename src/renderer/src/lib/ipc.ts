/**
 * Type-safe IPC wrapper for the renderer process.
 *
 * This module provides a convenient way to access the IPC API
 * exposed by the preload script.
 *
 * @example
 * ```typescript
 * import { ipc } from '@/lib/ipc'
 *
 * // Open video dialog
 * const filePath = await ipc.video.openDialog()
 *
 * // Get video metadata
 * const metadata = await ipc.video.getMetadata(filePath)
 *
 * // Subscribe to transcription progress
 * const unsubscribe = ipc.transcription.onProgress((progress) => {
 *   console.log('Progress:', progress.progress)
 * })
 *
 * // Later: unsubscribe from events
 * unsubscribe()
 * ```
 */

import type { AppAPI } from '@preload/index.d'

/**
 * Check if the IPC API is available.
 * Useful for conditional rendering or fallback behavior.
 */
export function isIpcAvailable(): boolean {
  return typeof window !== 'undefined' && window.api !== undefined
}

// Log IPC availability status on load
if (typeof window !== 'undefined') {
  if (window.api) {
    console.log('[IPC] API available:', Object.keys(window.api))
  } else {
    console.error('[IPC] window.api is NOT available! Check preload script.')
  }
}

/**
 * Type-safe IPC API for communicating with the main process.
 * This is the primary interface for all IPC operations from the renderer.
 */
export const ipc: AppAPI = window.api

/**
 * Video operations shorthand
 */
export const videoApi = ipc.video

/**
 * Transcription operations shorthand
 */
export const transcriptionApi = ipc.transcription

/**
 * Whisper model operations shorthand
 */
export const whisperApi = ipc.whisper

/**
 * Export operations shorthand
 */
export const exportApi = ipc.export
