// ============================================
// Video Types
// ============================================

export interface VideoMetadata {
  duration: number
  width: number
  height: number
  fps: number
  codec: string
  audioCodec: string
  bitrate: number
}

export interface VideoProject {
  id: string
  filePath: string
  fileName: string
  metadata: VideoMetadata | null
  transcript: TranscriptSegment[]
  cuts: CutDecision[]
  chapters: Chapter[]
  highlights: Highlight[]
  context: string
  createdAt: number
  updatedAt: number
}

// ============================================
// Transcript Types
// ============================================

export interface TranscriptWord {
  word: string
  start: number // seconds
  end: number // seconds
  confidence: number
  isFiller: boolean
}

export interface TranscriptSegment {
  id: string
  start: number
  end: number
  text: string
  words: TranscriptWord[]
  speaker?: string
}

export const FILLER_WORDS = [
  'um',
  'uh',
  'uhh',
  'umm',
  'like',
  'you know',
  'basically',
  'actually',
  'literally',
  'so',
  'well',
  'i mean',
  'kind of',
  'sort of',
  'right',
  'okay',
  'er',
  'ah',
  'hmm'
] as const

// ============================================
// Cut Types
// ============================================

export type CutType = 'filler' | 'pause' | 'irrelevant' | 'repetition' | 'manual'
export type CutStatus = 'pending' | 'accepted' | 'rejected'

export interface CutDecision {
  id: string
  startTime: number
  endTime: number
  reason: string
  type: CutType
  status: CutStatus
  agentExplanation?: string
  createdAt: number
}

// ============================================
// Chapter & Highlight Types
// ============================================

export interface Chapter {
  id: string
  timestamp: number
  title: string
  createdAt: number
}

export interface Highlight {
  id: string
  startTime: number
  endTime: number
  description: string
  createdAt: number
}

// ============================================
// Whisper Model Types
// ============================================

export type WhisperModelSize = 'tiny' | 'base' | 'small' | 'medium' | 'large'

export interface WhisperModel {
  name: WhisperModelSize
  size: string
  downloaded: boolean
  downloading: boolean
  downloadProgress: number
}

// ============================================
// Export Types
// ============================================

export type ExportFormat = 'video' | 'edl'

export interface ExportOptions {
  format: ExportFormat
  outputPath: string
  videoFormat?: 'mp4' | 'mov' | 'webm'
  quality?: 'high' | 'medium' | 'low'
}

export interface ExportHighlightsOptions {
  inputPath: string
  outputPath: string
  highlights: Highlight[]
  videoFormat?: 'mp4' | 'mov' | 'webm'
  quality?: 'high' | 'medium' | 'low'
}

export interface ExportProgress {
  status: 'idle' | 'processing' | 'complete' | 'error'
  progress: number
  message: string
}

// ============================================
// AI Agent Types
// ============================================

export interface AIMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  toolCalls?: AIToolCall[]
  timestamp: number
}

export interface AIToolCall {
  id: string
  name: string
  arguments: Record<string, unknown>
  result?: unknown
}

export type AgentStatus = 'idle' | 'thinking' | 'using_tool' | 'responding'

// ============================================
// IPC Channel Types
// ============================================

export const IPC_CHANNELS = {
  // Video
  VIDEO_OPEN_DIALOG: 'video:open-dialog',
  VIDEO_LOAD: 'video:load',
  VIDEO_GET_METADATA: 'video:metadata',
  VIDEO_GET_SCREENSHOT: 'video:screenshot',
  VIDEO_GET_AUDIO_LEVELS: 'video:audio-levels',
  VIDEO_EXTRACT_AUDIO: 'video:extract-audio',

  // Transcription
  TRANSCRIBE_START: 'transcribe:start',
  TRANSCRIBE_PROGRESS: 'transcribe:progress',
  TRANSCRIBE_COMPLETE: 'transcribe:complete',
  TRANSCRIBE_CANCEL: 'transcribe:cancel',
  WHISPER_DOWNLOAD_MODEL: 'whisper:download',
  WHISPER_GET_MODELS: 'whisper:models',
  WHISPER_MODEL_PROGRESS: 'whisper:model-progress',

  // Export
  EXPORT_VIDEO: 'export:video',
  EXPORT_EDL: 'export:edl',
  EXPORT_HIGHLIGHTS: 'export:highlights',
  EXPORT_PROGRESS: 'export:progress',
  EXPORT_SAVE_DIALOG: 'export:save-dialog',

  // Settings
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set'
} as const

export type IPCChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS]
