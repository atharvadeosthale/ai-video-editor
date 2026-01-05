import { ElectronAPI } from '@electron-toolkit/preload'
import type {
  VideoMetadata,
  TranscriptSegment,
  WhisperModel,
  ExportOptions,
  ExportProgress,
  ExportHighlightsOptions
} from '@shared/types'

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

// Remove listener function type
type RemoveListener = () => void

// Progress callback type
type ProgressCallback<T> = (data: T) => void

/**
 * Video-related IPC operations
 */
interface VideoAPI {
  /**
   * Open native file dialog to select a video file
   * @returns The selected file path or null if cancelled
   */
  openDialog: () => Promise<string | null>

  /**
   * Load and validate a video file
   * @param filePath - Path to the video file
   * @returns Load result with success status
   */
  load: (filePath: string) => Promise<VideoLoadResult>

  /**
   * Get metadata for a video file
   * @param filePath - Path to the video file
   * @returns Video metadata or null on error
   */
  getMetadata: (filePath: string) => Promise<VideoMetadata | null>

  /**
   * Capture a screenshot at a specific timestamp
   * @param filePath - Path to the video file
   * @param timestamp - Timestamp in seconds
   * @returns Base64 data URL of the screenshot or null on error
   */
  getScreenshot: (filePath: string, timestamp: number) => Promise<string | null>

  /**
   * Get audio levels for a time range
   * @param filePath - Path to the video file
   * @param start - Start time in seconds
   * @param end - End time in seconds
   * @returns Array of normalized audio levels (0-1) or null on error
   */
  getAudioLevels: (filePath: string, start: number, end: number) => Promise<number[] | null>

  /**
   * Extract audio track from video for transcription
   * @param filePath - Path to the video file
   * @returns Path to extracted audio file or null on error
   */
  extractAudio: (filePath: string) => Promise<string | null>
}

/**
 * Transcription-related IPC operations
 */
interface TranscriptionAPI {
  /**
   * Start transcription of an audio/video file
   * @param filePath - Path to the file
   * @param model - Whisper model to use
   */
  start: (filePath: string, model: string) => Promise<void>

  /**
   * Cancel ongoing transcription
   */
  cancel: () => Promise<void>

  /**
   * Listen for transcription progress updates
   * @param callback - Function to call with progress data
   * @returns Function to remove the listener
   */
  onProgress: (callback: ProgressCallback<TranscriptionProgress>) => RemoveListener

  /**
   * Listen for transcription completion
   * @param callback - Function to call with result data
   * @returns Function to remove the listener
   */
  onComplete: (callback: ProgressCallback<TranscriptionResult>) => RemoveListener
}

/**
 * Whisper model-related IPC operations
 */
interface WhisperAPI {
  /**
   * Get list of available Whisper models
   * @returns Array of model information
   */
  getModels: () => Promise<WhisperModel[]>

  /**
   * Download a Whisper model
   * @param model - Model name to download
   */
  downloadModel: (model: string) => Promise<void>

  /**
   * Listen for model download progress
   * @param callback - Function to call with progress data
   * @returns Function to remove the listener
   */
  onModelProgress: (callback: ProgressCallback<ModelDownloadProgress>) => RemoveListener
}

/**
 * Export-related IPC operations
 */
interface ExportAPI {
  /**
   * Export video with cuts applied
   * @param options - Export options
   */
  video: (options: ExportOptions) => Promise<void>

  /**
   * Export EDL (Edit Decision List) file
   * @param options - Export options
   */
  edl: (options: ExportOptions) => Promise<void>

  /**
   * Export highlights only (keeping only highlight segments)
   * @param options - Export options with highlights
   */
  highlights: (options: ExportHighlightsOptions) => Promise<{ success: boolean; error?: string }>

  /**
   * Open save dialog for export
   * @param options - Dialog options
   * @returns Selected file path or null if cancelled
   */
  saveDialog: (options: {
    defaultName?: string
    filters?: { name: string; extensions: string[] }[]
  }) => Promise<string | null>

  /**
   * Listen for export progress updates
   * @param callback - Function to call with progress data
   * @returns Function to remove the listener
   */
  onProgress: (callback: ProgressCallback<ExportProgress>) => RemoveListener
}

/**
 * Complete API exposed to renderer process
 */
interface AppAPI {
  video: VideoAPI
  transcription: TranscriptionAPI
  whisper: WhisperAPI
  export: ExportAPI
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: AppAPI
  }
}

export type { AppAPI, VideoAPI, TranscriptionAPI, WhisperAPI, ExportAPI }
export type { TranscriptionProgress, TranscriptionResult, ModelDownloadProgress, VideoLoadResult }
export type { RemoveListener, ProgressCallback }
