import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import { IPC_CHANNELS } from '@shared/types'
import type {
  VideoMetadata,
  TranscriptSegment,
  WhisperModel,
  ExportOptions,
  ExportProgress,
  ExportHighlightsOptions
} from '@shared/types'

// Types for callback functions
type ProgressCallback<T> = (data: T) => void
type RemoveListener = () => void

// Transcription progress data
interface TranscriptionProgress {
  progress: number
  status: string
}

// Transcription result data
interface TranscriptionResult {
  segments: TranscriptSegment[]
  duration: number
}

// Model download progress data
interface ModelDownloadProgress {
  model: string
  progress: number
  status: string
}

// Video load result
interface VideoLoadResult {
  success: boolean
  filePath?: string
  fileName?: string
  error?: string
}

// Custom APIs for renderer
const api = {
  /**
   * Video operations
   */
  video: {
    /**
     * Open native file dialog to select a video file
     * @returns The selected file path or null if cancelled
     */
    openDialog: (): Promise<string | null> => {
      return ipcRenderer.invoke(IPC_CHANNELS.VIDEO_OPEN_DIALOG)
    },

    /**
     * Load and validate a video file
     * @param filePath - Path to the video file
     * @returns Load result with success status
     */
    load: (filePath: string): Promise<VideoLoadResult> => {
      return ipcRenderer.invoke(IPC_CHANNELS.VIDEO_LOAD, filePath)
    },

    /**
     * Get metadata for a video file
     * @param filePath - Path to the video file
     * @returns Video metadata or null on error
     */
    getMetadata: (filePath: string): Promise<VideoMetadata | null> => {
      return ipcRenderer.invoke(IPC_CHANNELS.VIDEO_GET_METADATA, filePath)
    },

    /**
     * Capture a screenshot at a specific timestamp
     * @param filePath - Path to the video file
     * @param timestamp - Timestamp in seconds
     * @returns Base64 data URL of the screenshot or null on error
     */
    getScreenshot: (filePath: string, timestamp: number): Promise<string | null> => {
      return ipcRenderer.invoke(IPC_CHANNELS.VIDEO_GET_SCREENSHOT, filePath, timestamp)
    },

    /**
     * Get audio levels for a time range
     * @param filePath - Path to the video file
     * @param start - Start time in seconds
     * @param end - End time in seconds
     * @returns Array of normalized audio levels (0-1) or null on error
     */
    getAudioLevels: (filePath: string, start: number, end: number): Promise<number[] | null> => {
      return ipcRenderer.invoke(IPC_CHANNELS.VIDEO_GET_AUDIO_LEVELS, filePath, start, end)
    },

    /**
     * Extract audio track from video for transcription
     * @param filePath - Path to the video file
     * @returns Path to extracted audio file or null on error
     */
    extractAudio: (filePath: string): Promise<string | null> => {
      return ipcRenderer.invoke(IPC_CHANNELS.VIDEO_EXTRACT_AUDIO, filePath)
    }
  },

  /**
   * Transcription operations
   */
  transcription: {
    /**
     * Start transcription of an audio/video file
     * @param filePath - Path to the file
     * @param model - Whisper model to use
     * @returns Promise that resolves when transcription starts
     */
    start: (filePath: string, model: string): Promise<void> => {
      return ipcRenderer.invoke(IPC_CHANNELS.TRANSCRIBE_START, filePath, model)
    },

    /**
     * Cancel ongoing transcription
     */
    cancel: (): Promise<void> => {
      return ipcRenderer.invoke(IPC_CHANNELS.TRANSCRIBE_CANCEL)
    },

    /**
     * Listen for transcription progress updates
     * @param callback - Function to call with progress data
     * @returns Function to remove the listener
     */
    onProgress: (callback: ProgressCallback<TranscriptionProgress>): RemoveListener => {
      const handler = (_event: IpcRendererEvent, data: TranscriptionProgress): void => {
        callback(data)
      }
      ipcRenderer.on(IPC_CHANNELS.TRANSCRIBE_PROGRESS, handler)
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.TRANSCRIBE_PROGRESS, handler)
      }
    },

    /**
     * Listen for transcription completion
     * @param callback - Function to call with result data
     * @returns Function to remove the listener
     */
    onComplete: (callback: ProgressCallback<TranscriptionResult>): RemoveListener => {
      const handler = (_event: IpcRendererEvent, data: TranscriptionResult): void => {
        callback(data)
      }
      ipcRenderer.on(IPC_CHANNELS.TRANSCRIBE_COMPLETE, handler)
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.TRANSCRIBE_COMPLETE, handler)
      }
    }
  },

  /**
   * Whisper model operations
   */
  whisper: {
    /**
     * Get list of available Whisper models
     * @returns Array of model information
     */
    getModels: (): Promise<WhisperModel[]> => {
      return ipcRenderer.invoke(IPC_CHANNELS.WHISPER_GET_MODELS)
    },

    /**
     * Download a Whisper model
     * @param model - Model name to download
     * @returns Promise that resolves when download starts
     */
    downloadModel: (model: string): Promise<void> => {
      return ipcRenderer.invoke(IPC_CHANNELS.WHISPER_DOWNLOAD_MODEL, model)
    },

    /**
     * Listen for model download progress
     * @param callback - Function to call with progress data
     * @returns Function to remove the listener
     */
    onModelProgress: (callback: ProgressCallback<ModelDownloadProgress>): RemoveListener => {
      const handler = (_event: IpcRendererEvent, data: ModelDownloadProgress): void => {
        callback(data)
      }
      ipcRenderer.on(IPC_CHANNELS.WHISPER_MODEL_PROGRESS, handler)
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.WHISPER_MODEL_PROGRESS, handler)
      }
    }
  },

  /**
   * Export operations
   */
  export: {
    /**
     * Export video with cuts applied
     * @param options - Export options
     * @returns Promise that resolves when export starts
     */
    video: (options: ExportOptions): Promise<void> => {
      return ipcRenderer.invoke(IPC_CHANNELS.EXPORT_VIDEO, options)
    },

    /**
     * Export EDL (Edit Decision List) file
     * @param options - Export options
     * @returns Promise that resolves when export completes
     */
    edl: (options: ExportOptions): Promise<void> => {
      return ipcRenderer.invoke(IPC_CHANNELS.EXPORT_EDL, options)
    },

    /**
     * Export highlights only (keeping only highlight segments)
     * @param options - Export options with highlights
     * @returns Promise that resolves when export completes
     */
    highlights: (options: ExportHighlightsOptions): Promise<{ success: boolean; error?: string }> => {
      return ipcRenderer.invoke(IPC_CHANNELS.EXPORT_HIGHLIGHTS, options)
    },

    /**
     * Open save dialog for export
     * @param options - Dialog options
     * @returns Selected file path or null if cancelled
     */
    saveDialog: (options: { defaultName?: string; filters?: { name: string; extensions: string[] }[] }): Promise<string | null> => {
      return ipcRenderer.invoke(IPC_CHANNELS.EXPORT_SAVE_DIALOG, options)
    },

    /**
     * Listen for export progress updates
     * @param callback - Function to call with progress data
     * @returns Function to remove the listener
     */
    onProgress: (callback: ProgressCallback<ExportProgress>): RemoveListener => {
      const handler = (_event: IpcRendererEvent, data: ExportProgress): void => {
        callback(data)
      }
      ipcRenderer.on(IPC_CHANNELS.EXPORT_PROGRESS, handler)
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.EXPORT_PROGRESS, handler)
      }
    }
  }
}

// Export type for use in renderer
export type ElectronAPI = typeof api

// Use `contextBridge` APIs to expose Electron APIs to renderer
// only if context isolation is enabled, otherwise just add to the DOM global
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error('Failed to expose APIs:', error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
