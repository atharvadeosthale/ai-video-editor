/**
 * AI Agent Module for Video Analysis
 *
 * This module provides the AI agent functionality for analyzing videos,
 * suggesting cuts, marking chapters, and highlighting important moments.
 *
 * @example
 * ```typescript
 * import { runAnalysis, sendMessage, allTools } from '@/lib/ai'
 *
 * // Run a full video analysis
 * await runAnalysis(apiKey, videoContext, duration, {
 *   onMessage: (content) => console.log(content),
 *   onToolCall: (name, args, result) => console.log(name, result),
 *   onStatusChange: (status) => console.log(status),
 *   onComplete: () => console.log('Done'),
 *   onError: (error) => console.error(error)
 * })
 * ```
 */

// Agent functions
export { runAnalysis, sendMessage, convertToAIMessages, getToolNames } from './agent'
export type { AgentCallbacks, AnalysisResult } from './agent'

// Tools
export {
  allTools,
  // Core tools
  getTranscriptTool,
  getScreenshotTool,
  suggestCutTool,
  getAudioLevelsTool,
  markChapterTool,
  highlightMomentTool,
  getVideoMetadataTool,
  // Smart detection tools
  detectPausesTool,
  detectRepetitionsTool,
  analyzePaceTool,
  suggestChaptersTool,
  findHighlightsTool
} from './tools'
export type { ToolName } from './tools'

// Detection algorithms
export {
  detectPauses,
  detectRepetitions,
  analyzePace,
  detectTopicChanges,
  findHighlightMoments,
  mergeTimeRanges,
  formatDuration
} from './detection'
export type {
  TimeRange,
  PauseDetection,
  RepetitionDetection,
  PaceAnalysis,
  TopicChange,
  HighlightMoment
} from './detection'

// Prompts
export {
  SYSTEM_PROMPT,
  ANALYSIS_PROMPT,
  SEGMENT_QUESTION_PROMPT,
  REANALYZE_SEGMENT_PROMPT,
  EXPLAIN_CUT_PROMPT
} from './prompts'
