/**
 * AI Agent tools for video analysis.
 *
 * These tools allow the AI agent to interact with the video,
 * transcript, and make editing suggestions.
 */

import { tool, zodSchema } from 'ai'
import { z } from 'zod'
import { ipc } from '@renderer/lib/ipc'
import { useVideoStore } from '@renderer/stores/video.store'
import { useTranscriptStore } from '@renderer/stores/transcript.store'
import { useCutsStore } from '@renderer/stores/cuts.store'
import { useChaptersStore } from '@renderer/stores/chaptersStore'
import { useHighlightsStore } from '@renderer/stores/highlightsStore'
import type { CutType, TranscriptWord } from '@shared/types'
import {
  detectPauses,
  detectRepetitions,
  analyzePace,
  detectTopicChanges,
  findHighlightMoments,
  formatDuration
} from './detection'

/**
 * Helper function to get words between timestamps from segments
 */
function getWordsBetween(startTime: number, endTime: number): TranscriptWord[] {
  const segments = useTranscriptStore.getState().segments
  const words: TranscriptWord[] = []

  for (const segment of segments) {
    if (segment.start >= endTime) break
    if (segment.end <= startTime) continue

    for (const word of segment.words) {
      if (word.start >= startTime && word.end <= endTime) {
        words.push(word)
      }
    }
  }

  return words
}

/**
 * Helper function to get text between timestamps
 */
function getTextBetween(startTime: number, endTime: number): string {
  const words = getWordsBetween(startTime, endTime)
  return words.map((w) => w.word).join(' ')
}

/**
 * Helper function to get segments that overlap with a time range
 */
function getSegmentsBetween(startTime: number, endTime: number) {
  const segments = useTranscriptStore.getState().segments
  return segments.filter((segment) => segment.start < endTime && segment.end > startTime)
}

/**
 * Tool to get transcript text and word-level data between two timestamps.
 * Useful for understanding what is being said in a segment.
 */
export const getTranscriptTool = tool({
  description:
    'Get transcript text and word-level timing data between two timestamps. Returns the spoken text, individual words with timestamps, and filler word indicators.',
  inputSchema: zodSchema(
    z.object({
      startTime: z.number().describe('Start time in seconds'),
      endTime: z.number().describe('End time in seconds')
    })
  ),
  execute: async ({ startTime, endTime }) => {
    const segments = getSegmentsBetween(startTime, endTime)
    const words = getWordsBetween(startTime, endTime)
    const text = getTextBetween(startTime, endTime)

    // Identify filler words
    const fillerWords = words.filter((w) => w.isFiller)
    const fillerCount = fillerWords.length

    return {
      text,
      wordCount: words.length,
      words: words.map((w) => ({
        word: w.word,
        start: w.start,
        end: w.end,
        isFiller: w.isFiller,
        confidence: w.confidence
      })),
      segmentCount: segments.length,
      fillerWords: fillerWords.map((w) => ({
        word: w.word,
        start: w.start,
        end: w.end
      })),
      fillerCount,
      duration: endTime - startTime
    }
  }
})

/**
 * Tool to capture a video frame at a specific timestamp.
 * Useful for understanding visual context.
 */
export const getScreenshotTool = tool({
  description:
    'Capture a video frame at a specific timestamp for visual context. Returns a base64-encoded image that you can analyze.',
  inputSchema: zodSchema(
    z.object({
      timestamp: z.number().describe('Time in seconds to capture the frame')
    })
  ),
  execute: async ({ timestamp }) => {
    const videoStore = useVideoStore.getState()
    const filePath = videoStore.filePath

    if (!filePath) {
      return {
        success: false,
        error: 'No video file loaded'
      }
    }

    try {
      const screenshot = await ipc.video.getScreenshot(filePath, timestamp)

      if (!screenshot) {
        return {
          success: false,
          error: 'Failed to capture screenshot'
        }
      }

      return {
        success: true,
        timestamp,
        imageDataUrl: screenshot,
        message: `Screenshot captured at ${timestamp.toFixed(1)} seconds`
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error capturing screenshot'
      }
    }
  }
})

/**
 * Tool to suggest removing a segment from the video.
 * The cut will be added to the pending cuts list for user review.
 */
export const suggestCutTool = tool({
  description:
    'Suggest removing a segment from the video. The cut will be added to the pending list for user review. Always provide a clear reason for the suggestion.',
  inputSchema: zodSchema(
    z.object({
      startTime: z.number().describe('Start time in seconds'),
      endTime: z.number().describe('End time in seconds'),
      reason: z
        .string()
        .describe('Brief explanation for why this segment should be cut (max 200 characters)'),
      type: z
        .enum(['filler', 'pause', 'irrelevant', 'repetition'])
        .describe(
          'Type of content being cut: filler (um, uh, like), pause (silence/dead air), irrelevant (off-topic), repetition (restarts/stutters)'
        )
    })
  ),
  execute: async ({ startTime, endTime, reason, type }) => {
    // Validate the cut
    if (endTime <= startTime) {
      return {
        success: false,
        error: 'End time must be greater than start time'
      }
    }

    if (endTime - startTime < 0.1) {
      return {
        success: false,
        error: 'Cut duration must be at least 0.1 seconds'
      }
    }

    const cutsStore = useCutsStore.getState()

    // Check for overlapping cuts
    const overlapping = cutsStore.getCutsInRange(startTime, endTime)
    if (overlapping.length > 0) {
      return {
        success: false,
        error: `This segment overlaps with ${overlapping.length} existing cut(s). Please adjust the timestamps.`,
        overlappingCuts: overlapping.map((c) => ({
          id: c.id,
          start: c.startTime,
          end: c.endTime,
          reason: c.reason
        }))
      }
    }

    // Add the cut (store doesn't return the cut, so we generate our own ID for tracking)
    const cutId = crypto.randomUUID()
    cutsStore.addCut({
      startTime,
      endTime,
      reason: reason.slice(0, 200),
      type: type as CutType,
      status: 'pending',
      agentExplanation: reason
    })

    return {
      success: true,
      cutId,
      startTime,
      endTime,
      duration: (endTime - startTime).toFixed(2),
      type,
      reason,
      message: `Cut suggestion added: ${(endTime - startTime).toFixed(2)}s of ${type} content`
    }
  }
})

/**
 * Tool to get audio volume levels for detecting silence/pauses.
 */
export const getAudioLevelsTool = tool({
  description:
    'Get audio volume levels for a time range to detect pauses, silence, or quiet sections. Returns normalized levels (0-1) sampled throughout the range.',
  inputSchema: zodSchema(
    z.object({
      startTime: z.number().describe('Start time in seconds'),
      endTime: z.number().describe('End time in seconds')
    })
  ),
  execute: async ({ startTime, endTime }) => {
    const videoStore = useVideoStore.getState()
    const filePath = videoStore.filePath

    if (!filePath) {
      return {
        success: false,
        error: 'No video file loaded'
      }
    }

    try {
      const levels = await ipc.video.getAudioLevels(filePath, startTime, endTime)

      if (!levels) {
        return {
          success: false,
          error: 'Failed to get audio levels'
        }
      }

      // Analyze the levels
      const avgLevel = levels.reduce((a, b) => a + b, 0) / levels.length
      const maxLevel = Math.max(...levels)
      const minLevel = Math.min(...levels)

      // Detect silence (levels below 0.05 are typically silence)
      const silenceThreshold = 0.05
      const silentSamples = levels.filter((l) => l < silenceThreshold).length
      const silencePercentage = (silentSamples / levels.length) * 100

      // Find silent regions
      const silentRegions: { start: number; end: number }[] = []
      const sampleDuration = (endTime - startTime) / levels.length
      let silenceStart: number | null = null

      levels.forEach((level, i) => {
        const time = startTime + i * sampleDuration

        if (level < silenceThreshold) {
          if (silenceStart === null) {
            silenceStart = time
          }
        } else {
          if (silenceStart !== null) {
            const silenceEnd = time
            if (silenceEnd - silenceStart > 0.5) {
              // Only report pauses > 0.5s
              silentRegions.push({
                start: silenceStart,
                end: silenceEnd
              })
            }
            silenceStart = null
          }
        }
      })

      // Handle silence at the end
      if (silenceStart !== null && endTime - silenceStart > 0.5) {
        silentRegions.push({
          start: silenceStart,
          end: endTime
        })
      }

      return {
        success: true,
        startTime,
        endTime,
        duration: endTime - startTime,
        sampleCount: levels.length,
        averageLevel: avgLevel.toFixed(3),
        maxLevel: maxLevel.toFixed(3),
        minLevel: minLevel.toFixed(3),
        silencePercentage: silencePercentage.toFixed(1),
        silentRegions,
        hasSilence: silentRegions.length > 0,
        message:
          silentRegions.length > 0
            ? `Found ${silentRegions.length} silent region(s) totaling ${silentRegions.reduce((acc, r) => acc + (r.end - r.start), 0).toFixed(1)}s`
            : 'No significant silence detected'
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error getting audio levels'
      }
    }
  }
})

/**
 * Tool to mark a chapter/section boundary.
 */
export const markChapterTool = tool({
  description:
    'Mark a chapter or section boundary at a specific timestamp. Chapters help viewers navigate the video and indicate topic changes.',
  inputSchema: zodSchema(
    z.object({
      timestamp: z.number().describe('Timestamp in seconds where the chapter begins'),
      title: z
        .string()
        .describe('Chapter title (2-5 words, title case, descriptive of the content)')
    })
  ),
  execute: async ({ timestamp, title }) => {
    const chaptersStore = useChaptersStore.getState()
    const videoStore = useVideoStore.getState()

    // Validate timestamp
    if (videoStore.metadata && timestamp > videoStore.metadata.duration) {
      return {
        success: false,
        error: 'Timestamp exceeds video duration'
      }
    }

    // Check for nearby chapters (within 5 seconds)
    const nearbyChapters = chaptersStore.chapters.filter(
      (c) => Math.abs(c.timestamp - timestamp) < 5
    )

    if (nearbyChapters.length > 0) {
      return {
        success: false,
        error: 'A chapter already exists within 5 seconds of this timestamp',
        existingChapter: nearbyChapters[0]
      }
    }

    const chapter = chaptersStore.addChapter(timestamp, title)

    return {
      success: true,
      chapterId: chapter.id,
      timestamp,
      title,
      message: `Chapter "${title}" marked at ${formatTimestamp(timestamp)}`
    }
  }
})

/**
 * Tool to highlight an important or exciting moment.
 */
export const highlightMomentTool = tool({
  description:
    'Mark an important, exciting, or notable moment in the video. Highlights help identify key segments for promotional content or viewer engagement.',
  inputSchema: zodSchema(
    z.object({
      startTime: z.number().describe('Start time of the highlight in seconds'),
      endTime: z.number().describe('End time of the highlight in seconds'),
      description: z
        .string()
        .describe('Brief description of what makes this moment notable (max 150 characters)')
    })
  ),
  execute: async ({ startTime, endTime, description }) => {
    const highlightsStore = useHighlightsStore.getState()

    // Validate the highlight
    if (endTime <= startTime) {
      return {
        success: false,
        error: 'End time must be greater than start time'
      }
    }

    // Check for overlapping highlights
    const overlapping = highlightsStore.getHighlightsBetween(startTime, endTime)
    if (overlapping.length > 0) {
      return {
        success: false,
        error: 'A highlight already exists in this time range',
        existingHighlight: overlapping[0]
      }
    }

    const highlight = highlightsStore.addHighlight(startTime, endTime, description.slice(0, 150))

    return {
      success: true,
      highlightId: highlight.id,
      startTime,
      endTime,
      duration: (endTime - startTime).toFixed(2),
      description,
      message: `Highlight marked: "${description}" (${formatTimestamp(startTime)} - ${formatTimestamp(endTime)})`
    }
  }
})

/**
 * Tool to get video metadata.
 */
export const getVideoMetadataTool = tool({
  description:
    'Get video metadata including duration, resolution, frame rate, and codec information. Call this at the start of analysis to understand the video.',
  inputSchema: zodSchema(z.object({})),
  execute: async () => {
    const videoStore = useVideoStore.getState()
    const transcriptStore = useTranscriptStore.getState()

    if (!videoStore.metadata) {
      return {
        success: false,
        error: 'No video metadata available. Please load a video first.'
      }
    }

    const { metadata, fileName, filePath } = videoStore

    return {
      success: true,
      fileName,
      filePath,
      duration: metadata.duration,
      durationFormatted: formatTimestamp(metadata.duration),
      width: metadata.width,
      height: metadata.height,
      resolution: `${metadata.width}x${metadata.height}`,
      fps: metadata.fps,
      videoCodec: metadata.codec,
      audioCodec: metadata.audioCodec,
      bitrate: metadata.bitrate,
      bitrateFormatted: formatBitrate(metadata.bitrate),
      hasTranscript: transcriptStore.segments.length > 0,
      transcriptSegments: transcriptStore.segments.length,
      message: `Video: ${fileName}, ${formatTimestamp(metadata.duration)}, ${metadata.width}x${metadata.height} @ ${metadata.fps}fps`
    }
  }
})

/**
 * Helper function to format timestamp as MM:SS or HH:MM:SS
 */
function formatTimestamp(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
  return `${minutes}:${secs.toString().padStart(2, '0')}`
}

/**
 * Helper function to format bitrate
 */
function formatBitrate(bitrate: number): string {
  if (bitrate >= 1000000) {
    return `${(bitrate / 1000000).toFixed(1)} Mbps`
  }
  if (bitrate >= 1000) {
    return `${(bitrate / 1000).toFixed(0)} kbps`
  }
  return `${bitrate} bps`
}

// ============================================
// Smart Detection Tools
// ============================================

/**
 * Tool to auto-detect and suggest cuts for pauses.
 * Analyzes the transcript to find long pauses/gaps between words.
 */
export const detectPausesTool = tool({
  description:
    'Automatically detect long pauses (silence/gaps) in the transcript and optionally suggest them as cuts. Pauses are gaps between spoken words that exceed the threshold duration.',
  inputSchema: zodSchema(
    z.object({
      minPauseDuration: z
        .number()
        .optional()
        .default(1.5)
        .describe('Minimum pause duration in seconds to detect (default: 1.5s)'),
      autoSuggestCuts: z
        .boolean()
        .optional()
        .default(false)
        .describe('If true, automatically create cut suggestions for each detected pause'),
      startTime: z
        .number()
        .optional()
        .describe('Optional: Only analyze pauses after this timestamp (in seconds)'),
      endTime: z
        .number()
        .optional()
        .describe('Optional: Only analyze pauses before this timestamp (in seconds)')
    })
  ),
  execute: async ({ minPauseDuration = 1.5, autoSuggestCuts = false, startTime, endTime }) => {
    const transcriptStore = useTranscriptStore.getState()
    const cutsStore = useCutsStore.getState()

    let segments = transcriptStore.segments
    if (segments.length === 0) {
      return {
        success: false,
        error: 'No transcript available. Please transcribe the video first.'
      }
    }

    // Filter segments by time range if specified
    if (startTime !== undefined || endTime !== undefined) {
      segments = segments.filter((s) => {
        if (startTime !== undefined && s.end < startTime) return false
        if (endTime !== undefined && s.start > endTime) return false
        return true
      })
    }

    // Detect pauses
    const pauses = detectPauses(segments, minPauseDuration)

    // Filter by time range
    const filteredPauses = pauses.filter((p) => {
      if (startTime !== undefined && p.end < startTime) return false
      if (endTime !== undefined && p.start > endTime) return false
      return true
    })

    // Auto-suggest cuts if requested
    const suggestedCuts: Array<{ id: string; start: number; end: number }> = []
    if (autoSuggestCuts) {
      for (const pause of filteredPauses) {
        // Check for existing overlapping cuts
        const overlapping = cutsStore.getCutsInRange(pause.start, pause.end)
        if (overlapping.length === 0) {
          const cut = cutsStore.addCut({
            startTime: pause.start,
            endTime: pause.end,
            reason: `Long pause detected (${pause.duration.toFixed(1)}s of silence)`,
            type: 'pause' as CutType,
            status: 'pending',
            agentExplanation: `Automatically detected pause of ${pause.duration.toFixed(1)} seconds`
          })
          suggestedCuts.push({ id: cut.id, start: pause.start, end: pause.end })
        }
      }
    }

    const totalPauseDuration = filteredPauses.reduce((sum, p) => sum + p.duration, 0)

    return {
      success: true,
      pauseCount: filteredPauses.length,
      totalPauseDuration: formatDuration(totalPauseDuration),
      pauses: filteredPauses.map((p) => ({
        start: p.start,
        end: p.end,
        duration: p.duration.toFixed(2)
      })),
      cutsCreated: suggestedCuts.length,
      suggestedCuts: autoSuggestCuts ? suggestedCuts : undefined,
      message:
        filteredPauses.length > 0
          ? `Found ${filteredPauses.length} pause(s) totaling ${formatDuration(totalPauseDuration)}${autoSuggestCuts ? `. Created ${suggestedCuts.length} cut suggestion(s).` : ''}`
          : 'No significant pauses detected'
    }
  }
})

/**
 * Tool to find and mark repetitions in speech.
 * Identifies when the speaker says similar phrases multiple times.
 */
export const detectRepetitionsTool = tool({
  description:
    'Detect repetitions in the transcript where the speaker says similar phrases multiple times (restarts, stutters, redundant content). Returns pairs of similar phrases with their timestamps.',
  inputSchema: zodSchema(
    z.object({
      similarityThreshold: z
        .number()
        .optional()
        .default(0.8)
        .describe('Minimum similarity (0-1) to consider phrases as repetitions (default: 0.8)'),
      autoSuggestCuts: z
        .boolean()
        .optional()
        .default(false)
        .describe('If true, automatically suggest cutting the second occurrence of each repetition'),
      startTime: z
        .number()
        .optional()
        .describe('Optional: Only analyze content after this timestamp'),
      endTime: z
        .number()
        .optional()
        .describe('Optional: Only analyze content before this timestamp')
    })
  ),
  execute: async ({ similarityThreshold = 0.8, autoSuggestCuts = false, startTime, endTime }) => {
    const transcriptStore = useTranscriptStore.getState()
    const cutsStore = useCutsStore.getState()

    let segments = transcriptStore.segments
    if (segments.length === 0) {
      return {
        success: false,
        error: 'No transcript available. Please transcribe the video first.'
      }
    }

    // Filter segments by time range if specified
    if (startTime !== undefined || endTime !== undefined) {
      segments = segments.filter((s) => {
        if (startTime !== undefined && s.end < startTime) return false
        if (endTime !== undefined && s.start > endTime) return false
        return true
      })
    }

    // Detect repetitions
    const repetitions = detectRepetitions(segments, similarityThreshold)

    // Filter by time range
    const filteredRepetitions = repetitions.filter((r) => {
      if (startTime !== undefined && r.second.end < startTime) return false
      if (endTime !== undefined && r.first.start > endTime) return false
      return true
    })

    // Auto-suggest cuts for second occurrences if requested
    const suggestedCuts: Array<{ id: string; start: number; end: number }> = []
    if (autoSuggestCuts) {
      for (const rep of filteredRepetitions) {
        // Suggest cutting the second occurrence
        const overlapping = cutsStore.getCutsInRange(rep.second.start, rep.second.end)
        if (overlapping.length === 0) {
          const cut = cutsStore.addCut({
            startTime: rep.second.start,
            endTime: rep.second.end,
            reason: `Repetition: "${rep.text.slice(0, 50)}${rep.text.length > 50 ? '...' : ''}"`,
            type: 'repetition' as CutType,
            status: 'pending',
            agentExplanation: `Speaker repeated similar content (${Math.round(rep.similarity * 100)}% similar to phrase at ${rep.first.start.toFixed(1)}s)`
          })
          suggestedCuts.push({ id: cut.id, start: rep.second.start, end: rep.second.end })
        }
      }
    }

    return {
      success: true,
      repetitionCount: filteredRepetitions.length,
      repetitions: filteredRepetitions.map((r) => ({
        text: r.text,
        similarity: Math.round(r.similarity * 100) + '%',
        firstOccurrence: {
          start: r.first.start,
          end: r.first.end
        },
        secondOccurrence: {
          start: r.second.start,
          end: r.second.end
        }
      })),
      cutsCreated: suggestedCuts.length,
      suggestedCuts: autoSuggestCuts ? suggestedCuts : undefined,
      message:
        filteredRepetitions.length > 0
          ? `Found ${filteredRepetitions.length} repetition(s)${autoSuggestCuts ? `. Created ${suggestedCuts.length} cut suggestion(s).` : ''}`
          : 'No repetitions detected'
    }
  }
})

/**
 * Tool to analyze speaking pace throughout the video.
 * Identifies sections that are too slow or too fast.
 */
export const analyzePaceTool = tool({
  description:
    'Analyze speaking pace (words per minute) throughout the video. Identifies sections that are slow (<100 WPM), normal (100-180 WPM), or fast (>180 WPM). Useful for finding sections that might need editing for better pacing.',
  inputSchema: zodSchema(
    z.object({
      windowSize: z
        .number()
        .optional()
        .default(30)
        .describe('Size of analysis window in seconds (default: 30s)'),
      startTime: z
        .number()
        .optional()
        .describe('Optional: Start analysis from this timestamp'),
      endTime: z
        .number()
        .optional()
        .describe('Optional: End analysis at this timestamp')
    })
  ),
  execute: async ({ windowSize = 30, startTime, endTime }) => {
    const transcriptStore = useTranscriptStore.getState()

    let segments = transcriptStore.segments
    if (segments.length === 0) {
      return {
        success: false,
        error: 'No transcript available. Please transcribe the video first.'
      }
    }

    // Filter segments by time range if specified
    if (startTime !== undefined || endTime !== undefined) {
      segments = segments.filter((s) => {
        if (startTime !== undefined && s.end < startTime) return false
        if (endTime !== undefined && s.start > endTime) return false
        return true
      })
    }

    // Analyze pace
    const paceAnalysis = analyzePace(segments, windowSize)

    // Filter by time range
    const filteredAnalysis = paceAnalysis.filter((p) => {
      if (startTime !== undefined && p.end < startTime) return false
      if (endTime !== undefined && p.start > endTime) return false
      return true
    })

    // Calculate statistics
    const slowSections = filteredAnalysis.filter((p) => p.rating === 'slow')
    const fastSections = filteredAnalysis.filter((p) => p.rating === 'fast')
    const normalSections = filteredAnalysis.filter((p) => p.rating === 'normal')

    const totalWpm = filteredAnalysis.reduce((sum, p) => sum + p.wpm, 0)
    const averageWpm = filteredAnalysis.length > 0 ? totalWpm / filteredAnalysis.length : 0

    return {
      success: true,
      sectionCount: filteredAnalysis.length,
      averageWpm: Math.round(averageWpm),
      statistics: {
        slowSections: slowSections.length,
        normalSections: normalSections.length,
        fastSections: fastSections.length
      },
      sections: filteredAnalysis.map((p) => ({
        start: p.start,
        end: p.end,
        wpm: p.wpm,
        wordCount: p.wordCount,
        rating: p.rating
      })),
      slowSections: slowSections.map((p) => ({
        start: p.start,
        end: p.end,
        wpm: p.wpm
      })),
      fastSections: fastSections.map((p) => ({
        start: p.start,
        end: p.end,
        wpm: p.wpm
      })),
      message: `Analyzed ${filteredAnalysis.length} section(s). Average pace: ${Math.round(averageWpm)} WPM. Found ${slowSections.length} slow and ${fastSections.length} fast section(s).`
    }
  }
})

/**
 * Tool to suggest chapter boundaries based on topic changes.
 */
export const suggestChaptersTool = tool({
  description:
    'Analyze transcript to detect topic changes and suggest chapter boundaries. Looks for transition phrases and changes in discussed subjects to identify natural break points.',
  inputSchema: zodSchema(
    z.object({
      windowSize: z
        .number()
        .optional()
        .default(60)
        .describe('Size of text window for topic analysis in seconds (default: 60s)'),
      autoCreateChapters: z
        .boolean()
        .optional()
        .default(false)
        .describe('If true, automatically create chapter markers at detected topic changes'),
      startTime: z
        .number()
        .optional()
        .describe('Optional: Only analyze content after this timestamp'),
      endTime: z
        .number()
        .optional()
        .describe('Optional: Only analyze content before this timestamp')
    })
  ),
  execute: async ({ windowSize = 60, autoCreateChapters = false, startTime, endTime }) => {
    const transcriptStore = useTranscriptStore.getState()
    const chaptersStore = useChaptersStore.getState()

    let segments = transcriptStore.segments
    if (segments.length === 0) {
      return {
        success: false,
        error: 'No transcript available. Please transcribe the video first.'
      }
    }

    // Filter segments by time range if specified
    if (startTime !== undefined || endTime !== undefined) {
      segments = segments.filter((s) => {
        if (startTime !== undefined && s.end < startTime) return false
        if (endTime !== undefined && s.start > endTime) return false
        return true
      })
    }

    // Detect topic changes
    const topicChanges = detectTopicChanges(segments, windowSize)

    // Filter by time range
    const filteredChanges = topicChanges.filter((tc) => {
      if (startTime !== undefined && tc.timestamp < startTime) return false
      if (endTime !== undefined && tc.timestamp > endTime) return false
      return true
    })

    // Auto-create chapters if requested
    const createdChapters: Array<{ id: string; timestamp: number; title: string }> = []
    if (autoCreateChapters) {
      for (const change of filteredChanges) {
        // Check if a chapter already exists near this timestamp
        const existingChapters = chaptersStore.chapters.filter(
          (c) => Math.abs(c.timestamp - change.timestamp) < 5
        )
        if (existingChapters.length === 0) {
          // Create chapter with topic as title (capitalize first letter of each word)
          const title = change.afterTopic
            .split(' ')
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' ')
          const chapter = chaptersStore.addChapter(change.timestamp, title)
          createdChapters.push({
            id: chapter.id,
            timestamp: change.timestamp,
            title
          })
        }
      }
    }

    return {
      success: true,
      topicChangeCount: filteredChanges.length,
      topicChanges: filteredChanges.map((tc) => ({
        timestamp: tc.timestamp,
        timestampFormatted: formatTimestamp(tc.timestamp),
        beforeTopic: tc.beforeTopic,
        afterTopic: tc.afterTopic,
        confidence: Math.round(tc.confidence * 100) + '%'
      })),
      chaptersCreated: createdChapters.length,
      createdChapters: autoCreateChapters ? createdChapters : undefined,
      message:
        filteredChanges.length > 0
          ? `Found ${filteredChanges.length} topic change(s)${autoCreateChapters ? `. Created ${createdChapters.length} chapter(s).` : ''}`
          : 'No significant topic changes detected'
    }
  }
})

/**
 * Tool to find highlight-worthy moments based on content and audio energy.
 */
export const findHighlightsTool = tool({
  description:
    'Find highlight-worthy moments in the video by analyzing transcript excitement (exciting words, important phrases) and audio energy (volume spikes). Returns scored segments that could be used for clips or promotion.',
  inputSchema: zodSchema(
    z.object({
      scoreThreshold: z
        .number()
        .optional()
        .default(0.5)
        .describe('Minimum score (0-1) to qualify as a highlight (default: 0.5)'),
      minDuration: z
        .number()
        .optional()
        .default(3)
        .describe('Minimum highlight duration in seconds (default: 3s)'),
      autoCreateHighlights: z
        .boolean()
        .optional()
        .default(false)
        .describe('If true, automatically create highlight markers'),
      maxHighlights: z
        .number()
        .optional()
        .default(10)
        .describe('Maximum number of highlights to return (default: 10)'),
      startTime: z
        .number()
        .optional()
        .describe('Optional: Only analyze content after this timestamp'),
      endTime: z
        .number()
        .optional()
        .describe('Optional: Only analyze content before this timestamp')
    })
  ),
  execute: async ({
    scoreThreshold = 0.5,
    minDuration = 3,
    autoCreateHighlights = false,
    maxHighlights = 10,
    startTime,
    endTime
  }) => {
    const transcriptStore = useTranscriptStore.getState()
    const videoStore = useVideoStore.getState()
    const highlightsStore = useHighlightsStore.getState()

    let segments = transcriptStore.segments
    if (segments.length === 0) {
      return {
        success: false,
        error: 'No transcript available. Please transcribe the video first.'
      }
    }

    // Filter segments by time range if specified
    if (startTime !== undefined || endTime !== undefined) {
      segments = segments.filter((s) => {
        if (startTime !== undefined && s.end < startTime) return false
        if (endTime !== undefined && s.start > endTime) return false
        return true
      })
    }

    // Try to get audio levels for the video
    let audioLevels: number[] = []
    let audioDuration = 0

    if (videoStore.filePath && videoStore.metadata) {
      try {
        const analysisStart = startTime ?? 0
        const analysisEnd = endTime ?? videoStore.metadata.duration
        const levels = await ipc.video.getAudioLevels(
          videoStore.filePath,
          analysisStart,
          analysisEnd
        )
        if (levels) {
          audioLevels = levels
          audioDuration = analysisEnd - analysisStart
        }
      } catch (error) {
        // Continue without audio levels - text analysis only
        console.warn('Could not get audio levels for highlight detection:', error)
      }
    }

    // Find highlight moments
    const highlights = findHighlightMoments(
      segments,
      audioLevels,
      audioDuration || (segments[segments.length - 1]?.end ?? 0),
      minDuration,
      scoreThreshold
    )

    // Filter by time range
    let filteredHighlights = highlights.filter((h) => {
      if (startTime !== undefined && h.end < startTime) return false
      if (endTime !== undefined && h.start > endTime) return false
      return true
    })

    // Limit to maxHighlights
    filteredHighlights = filteredHighlights.slice(0, maxHighlights)

    // Auto-create highlight markers if requested
    const createdHighlights: Array<{
      id: string
      start: number
      end: number
      description: string
    }> = []
    if (autoCreateHighlights) {
      for (const highlight of filteredHighlights) {
        // Check if a highlight already exists in this range
        const existing = highlightsStore.getHighlightsBetween(highlight.start, highlight.end)
        if (existing.length === 0) {
          const created = highlightsStore.addHighlight(
            highlight.start,
            highlight.end,
            highlight.reason
          )
          createdHighlights.push({
            id: created.id,
            start: highlight.start,
            end: highlight.end,
            description: highlight.reason
          })
        }
      }
    }

    return {
      success: true,
      highlightCount: filteredHighlights.length,
      highlights: filteredHighlights.map((h) => ({
        start: h.start,
        end: h.end,
        startFormatted: formatTimestamp(h.start),
        endFormatted: formatTimestamp(h.end),
        duration: formatDuration(h.end - h.start),
        reason: h.reason,
        score: Math.round(h.score * 100) + '%'
      })),
      highlightsCreated: createdHighlights.length,
      createdHighlights: autoCreateHighlights ? createdHighlights : undefined,
      audioAnalysisUsed: audioLevels.length > 0,
      message:
        filteredHighlights.length > 0
          ? `Found ${filteredHighlights.length} highlight-worthy moment(s)${autoCreateHighlights ? `. Created ${createdHighlights.length} highlight(s).` : ''}`
          : 'No highlight-worthy moments detected'
    }
  }
})

/**
 * All tools available to the AI agent
 */
export const allTools = {
  // Core tools
  getTranscript: getTranscriptTool,
  getScreenshot: getScreenshotTool,
  suggestCut: suggestCutTool,
  getAudioLevels: getAudioLevelsTool,
  markChapter: markChapterTool,
  highlightMoment: highlightMomentTool,
  getVideoMetadata: getVideoMetadataTool,

  // Smart detection tools
  detectPauses: detectPausesTool,
  detectRepetitions: detectRepetitionsTool,
  analyzePace: analyzePaceTool,
  suggestChapters: suggestChaptersTool,
  findHighlights: findHighlightsTool
}

export type ToolName = keyof typeof allTools
