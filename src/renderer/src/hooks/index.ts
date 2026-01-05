/**
 * React Hooks for AI Video Editor
 *
 * This module exports all custom React hooks for the application.
 *
 * @example
 * ```typescript
 * import { useAIAgent, useTranscript } from '@/hooks'
 *
 * function MyComponent() {
 *   const { messages, startAnalysis, isProcessing } = useAIAgent()
 *   const { currentWord, seekToWord, searchTranscript } = useTranscript()
 *   // ...
 * }
 * ```
 */

export { useAIAgent } from './useAIAgent'
export { useTranscript } from './useTranscript'
