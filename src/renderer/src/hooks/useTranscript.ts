import { useState, useCallback, useMemo } from 'react'
import { useTranscriptStore } from '@renderer/stores/transcript.store'
import { useVideoStore } from '@renderer/stores/video.store'
import type { TranscriptWord, TranscriptSegment } from '@shared/types'

interface UseTranscriptOptions {
  initialShowFillers?: boolean
}

interface SearchResult {
  word: TranscriptWord
  segmentId: string
  segmentIndex: number
  wordIndex: number
}

export function useTranscript(options: UseTranscriptOptions = {}) {
  const { initialShowFillers = true } = options

  const [showFillerWords, setShowFillerWords] = useState(initialShowFillers)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [currentSearchIndex, setCurrentSearchIndex] = useState(0)

  const { segments, getWordAtTime, getSegmentAtTime } = useTranscriptStore()
  const { currentTime, setCurrentTime } = useVideoStore()

  // Get the current word based on playback time
  const currentWord = useMemo(() => {
    return getWordAtTime(currentTime)
  }, [currentTime, getWordAtTime])

  // Get the current segment based on playback time
  const currentSegment = useMemo(() => {
    return getSegmentAtTime(currentTime)
  }, [currentTime, getSegmentAtTime])

  // Filter segments based on filler word visibility
  const filteredSegments = useMemo(() => {
    if (showFillerWords) {
      return segments
    }

    return segments.map((segment) => ({
      ...segment,
      words: segment.words.filter((word) => !word.isFiller)
    }))
  }, [segments, showFillerWords])

  // Toggle filler word visibility
  const toggleFillerWords = useCallback(() => {
    setShowFillerWords((prev) => !prev)
  }, [])

  // Search through transcript
  const searchTranscript = useCallback(
    (query: string) => {
      setSearchQuery(query)

      if (!query.trim()) {
        setSearchResults([])
        setCurrentSearchIndex(0)
        return
      }

      const normalizedQuery = query.toLowerCase().trim()
      const results: SearchResult[] = []

      segments.forEach((segment, segmentIndex) => {
        segment.words.forEach((word, wordIndex) => {
          if (word.word.toLowerCase().includes(normalizedQuery)) {
            results.push({
              word,
              segmentId: segment.id,
              segmentIndex,
              wordIndex
            })
          }
        })
      })

      setSearchResults(results)
      setCurrentSearchIndex(0)

      // Seek to first result if found
      if (results.length > 0) {
        setCurrentTime(results[0].word.start)
      }
    },
    [segments, setCurrentTime]
  )

  // Navigate to next search result
  const nextSearchResult = useCallback(() => {
    if (searchResults.length === 0) return

    const nextIndex = (currentSearchIndex + 1) % searchResults.length
    setCurrentSearchIndex(nextIndex)
    setCurrentTime(searchResults[nextIndex].word.start)
  }, [searchResults, currentSearchIndex, setCurrentTime])

  // Navigate to previous search result
  const prevSearchResult = useCallback(() => {
    if (searchResults.length === 0) return

    const prevIndex =
      (currentSearchIndex - 1 + searchResults.length) % searchResults.length
    setCurrentSearchIndex(prevIndex)
    setCurrentTime(searchResults[prevIndex].word.start)
  }, [searchResults, currentSearchIndex, setCurrentTime])

  // Clear search
  const clearSearch = useCallback(() => {
    setSearchQuery('')
    setSearchResults([])
    setCurrentSearchIndex(0)
  }, [])

  // Seek to a specific word
  const seekToWord = useCallback(
    (word: TranscriptWord) => {
      setCurrentTime(word.start)
    },
    [setCurrentTime]
  )

  // Get all filler words in transcript
  const fillerWords = useMemo(() => {
    const fillers: TranscriptWord[] = []
    segments.forEach((segment) => {
      segment.words.forEach((word) => {
        if (word.isFiller) {
          fillers.push(word)
        }
      })
    })
    return fillers
  }, [segments])

  // Get filler word statistics
  const fillerWordStats = useMemo(() => {
    const stats: Record<string, number> = {}
    fillerWords.forEach((word) => {
      const normalizedWord = word.word.toLowerCase().trim()
      stats[normalizedWord] = (stats[normalizedWord] || 0) + 1
    })
    return stats
  }, [fillerWords])

  // Check if a word is the current search result
  const isCurrentSearchResult = useCallback(
    (segmentId: string, wordIndex: number) => {
      if (searchResults.length === 0) return false
      const current = searchResults[currentSearchIndex]
      return current?.segmentId === segmentId && current?.wordIndex === wordIndex
    },
    [searchResults, currentSearchIndex]
  )

  // Check if a word is in search results
  const isSearchResult = useCallback(
    (segmentId: string, wordIndex: number) => {
      return searchResults.some(
        (result) =>
          result.segmentId === segmentId && result.wordIndex === wordIndex
      )
    },
    [searchResults]
  )

  return {
    // State
    segments: filteredSegments,
    currentWord,
    currentSegment,
    showFillerWords,
    searchQuery,
    searchResults,
    currentSearchIndex,
    fillerWords,
    fillerWordStats,
    hasTranscript: segments.length > 0,

    // Actions
    toggleFillerWords,
    setShowFillerWords,
    searchTranscript,
    nextSearchResult,
    prevSearchResult,
    clearSearch,
    seekToWord,

    // Helpers
    isCurrentSearchResult,
    isSearchResult
  }
}
