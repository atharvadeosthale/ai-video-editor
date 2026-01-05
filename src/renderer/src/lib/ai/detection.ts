/**
 * Smart detection algorithms for automatic content analysis.
 *
 * These functions analyze transcript data to detect pauses, repetitions,
 * pacing issues, topic changes, and highlight-worthy moments.
 */

import type { TranscriptSegment, TranscriptWord } from '@shared/types'

// ============================================
// Types
// ============================================

export interface TimeRange {
  start: number
  end: number
}

export interface PauseDetection {
  start: number
  end: number
  duration: number
}

export interface RepetitionDetection {
  first: TimeRange
  second: TimeRange
  text: string
  similarity: number
}

export interface PaceAnalysis {
  start: number
  end: number
  wpm: number
  wordCount: number
  rating: 'slow' | 'normal' | 'fast'
}

export interface TopicChange {
  timestamp: number
  beforeTopic: string
  afterTopic: string
  confidence: number
}

export interface HighlightMoment {
  start: number
  end: number
  reason: string
  score: number
}

// ============================================
// Pause Detection
// ============================================

/**
 * Detect long pauses in transcript (gaps > threshold between words/segments).
 *
 * Analyzes the timing data to find gaps where no speech is occurring.
 * Useful for identifying dead air that could be cut.
 *
 * @param segments - Transcript segments with word-level timing
 * @param minPauseDuration - Minimum duration in seconds to consider a pause (default: 1.5s)
 * @returns Array of detected pauses with start, end, and duration
 */
export function detectPauses(
  segments: TranscriptSegment[],
  minPauseDuration: number = 1.5
): PauseDetection[] {
  const pauses: PauseDetection[] = []

  if (segments.length === 0) {
    return pauses
  }

  // Collect all words with their timing, sorted by start time
  const allWords: TranscriptWord[] = []
  for (const segment of segments) {
    allWords.push(...segment.words)
  }

  // Sort by start time to ensure correct order
  allWords.sort((a, b) => a.start - b.start)

  if (allWords.length < 2) {
    return pauses
  }

  // Check gaps between consecutive words
  for (let i = 0; i < allWords.length - 1; i++) {
    const currentWord = allWords[i]
    const nextWord = allWords[i + 1]

    const gapStart = currentWord.end
    const gapEnd = nextWord.start
    const gapDuration = gapEnd - gapStart

    if (gapDuration >= minPauseDuration) {
      pauses.push({
        start: gapStart,
        end: gapEnd,
        duration: gapDuration
      })
    }
  }

  // Also check gaps between segments (in case word-level timing is incomplete)
  for (let i = 0; i < segments.length - 1; i++) {
    const currentSegment = segments[i]
    const nextSegment = segments[i + 1]

    const gapStart = currentSegment.end
    const gapEnd = nextSegment.start
    const gapDuration = gapEnd - gapStart

    // Only add if this gap wasn't already captured by word-level analysis
    const alreadyDetected = pauses.some(
      (p) => Math.abs(p.start - gapStart) < 0.1 && Math.abs(p.end - gapEnd) < 0.1
    )

    if (gapDuration >= minPauseDuration && !alreadyDetected) {
      pauses.push({
        start: gapStart,
        end: gapEnd,
        duration: gapDuration
      })
    }
  }

  // Sort by start time and return
  return pauses.sort((a, b) => a.start - b.start)
}

// ============================================
// Repetition Detection
// ============================================

/**
 * Calculate Levenshtein distance between two strings.
 * Used for fuzzy string matching in repetition detection.
 */
function levenshteinDistance(str1: string, str2: string): number {
  const m = str1.length
  const n = str2.length

  // Create a 2D array to store distances
  const dp: number[][] = Array(m + 1)
    .fill(null)
    .map(() => Array(n + 1).fill(0))

  // Initialize first column
  for (let i = 0; i <= m; i++) {
    dp[i][0] = i
  }

  // Initialize first row
  for (let j = 0; j <= n; j++) {
    dp[0][j] = j
  }

  // Fill the rest of the matrix
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (str1[i - 1] === str2[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1]
      } else {
        dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
      }
    }
  }

  return dp[m][n]
}

/**
 * Calculate similarity ratio between two strings (0 to 1).
 * 1 means identical, 0 means completely different.
 */
function stringSimilarity(str1: string, str2: string): number {
  const maxLength = Math.max(str1.length, str2.length)
  if (maxLength === 0) return 1 // Both empty strings are identical

  const distance = levenshteinDistance(str1, str2)
  return 1 - distance / maxLength
}

/**
 * Normalize text for comparison by removing punctuation and converting to lowercase.
 */
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Detect repetitions (similar phrases said multiple times).
 *
 * Identifies when the speaker says similar content more than once,
 * which often indicates restarts, stutters, or redundant content.
 *
 * @param segments - Transcript segments with word-level timing
 * @param similarityThreshold - Minimum similarity (0-1) to consider a repetition (default: 0.8)
 * @returns Array of detected repetitions with timing and text
 */
export function detectRepetitions(
  segments: TranscriptSegment[],
  similarityThreshold: number = 0.8
): RepetitionDetection[] {
  const repetitions: RepetitionDetection[] = []

  if (segments.length === 0) {
    return repetitions
  }

  // Collect all words
  const allWords: TranscriptWord[] = []
  for (const segment of segments) {
    allWords.push(...segment.words)
  }

  if (allWords.length < 4) {
    return repetitions
  }

  // Look for phrase repetitions using sliding window
  // We'll compare phrases of 3-8 words
  const minPhraseLength = 3
  const maxPhraseLength = 8
  const maxGapBetweenRepetitions = 30 // seconds - repetitions should be close together

  for (let phraseLen = minPhraseLength; phraseLen <= maxPhraseLength; phraseLen++) {
    for (let i = 0; i <= allWords.length - phraseLen; i++) {
      const phrase1Words = allWords.slice(i, i + phraseLen)
      const phrase1Text = normalizeText(phrase1Words.map((w) => w.word).join(' '))

      // Skip very short phrases (likely just filler words)
      if (phrase1Text.length < 10) continue

      const phrase1Start = phrase1Words[0].start
      const phrase1End = phrase1Words[phrase1Words.length - 1].end

      // Look for similar phrases after this one (within the gap limit)
      for (let j = i + phraseLen; j <= allWords.length - phraseLen; j++) {
        const phrase2Words = allWords.slice(j, j + phraseLen)
        const phrase2Start = phrase2Words[0].start
        const phrase2End = phrase2Words[phrase2Words.length - 1].end

        // Check if too far apart
        if (phrase2Start - phrase1End > maxGapBetweenRepetitions) break

        const phrase2Text = normalizeText(phrase2Words.map((w) => w.word).join(' '))

        const similarity = stringSimilarity(phrase1Text, phrase2Text)

        if (similarity >= similarityThreshold) {
          // Check if this repetition overlaps with an already detected one
          const overlaps = repetitions.some(
            (r) =>
              (phrase1Start >= r.first.start && phrase1Start <= r.first.end) ||
              (phrase2Start >= r.second.start && phrase2Start <= r.second.end)
          )

          if (!overlaps) {
            repetitions.push({
              first: { start: phrase1Start, end: phrase1End },
              second: { start: phrase2Start, end: phrase2End },
              text: phrase1Words.map((w) => w.word).join(' '),
              similarity
            })
          }
        }
      }
    }
  }

  // Sort by the first occurrence's start time
  return repetitions.sort((a, b) => a.first.start - b.first.start)
}

// ============================================
// Pace Analysis
// ============================================

/**
 * Analyze speaking pace (words per minute) over time.
 *
 * Breaks the transcript into windows and calculates WPM for each,
 * helping identify sections that are too slow or too fast.
 *
 * Normal speaking pace is typically 120-180 WPM:
 * - Slow: < 100 WPM
 * - Normal: 100-180 WPM
 * - Fast: > 180 WPM
 *
 * @param segments - Transcript segments with word-level timing
 * @param windowSize - Size of analysis window in seconds (default: 30s)
 * @returns Array of pace analyses with WPM and rating
 */
export function analyzePace(
  segments: TranscriptSegment[],
  windowSize: number = 30
): PaceAnalysis[] {
  const analyses: PaceAnalysis[] = []

  if (segments.length === 0) {
    return analyses
  }

  // Get all words
  const allWords: TranscriptWord[] = []
  for (const segment of segments) {
    allWords.push(...segment.words)
  }

  if (allWords.length === 0) {
    return analyses
  }

  // Determine the total time range
  const startTime = Math.min(...allWords.map((w) => w.start))
  const endTime = Math.max(...allWords.map((w) => w.end))

  // Analyze in windows
  for (let windowStart = startTime; windowStart < endTime; windowStart += windowSize) {
    const windowEnd = Math.min(windowStart + windowSize, endTime)

    // Count words in this window
    const wordsInWindow = allWords.filter(
      (w) => w.start >= windowStart && w.end <= windowEnd
    )

    const wordCount = wordsInWindow.length
    const actualDuration = windowEnd - windowStart

    // Calculate WPM (words per minute)
    const wpm = actualDuration > 0 ? (wordCount / actualDuration) * 60 : 0

    // Determine rating
    let rating: 'slow' | 'normal' | 'fast'
    if (wpm < 100) {
      rating = 'slow'
    } else if (wpm > 180) {
      rating = 'fast'
    } else {
      rating = 'normal'
    }

    analyses.push({
      start: windowStart,
      end: windowEnd,
      wpm: Math.round(wpm),
      wordCount,
      rating
    })
  }

  return analyses
}

// ============================================
// Topic Change Detection
// ============================================

/**
 * Common transition phrases that indicate topic changes.
 */
const TRANSITION_PHRASES = [
  'moving on',
  'next up',
  'now let',
  'let me talk about',
  'speaking of',
  'another thing',
  'on a different note',
  'changing topics',
  'the next topic',
  'let us discuss',
  "let's discuss",
  "let's talk about",
  'now about',
  'regarding',
  'as for',
  'in terms of',
  'when it comes to',
  'first',
  'second',
  'third',
  'finally',
  'lastly',
  'to start',
  'to begin',
  'in conclusion',
  'to summarize',
  'to wrap up',
  'anyway',
  'so anyway',
  'alright so',
  'okay so'
]

/**
 * Extract key nouns and topics from text.
 * Simple approach: look for capitalized words and common topic indicators.
 */
function extractTopicWords(text: string): string[] {
  const words = text.split(/\s+/)
  const topicWords: string[] = []

  // Look for nouns (simple heuristic: words after "the", "a", "an", or capitalized)
  for (let i = 0; i < words.length; i++) {
    const word = words[i].replace(/[^\w]/g, '')
    const prevWord = i > 0 ? words[i - 1].toLowerCase() : ''

    if (word.length > 3) {
      // After articles often comes the topic
      if (['the', 'a', 'an', 'this', 'that', 'about', 'regarding'].includes(prevWord)) {
        topicWords.push(word.toLowerCase())
      }
      // Capitalized words (not at sentence start) are often topics
      else if (word[0] === word[0].toUpperCase() && i > 0 && !prevWord.endsWith('.')) {
        topicWords.push(word.toLowerCase())
      }
    }
  }

  return topicWords
}

/**
 * Generate a topic label from text.
 */
function generateTopicLabel(text: string): string {
  const topicWords = extractTopicWords(text)

  if (topicWords.length > 0) {
    // Return first 2-3 topic words
    return topicWords.slice(0, 3).join(' ')
  }

  // Fallback: use first few significant words
  const words = text
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 3)
  return words.join(' ').toLowerCase() || 'general discussion'
}

/**
 * Detect topic changes for chapter suggestions.
 *
 * Analyzes transcript content to identify where the topic of discussion
 * shifts, useful for automatically suggesting chapter boundaries.
 *
 * @param segments - Transcript segments with word-level timing
 * @param windowSize - Size of text window to analyze (default: 60 seconds)
 * @returns Array of detected topic changes with timestamps and topic labels
 */
export function detectTopicChanges(
  segments: TranscriptSegment[],
  windowSize: number = 60
): TopicChange[] {
  const changes: TopicChange[] = []

  if (segments.length < 2) {
    return changes
  }

  // Combine segments into time windows for analysis
  const windows: Array<{ start: number; end: number; text: string }> = []
  let currentWindow = { start: segments[0].start, end: 0, text: '' }

  for (const segment of segments) {
    if (segment.start - currentWindow.start > windowSize && currentWindow.text) {
      currentWindow.end = segment.start
      windows.push({ ...currentWindow })
      currentWindow = { start: segment.start, end: 0, text: '' }
    }
    currentWindow.text += ' ' + segment.text
  }

  // Add final window
  if (currentWindow.text) {
    currentWindow.end = segments[segments.length - 1].end
    windows.push(currentWindow)
  }

  if (windows.length < 2) {
    return changes
  }

  // Look for topic changes between windows
  for (let i = 0; i < windows.length - 1; i++) {
    const currentWindow = windows[i]
    const nextWindow = windows[i + 1]

    const currentText = currentWindow.text.toLowerCase()
    const nextText = nextWindow.text.toLowerCase()

    // Check for explicit transition phrases
    let hasTransitionPhrase = false
    for (const phrase of TRANSITION_PHRASES) {
      if (nextText.includes(phrase)) {
        hasTransitionPhrase = true
        break
      }
    }

    // Extract topics from each window
    const currentTopics = extractTopicWords(currentWindow.text)
    const nextTopics = extractTopicWords(nextWindow.text)

    // Calculate topic overlap
    const commonTopics = currentTopics.filter((t) => nextTopics.includes(t))
    const topicOverlap =
      currentTopics.length + nextTopics.length > 0
        ? (commonTopics.length * 2) / (currentTopics.length + nextTopics.length)
        : 1

    // Detect topic change if:
    // 1. Explicit transition phrase found, OR
    // 2. Low topic overlap between windows
    if (hasTransitionPhrase || topicOverlap < 0.3) {
      const confidence = hasTransitionPhrase ? 0.9 : 1 - topicOverlap

      changes.push({
        timestamp: nextWindow.start,
        beforeTopic: generateTopicLabel(currentWindow.text),
        afterTopic: generateTopicLabel(nextWindow.text),
        confidence
      })
    }
  }

  return changes
}

// ============================================
// Highlight Detection
// ============================================

/**
 * Excitement indicators in text.
 */
const EXCITEMENT_WORDS = [
  'amazing',
  'awesome',
  'incredible',
  'unbelievable',
  'wow',
  'fantastic',
  'brilliant',
  'excellent',
  'perfect',
  'best',
  'love',
  'great',
  'exciting',
  'cool',
  'impressive',
  'crazy',
  'insane',
  'ridiculous',
  'finally',
  'huge',
  'massive',
  'important',
  'breaking',
  'announcement',
  'reveal',
  'secret',
  'exclusive',
  'first'
]

/**
 * Phrases that indicate important moments.
 */
const IMPORTANT_PHRASES = [
  'this is important',
  'pay attention',
  'key point',
  'main takeaway',
  'remember this',
  "don't forget",
  'crucial',
  'essential',
  'must know',
  'here it is',
  'the moment',
  'watch this',
  'look at this',
  'check this out',
  'i want to show',
  'the answer is',
  'the solution is',
  'pro tip',
  'quick tip',
  'hot take'
]

/**
 * Calculate text excitement score based on word content.
 */
function calculateTextExcitement(text: string): number {
  const normalizedText = text.toLowerCase()
  let score = 0

  // Check for excitement words
  for (const word of EXCITEMENT_WORDS) {
    if (normalizedText.includes(word)) {
      score += 0.15
    }
  }

  // Check for important phrases
  for (const phrase of IMPORTANT_PHRASES) {
    if (normalizedText.includes(phrase)) {
      score += 0.25
    }
  }

  // Check for exclamation marks (enthusiasm indicator)
  const exclamations = (text.match(/!/g) || []).length
  score += exclamations * 0.1

  // Check for questions (engagement indicator)
  const questions = (text.match(/\?/g) || []).length
  score += questions * 0.05

  // Check for ALL CAPS words (emphasis)
  const capsWords = (text.match(/\b[A-Z]{2,}\b/g) || []).length
  score += capsWords * 0.1

  return Math.min(score, 1) // Cap at 1
}

/**
 * Find highlight moments based on audio energy and transcript excitement.
 *
 * Combines audio analysis (volume spikes) with text analysis (exciting words,
 * important phrases) to identify moments worth highlighting.
 *
 * @param segments - Transcript segments with word-level timing
 * @param audioLevels - Array of normalized audio levels (0-1), evenly distributed across video
 * @param audioDuration - Total duration of the audio in seconds (for mapping levels to time)
 * @param minHighlightDuration - Minimum duration for a highlight in seconds (default: 3s)
 * @param scoreThreshold - Minimum score (0-1) to qualify as highlight (default: 0.5)
 * @returns Array of highlight moments with scores and reasons
 */
export function findHighlightMoments(
  segments: TranscriptSegment[],
  audioLevels: number[],
  audioDuration: number,
  minHighlightDuration: number = 3,
  scoreThreshold: number = 0.5
): HighlightMoment[] {
  const highlights: HighlightMoment[] = []

  if (segments.length === 0) {
    return highlights
  }

  // Calculate average and max audio levels for normalization
  const avgAudioLevel =
    audioLevels.length > 0
      ? audioLevels.reduce((a, b) => a + b, 0) / audioLevels.length
      : 0.5
  const maxAudioLevel = audioLevels.length > 0 ? Math.max(...audioLevels) : 1

  // Time per audio sample
  const timePerSample = audioDuration / (audioLevels.length || 1)

  // Analyze each segment for highlight potential
  for (const segment of segments) {
    // Calculate text excitement score
    const textScore = calculateTextExcitement(segment.text)

    // Calculate audio energy score for this segment
    let audioScore = 0
    if (audioLevels.length > 0) {
      const startSample = Math.floor(segment.start / timePerSample)
      const endSample = Math.min(
        Math.ceil(segment.end / timePerSample),
        audioLevels.length
      )

      if (endSample > startSample) {
        const segmentLevels = audioLevels.slice(startSample, endSample)
        const avgSegmentLevel =
          segmentLevels.reduce((a, b) => a + b, 0) / segmentLevels.length

        // Score based on how much louder than average
        audioScore = maxAudioLevel > 0 ? (avgSegmentLevel - avgAudioLevel) / maxAudioLevel : 0
        audioScore = Math.max(0, Math.min(audioScore * 2, 1)) // Scale and clamp
      }
    }

    // Combined score (weighted average)
    const combinedScore = textScore * 0.6 + audioScore * 0.4

    if (combinedScore >= scoreThreshold) {
      // Determine the reason for highlighting
      let reason = ''

      if (textScore > 0.3 && audioScore > 0.3) {
        reason = 'High energy moment with exciting content'
      } else if (textScore > 0.3) {
        reason = 'Exciting or important content'
      } else if (audioScore > 0.3) {
        reason = 'High audio energy indicates emphasis'
      } else {
        reason = 'Notable moment'
      }

      // Ensure minimum duration
      const duration = segment.end - segment.start
      let highlightStart = segment.start
      let highlightEnd = segment.end

      if (duration < minHighlightDuration) {
        // Expand to meet minimum duration
        const padding = (minHighlightDuration - duration) / 2
        highlightStart = Math.max(0, segment.start - padding)
        highlightEnd = segment.end + padding
      }

      // Check for overlap with existing highlights
      const overlaps = highlights.some(
        (h) => highlightStart < h.end && highlightEnd > h.start
      )

      if (!overlaps) {
        highlights.push({
          start: highlightStart,
          end: highlightEnd,
          reason,
          score: combinedScore
        })
      }
    }
  }

  // Also look for audio-only spikes (might not align with segments)
  if (audioLevels.length > 0) {
    const spikeThreshold = avgAudioLevel + (maxAudioLevel - avgAudioLevel) * 0.7

    let spikeStart: number | null = null
    for (let i = 0; i < audioLevels.length; i++) {
      const time = i * timePerSample
      const level = audioLevels[i]

      if (level >= spikeThreshold) {
        if (spikeStart === null) {
          spikeStart = time
        }
      } else if (spikeStart !== null) {
        const spikeEnd = time
        const spikeDuration = spikeEnd - spikeStart

        if (spikeDuration >= minHighlightDuration) {
          // Check if this spike overlaps with existing highlights
          const overlaps = highlights.some(
            (h) => spikeStart! < h.end && spikeEnd > h.start
          )

          if (!overlaps) {
            // Calculate score for this spike
            const spikeLevels = audioLevels.slice(
              Math.floor(spikeStart / timePerSample),
              i
            )
            const avgSpikeLevel =
              spikeLevels.reduce((a, b) => a + b, 0) / spikeLevels.length
            const spikeScore = maxAudioLevel > 0 ? avgSpikeLevel / maxAudioLevel : 0

            if (spikeScore >= scoreThreshold) {
              highlights.push({
                start: spikeStart,
                end: spikeEnd,
                reason: 'Audio energy spike',
                score: spikeScore
              })
            }
          }
        }
        spikeStart = null
      }
    }
  }

  // Sort by score (highest first) and return
  return highlights.sort((a, b) => b.score - a.score)
}

// ============================================
// Utility Functions
// ============================================

/**
 * Merge overlapping or adjacent time ranges.
 */
export function mergeTimeRanges(
  ranges: TimeRange[],
  maxGap: number = 0.5
): TimeRange[] {
  if (ranges.length === 0) return []

  // Sort by start time
  const sorted = [...ranges].sort((a, b) => a.start - b.start)
  const merged: TimeRange[] = [{ ...sorted[0] }]

  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i]
    const last = merged[merged.length - 1]

    // If current range overlaps or is adjacent to last, merge them
    if (current.start <= last.end + maxGap) {
      last.end = Math.max(last.end, current.end)
    } else {
      merged.push({ ...current })
    }
  }

  return merged
}

/**
 * Format duration in seconds to human-readable string.
 */
export function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`
  }
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${minutes}m ${remainingSeconds.toFixed(0)}s`
}
