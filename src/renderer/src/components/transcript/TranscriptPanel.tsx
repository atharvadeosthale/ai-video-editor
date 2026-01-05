import { useRef, useEffect, useCallback, useState, memo } from 'react'
import {
  Search,
  X,
  ChevronUp,
  ChevronDown,
  FileText,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  Mic
} from 'lucide-react'
import { useTranscript } from '@renderer/hooks/useTranscript'
import { useTranscriptStore } from '@renderer/stores/transcript.store'
import { useVideoStore } from '@renderer/stores/video.store'
import { TranscriptWord } from './TranscriptWord'
import { FillerWordBadge } from './FillerWordBadge'
import type { TranscriptWord as TranscriptWordType, TranscriptSegment } from '@shared/types'

/**
 * Format time as MM:SS for segment headers
 */
function formatSegmentTime(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

/**
 * TranscriptSegmentBlock - Renders a single transcript segment with timestamp
 */
const TranscriptSegmentBlock = memo(function TranscriptSegmentBlock({
  segment,
  currentWord,
  seekToWord,
  isCurrentSearchResult,
  isSearchResult
}: {
  segment: TranscriptSegment
  currentWord: TranscriptWordType | null
  seekToWord: (word: TranscriptWordType) => void
  isCurrentSearchResult: (segmentId: string, wordIndex: number) => boolean
  isSearchResult: (segmentId: string, wordIndex: number) => boolean
}) {
  const isActiveSegment = currentWord
    ? segment.words.some(
        (w) => w.start === currentWord.start && w.end === currentWord.end
      )
    : false

  return (
    <div
      className={`
        group relative
        transition-colors duration-200
        ${isActiveSegment ? 'bg-amber-500/5' : ''}
      `}
      data-segment-id={segment.id}
    >
      {/* Segment timestamp marker */}
      <div className="flex items-start gap-3 py-3 px-4">
        {/* Timestamp pill */}
        <div
          className={`
            flex-shrink-0 mt-0.5
            px-2 py-1 rounded-md
            font-mono text-[10px] tabular-nums
            transition-colors duration-200
            ${
              isActiveSegment
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                : 'bg-[--color-surface-elevated] text-[--color-text-muted] border border-transparent group-hover:border-[--color-border-subtle]'
            }
          `}
          style={{ fontFeatureSettings: '"tnum"' }}
        >
          {formatSegmentTime(segment.start)}
        </div>

        {/* Words */}
        <p
          className="
            flex-1 leading-relaxed text-sm
            font-[system-ui] tracking-[0.01em]
          "
          style={{
            wordSpacing: '0.05em',
            lineHeight: '1.7'
          }}
        >
          {segment.words.map((word, wordIndex) => (
            <span key={`${segment.id}-${wordIndex}`}>
              <TranscriptWord
                word={word}
                isActive={
                  currentWord?.start === word.start &&
                  currentWord?.end === word.end
                }
                isSearchResult={isSearchResult(segment.id, wordIndex)}
                isCurrentSearchResult={isCurrentSearchResult(segment.id, wordIndex)}
                onClick={seekToWord}
              />
              {/* Word spacing */}
              {wordIndex < segment.words.length - 1 && <span> </span>}
            </span>
          ))}
        </p>
      </div>

      {/* Active segment indicator line */}
      {isActiveSegment && (
        <div
          className="absolute left-0 top-0 bottom-0 w-0.5 bg-amber-500"
          style={{
            boxShadow: '0 0 8px rgba(245, 158, 11, 0.4)'
          }}
        />
      )}
    </div>
  )
})

/**
 * EmptyState - Displayed when no transcript is available
 */
function EmptyState({
  isTranscribing,
  hasVideo,
  onStartTranscription
}: {
  isTranscribing: boolean
  hasVideo: boolean
  onStartTranscription: () => void
}) {
  const { transcriptionProgress } = useTranscriptStore()

  if (isTranscribing) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8">
        {/* Progress indicator */}
        <div className="relative w-20 h-20 mb-6">
          {/* Outer ring */}
          <svg className="w-full h-full -rotate-90" viewBox="0 0 80 80">
            <circle
              cx="40"
              cy="40"
              r="36"
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              className="text-[--color-surface-elevated]"
            />
            <circle
              cx="40"
              cy="40"
              r="36"
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
              className="text-amber-500"
              style={{
                strokeDasharray: `${2 * Math.PI * 36}`,
                strokeDashoffset: `${2 * Math.PI * 36 * (1 - transcriptionProgress / 100)}`,
                transition: 'stroke-dashoffset 0.3s ease'
              }}
            />
          </svg>

          {/* Center content */}
          <div className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-amber-400 animate-spin" />
          </div>
        </div>

        <h3 className="text-sm font-medium text-[--color-text-primary] mb-1">
          Transcribing Audio
        </h3>
        <p className="text-xs text-[--color-text-muted] mb-3">
          Processing your video with Whisper AI
        </p>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-[--color-surface-elevated] rounded-full">
          <span className="text-xs font-mono text-amber-400 tabular-nums">
            {Math.round(transcriptionProgress)}%
          </span>
          <span className="text-xs text-[--color-text-muted]">complete</span>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8">
      {/* Empty state icon */}
      <div
        className="
          w-20 h-20 mb-6 rounded-2xl
          bg-gradient-to-br from-[--color-surface-elevated] to-[--color-surface]
          border border-[--color-border-subtle]
          flex items-center justify-center
        "
        style={{
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.03)'
        }}
      >
        <FileText className="w-8 h-8 text-[--color-text-muted]/40" />
      </div>

      <h3 className="text-sm font-medium text-[--color-text-primary] mb-1">
        No Transcript Available
      </h3>
      <p className="text-xs text-[--color-text-muted] text-center max-w-[200px] mb-6">
        {hasVideo
          ? 'Generate a transcript using Whisper AI to enable text-based editing'
          : 'Load a video first to generate a transcript'}
      </p>

      {/* Transcribe button */}
      {hasVideo && (
        <button
          onClick={onStartTranscription}
          className="
            flex items-center gap-2 px-5 py-2.5
            bg-gradient-to-r from-amber-500 to-orange-500
            text-white text-sm font-medium
            rounded-xl shadow-lg shadow-amber-900/30
            hover:shadow-amber-900/50 hover:scale-105
            active:scale-95
            transition-all duration-150
          "
          style={{
            boxShadow: '0 0 20px rgba(251, 191, 36, 0.2)'
          }}
        >
          <Mic className="w-4 h-4" />
          <span>Generate Transcript</span>
        </button>
      )}
    </div>
  )
}

/**
 * FillerWordsSummary - Shows filler word statistics
 */
function FillerWordsSummary({
  stats,
  totalCount
}: {
  stats: Record<string, number>
  totalCount: number
}) {
  const [isExpanded, setIsExpanded] = useState(false)

  if (totalCount === 0) return null

  const sortedStats = Object.entries(stats).sort((a, b) => b[1] - a[1])
  const topFillers = sortedStats.slice(0, 5)

  return (
    <div className="px-4 py-3 border-b border-[--color-border-subtle] bg-orange-500/5">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between group"
      >
        <div className="flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 text-orange-400" />
          <span className="text-xs font-medium text-orange-400">
            {totalCount} filler word{totalCount !== 1 ? 's' : ''} detected
          </span>
        </div>
        <ChevronDown
          className={`
            w-4 h-4 text-orange-400/60
            transition-transform duration-200
            ${isExpanded ? 'rotate-180' : ''}
          `}
        />
      </button>

      {isExpanded && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {topFillers.map(([word, count]) => (
            <div
              key={word}
              className="flex items-center gap-1.5 px-2 py-1 bg-[--color-surface] rounded-md"
            >
              <FillerWordBadge word={word} size="sm" />
              <span className="text-[10px] font-mono text-[--color-text-muted]">
                x{count}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * TranscriptPanel - Main transcript panel component
 *
 * Features:
 * - Scrollable transcript view with word-level timestamps
 * - Each word is clickable to seek video
 * - Auto-scroll to follow current playback position
 * - Search/filter functionality
 * - Show/hide filler words toggle
 * - Empty state when no transcript
 */
export function TranscriptPanel() {
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [autoScroll, setAutoScroll] = useState(true)
  const lastScrollTime = useRef(0)

  const { isTranscribing, startTranscription } = useTranscriptStore()
  const { filePath } = useVideoStore()
  const hasVideo = Boolean(filePath)

  const handleStartTranscription = useCallback(() => {
    if (filePath) {
      startTranscription(filePath)
    }
  }, [filePath, startTranscription])

  const {
    segments,
    currentWord,
    showFillerWords,
    searchQuery,
    searchResults,
    currentSearchIndex,
    fillerWordStats,
    fillerWords,
    hasTranscript,
    toggleFillerWords,
    searchTranscript,
    nextSearchResult,
    prevSearchResult,
    clearSearch,
    seekToWord,
    isCurrentSearchResult,
    isSearchResult
  } = useTranscript()

  // Auto-scroll to keep current word visible
  useEffect(() => {
    if (!autoScroll || !currentWord || !scrollContainerRef.current) return

    // Debounce scroll updates
    const now = Date.now()
    if (now - lastScrollTime.current < 100) return
    lastScrollTime.current = now

    // Find the active word element
    const activeElement = scrollContainerRef.current.querySelector(
      `[data-timestamp="${currentWord.start}"]`
    )

    if (activeElement) {
      const container = scrollContainerRef.current
      const containerRect = container.getBoundingClientRect()
      const elementRect = activeElement.getBoundingClientRect()

      // Check if element is outside visible area
      const isAbove = elementRect.top < containerRect.top + 60
      const isBelow = elementRect.bottom > containerRect.bottom - 60

      if (isAbove || isBelow) {
        activeElement.scrollIntoView({
          behavior: 'smooth',
          block: 'center'
        })
      }
    }
  }, [currentWord, autoScroll])

  // Detect manual scroll to pause auto-scroll
  const handleScroll = useCallback(() => {
    // Temporarily disable auto-scroll when user scrolls manually
    // Re-enable after 3 seconds of no scrolling
    setAutoScroll(false)

    const timeout = setTimeout(() => {
      setAutoScroll(true)
    }, 3000)

    return () => clearTimeout(timeout)
  }, [])

  // Handle search input
  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      searchTranscript(e.target.value)
    },
    [searchTranscript]
  )

  // Handle search key navigation
  const handleSearchKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        if (e.shiftKey) {
          prevSearchResult()
        } else {
          nextSearchResult()
        }
      } else if (e.key === 'Escape') {
        clearSearch()
      }
    },
    [nextSearchResult, prevSearchResult, clearSearch]
  )

  return (
    <div className="h-full flex flex-col bg-[--color-background]">
      {/* Header */}
      <div className="flex-shrink-0 border-b border-[--color-border-subtle]">
        {/* Title bar */}
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[--color-text-primary]">
              Transcript
            </h2>
            {hasTranscript && (
              <span className="text-[10px] text-[--color-text-muted] font-mono px-1.5 py-0.5 bg-[--color-surface-elevated] rounded">
                {segments.length} segments
              </span>
            )}
          </div>

          {/* Filler words toggle */}
          {hasTranscript && (
            <button
              onClick={toggleFillerWords}
              className={`
                flex items-center gap-1.5 px-2 py-1 rounded-md
                text-[10px] font-medium uppercase tracking-wider
                transition-colors duration-150
                ${
                  showFillerWords
                    ? 'bg-orange-500/15 text-orange-400 border border-orange-500/30'
                    : 'bg-[--color-surface-elevated] text-[--color-text-muted] border border-transparent hover:border-[--color-border-subtle]'
                }
              `}
              title={showFillerWords ? 'Hide filler words' : 'Show filler words'}
            >
              {showFillerWords ? (
                <Eye className="w-3 h-3" />
              ) : (
                <EyeOff className="w-3 h-3" />
              )}
              <span>Fillers</span>
            </button>
          )}
        </div>

        {/* Search bar */}
        {hasTranscript && (
          <div className="px-4 pb-3">
            <div
              className={`
                flex items-center gap-2 px-3 py-2
                bg-[--color-surface] rounded-lg
                border transition-colors duration-150
                ${
                  searchQuery
                    ? 'border-blue-500/50 ring-1 ring-blue-500/20'
                    : 'border-[--color-border-subtle] focus-within:border-[--color-border]'
                }
              `}
            >
              <Search className="w-4 h-4 text-[--color-text-muted] flex-shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search transcript..."
                className="
                  flex-1 bg-transparent text-sm text-[--color-text-primary]
                  placeholder:text-[--color-text-muted] outline-none
                "
              />

              {/* Search results indicator */}
              {searchQuery && (
                <div className="flex items-center gap-1">
                  {searchResults.length > 0 ? (
                    <>
                      <span className="text-[10px] text-[--color-text-muted] font-mono tabular-nums">
                        {currentSearchIndex + 1}/{searchResults.length}
                      </span>
                      <div className="flex items-center">
                        <button
                          onClick={prevSearchResult}
                          className="p-0.5 hover:bg-white/5 rounded transition-colors"
                          title="Previous result (Shift+Enter)"
                        >
                          <ChevronUp className="w-4 h-4 text-[--color-text-muted]" />
                        </button>
                        <button
                          onClick={nextSearchResult}
                          className="p-0.5 hover:bg-white/5 rounded transition-colors"
                          title="Next result (Enter)"
                        >
                          <ChevronDown className="w-4 h-4 text-[--color-text-muted]" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <span className="text-[10px] text-amber-500">No results</span>
                  )}
                  <button
                    onClick={clearSearch}
                    className="p-0.5 hover:bg-white/5 rounded transition-colors ml-1"
                    title="Clear search (Escape)"
                  >
                    <X className="w-4 h-4 text-[--color-text-muted]" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Filler words summary */}
      {hasTranscript && showFillerWords && (
        <FillerWordsSummary
          stats={fillerWordStats}
          totalCount={fillerWords.length}
        />
      )}

      {/* Content */}
      {!hasTranscript ? (
        <EmptyState
          isTranscribing={isTranscribing}
          hasVideo={hasVideo}
          onStartTranscription={handleStartTranscription}
        />
      ) : (
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto"
          onScroll={handleScroll}
        >
          {/* Auto-scroll indicator */}
          {!autoScroll && (
            <button
              onClick={() => setAutoScroll(true)}
              className="
                sticky top-2 left-1/2 -translate-x-1/2 z-10
                flex items-center gap-1.5 px-3 py-1.5
                bg-[--color-surface-elevated]/95 backdrop-blur-sm
                border border-[--color-border]
                rounded-full text-xs text-[--color-text-muted]
                hover:text-[--color-text-secondary]
                transition-colors duration-150
                shadow-lg
              "
            >
              <span>Auto-scroll paused</span>
              <span className="text-amber-400">Click to resume</span>
            </button>
          )}

          {/* Transcript segments */}
          <div className="divide-y divide-[--color-border-subtle]/50">
            {segments.map((segment) => (
              <TranscriptSegmentBlock
                key={segment.id}
                segment={segment}
                currentWord={currentWord}
                seekToWord={seekToWord}
                isCurrentSearchResult={isCurrentSearchResult}
                isSearchResult={isSearchResult}
              />
            ))}
          </div>

          {/* Bottom padding */}
          <div className="h-8" />
        </div>
      )}
    </div>
  )
}
