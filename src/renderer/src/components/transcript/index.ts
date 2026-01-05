/**
 * Transcript Components for AI Video Editor
 *
 * These components provide a professional NLE-style transcript panel with:
 * - Word-level timestamp navigation
 * - Filler word detection and highlighting
 * - Search functionality
 * - Auto-scroll during playback
 *
 * @example
 * ```typescript
 * import { TranscriptPanel } from '@/components/transcript'
 *
 * function Editor() {
 *   return (
 *     <div className="sidebar">
 *       <TranscriptPanel />
 *     </div>
 *   )
 * }
 * ```
 */

export { TranscriptPanel } from './TranscriptPanel'
export { TranscriptWord } from './TranscriptWord'
export { FillerWordBadge, FillerWordIndicator } from './FillerWordBadge'
