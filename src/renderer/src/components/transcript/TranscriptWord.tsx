import { memo, useState, useCallback } from 'react'
import type { TranscriptWord as TranscriptWordType } from '@shared/types'
import { FillerWordIndicator } from './FillerWordBadge'

interface TranscriptWordProps {
  word: TranscriptWordType
  isActive: boolean
  isSearchResult?: boolean
  isCurrentSearchResult?: boolean
  onClick: (word: TranscriptWordType) => void
}

/**
 * Format time as MM:SS.ms for tooltip display
 */
function formatTimestamp(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  const ms = Math.floor((seconds % 1) * 100)
  return `${mins}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`
}

/**
 * TranscriptWord - Individual clickable word component
 *
 * Features:
 * - Click to seek video to word's timestamp
 * - Highlight current word during playback
 * - Different styling for filler words (orange accent)
 * - Hover state shows timestamp tooltip
 * - Search result highlighting
 */
export const TranscriptWord = memo(function TranscriptWord({
  word,
  isActive,
  isSearchResult = false,
  isCurrentSearchResult = false,
  onClick
}: TranscriptWordProps) {
  const [showTooltip, setShowTooltip] = useState(false)

  const handleClick = useCallback(() => {
    onClick(word)
  }, [word, onClick])

  const handleMouseEnter = useCallback(() => {
    setShowTooltip(true)
  }, [])

  const handleMouseLeave = useCallback(() => {
    setShowTooltip(false)
  }, [])

  // Determine word styling based on state
  const getWordClasses = () => {
    const baseClasses = `
      relative inline-block cursor-pointer
      transition-all duration-150 ease-out
      rounded px-0.5 -mx-0.5
    `

    // Active word (currently playing)
    if (isActive) {
      if (word.isFiller) {
        return `${baseClasses} bg-orange-500/30 text-orange-200 ring-1 ring-orange-500/50`
      }
      return `${baseClasses} bg-amber-500/25 text-amber-50 ring-1 ring-amber-500/40`
    }

    // Current search result (highlighted)
    if (isCurrentSearchResult) {
      return `${baseClasses} bg-blue-500/40 text-blue-100 ring-2 ring-blue-400/60`
    }

    // Search result (not current)
    if (isSearchResult) {
      return `${baseClasses} bg-blue-500/20 text-blue-200/90`
    }

    // Filler word
    if (word.isFiller) {
      return `${baseClasses} text-orange-400/80 hover:bg-orange-500/15 hover:text-orange-300`
    }

    // Normal word
    return `${baseClasses} text-[--color-text-secondary] hover:bg-white/5 hover:text-[--color-text-primary]`
  }

  return (
    <span
      className={getWordClasses()}
      onClick={handleClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      data-timestamp={word.start}
    >
      {/* Filler word indicator */}
      {word.isFiller && <FillerWordIndicator />}

      {/* Word text */}
      <span
        className={`
          ${word.isFiller ? 'italic' : ''}
          ${isActive ? 'font-medium' : ''}
        `}
      >
        {word.word}
      </span>

      {/* Active word glow effect */}
      {isActive && (
        <span
          className="absolute inset-0 rounded pointer-events-none"
          style={{
            boxShadow: word.isFiller
              ? '0 0 12px rgba(249, 115, 22, 0.3), inset 0 0 8px rgba(249, 115, 22, 0.1)'
              : '0 0 12px rgba(245, 158, 11, 0.25), inset 0 0 8px rgba(245, 158, 11, 0.1)'
          }}
        />
      )}

      {/* Timestamp tooltip */}
      {showTooltip && (
        <span
          className={`
            absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-1.5
            px-2 py-1 rounded-md
            text-[10px] font-mono tabular-nums whitespace-nowrap
            bg-[#1c1c1f] text-[--color-text-secondary]
            border border-[--color-border]
            shadow-lg shadow-black/40
            pointer-events-none
            animate-in fade-in-0 zoom-in-95 duration-100
          `}
          style={{
            fontFeatureSettings: '"tnum"'
          }}
        >
          {/* Tooltip arrow */}
          <span
            className={`
              absolute top-full left-1/2 -translate-x-1/2
              border-4 border-transparent border-t-[#1c1c1f]
            `}
          />

          {/* Timestamp content */}
          <span className="flex items-center gap-1.5">
            <span className="text-[--color-text-muted]">{formatTimestamp(word.start)}</span>
            <span className="text-[--color-border]">-</span>
            <span className="text-[--color-text-muted]">{formatTimestamp(word.end)}</span>
          </span>

          {/* Confidence indicator */}
          {word.confidence < 0.8 && (
            <span className="flex items-center gap-1 mt-0.5 text-amber-500/80">
              <span className="w-1 h-1 rounded-full bg-amber-500/60" />
              <span>Low confidence</span>
            </span>
          )}
        </span>
      )}
    </span>
  )
})
