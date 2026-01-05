/**
 * Zustand Stores for AI Video Editor
 *
 * This module exports all application stores for state management.
 *
 * @example
 * ```typescript
 * import { useVideoStore, useTranscriptStore, useCutsStore } from '@/stores'
 *
 * // In a component
 * const { filePath, loadVideo, isPlaying } = useVideoStore()
 * const { segments, startTranscription } = useTranscriptStore()
 * const { cuts, addCut, acceptCut } = useCutsStore()
 * ```
 */

// Video store - manages video file and playback state
export { useVideoStore } from './video.store'

// Transcript store - manages transcription state and segments
export { useTranscriptStore } from './transcript.store'

// Cuts store - manages cut decisions and selections
export { useCutsStore } from './cuts.store'

// AI store - manages AI agent state and messages
export { useAIStore } from './ai.store'

// Settings store - manages app settings with persistence
export { useSettingsStore } from './settings.store'

// Legacy stores (chapters & highlights)
export { useChaptersStore } from './chaptersStore'
export { useHighlightsStore } from './highlightsStore'
