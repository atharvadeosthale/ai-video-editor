import { useState, useCallback, useMemo } from 'react'
import { Sparkles, Star } from 'lucide-react'
import type { Highlight } from '@shared/types'

interface HighlightMarkersProps {
  highlights: Highlight[]
  duration: number
  zoom: number
  scrollLeft: number
  width: number
  selectedHighlightId?: string | null
  onSelectHighlight?: (id: string | null) => void
  onSeekToHighlight?: (highlight: Highlight) => void
}

function formatTimeRange(start: number, end: number): string {
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }
  return `${formatTime(start)} - ${formatTime(end)}`
}

function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`
  }
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}m ${secs}s`
}

interface HighlightMarkerProps {
  highlight: Highlight
  left: number
  width: number
  isSelected: boolean
  onSelect: () => void
  onSeek: () => void
}

function HighlightMarker({
  highlight,
  left,
  width,
  isSelected,
  onSelect,
  onSeek
}: HighlightMarkerProps) {
  const [isHovered, setIsHovered] = useState(false)

  const highlightDuration = highlight.endTime - highlight.startTime

  return (
    <div
      className={`
        absolute top-1 bottom-1 cursor-pointer transition-all duration-200 rounded-sm
        ${isSelected ? 'ring-1 ring-amber-400/60 z-20' : 'z-10'}
      `}
      style={{
        left: `${left}px`,
        width: `${Math.max(width, 4)}px`,
        background: isHovered || isSelected
          ? 'linear-gradient(180deg, rgba(251, 191, 36, 0.25) 0%, rgba(245, 158, 11, 0.15) 100%)'
          : 'linear-gradient(180deg, rgba(251, 191, 36, 0.18) 0%, rgba(245, 158, 11, 0.08) 100%)',
        borderLeft: `2px solid ${isHovered || isSelected ? '#fbbf24' : '#f59e0b'}`,
        borderRight: width > 8 ? `1px solid rgba(251, 191, 36, 0.3)` : 'none'
      }}
      onClick={(e) => {
        e.stopPropagation()
        onSelect()
      }}
      onDoubleClick={(e) => {
        e.stopPropagation()
        onSeek()
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Golden shimmer overlay */}
      <div
        className="absolute inset-0 opacity-40 pointer-events-none"
        style={{
          background: `repeating-linear-gradient(
            90deg,
            transparent,
            transparent 4px,
            rgba(251, 191, 36, 0.08) 4px,
            rgba(251, 191, 36, 0.08) 8px
          )`
        }}
      />

      {/* Top highlight bar */}
      <div
        className="absolute top-0 left-0 right-0 h-0.5 transition-all duration-200"
        style={{
          background: isHovered || isSelected
            ? 'linear-gradient(90deg, #fbbf24, #f59e0b)'
            : 'linear-gradient(90deg, #f59e0b, #d97706)'
        }}
      />

      {/* Bottom highlight bar */}
      <div
        className="absolute bottom-0 left-0 right-0 h-0.5 transition-all duration-200"
        style={{
          background: isHovered || isSelected
            ? 'linear-gradient(90deg, #fbbf24, #f59e0b)'
            : 'linear-gradient(90deg, #f59e0b, #d97706)'
        }}
      />

      {/* Star icon for wider highlights */}
      {width > 30 && (
        <div className="absolute top-1 left-1">
          <Star
            className={`w-3 h-3 transition-colors duration-200 ${
              isHovered || isSelected ? 'text-amber-400' : 'text-amber-500/70'
            }`}
            fill="currentColor"
          />
        </div>
      )}

      {/* Hover tooltip */}
      {isHovered && (
        <div
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 pointer-events-none"
          style={{ minWidth: '180px' }}
        >
          <div className="bg-[#1a1409] border border-amber-500/30 rounded-lg shadow-2xl overflow-hidden backdrop-blur-sm">
            {/* Header */}
            <div
              className="flex items-center gap-2 px-3 py-2 border-b border-amber-500/20"
              style={{ background: 'linear-gradient(180deg, rgba(251, 191, 36, 0.15) 0%, rgba(245, 158, 11, 0.05) 100%)' }}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-[10px] font-semibold text-amber-400 uppercase tracking-wider">
                Highlight
              </span>
            </div>

            {/* Content */}
            <div className="px-3 py-2 space-y-2">
              {/* Description */}
              {highlight.description && (
                <p className="text-xs text-[#fafafa] leading-relaxed line-clamp-2">
                  {highlight.description}
                </p>
              )}

              {/* Time range */}
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-[#71717a] font-medium">TIME</span>
                <span className="font-mono text-amber-400">
                  {formatTimeRange(highlight.startTime, highlight.endTime)}
                </span>
              </div>

              {/* Duration */}
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-[#71717a] font-medium">DURATION</span>
                <span className="font-mono text-[#a1a1aa]">
                  {formatDuration(highlightDuration)}
                </span>
              </div>
            </div>

            {/* Footer hint */}
            <div className="px-3 py-1.5 bg-[#120e05] text-[9px] text-[#52525a]">
              Double-click to jump
            </div>
          </div>

          {/* Tooltip arrow */}
          <div
            className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0"
            style={{
              borderLeft: '6px solid transparent',
              borderRight: '6px solid transparent',
              borderTop: '6px solid rgba(245, 158, 11, 0.3)'
            }}
          />
        </div>
      )}
    </div>
  )
}

export function HighlightMarkers({
  highlights,
  duration,
  zoom,
  scrollLeft,
  width,
  selectedHighlightId,
  onSelectHighlight,
  onSeekToHighlight
}: HighlightMarkersProps) {
  // Calculate visible range for optimization
  const visibleStart = scrollLeft / ((width * zoom) / duration)
  const visibleEnd = (scrollLeft + width) / ((width * zoom) / duration)

  // Filter to only visible highlights
  const visibleHighlights = useMemo(() => {
    return highlights.filter((highlight) => {
      return highlight.endTime >= visibleStart && highlight.startTime <= visibleEnd
    })
  }, [highlights, visibleStart, visibleEnd])

  const handleSelectHighlight = useCallback(
    (id: string) => {
      if (onSelectHighlight) {
        onSelectHighlight(selectedHighlightId === id ? null : id)
      }
    },
    [onSelectHighlight, selectedHighlightId]
  )

  const handleSeekToHighlight = useCallback(
    (highlight: Highlight) => {
      if (onSeekToHighlight) {
        onSeekToHighlight(highlight)
      }
    },
    [onSeekToHighlight]
  )

  return (
    <div className="absolute inset-0 pointer-events-none">
      <div className="relative h-full pointer-events-auto">
        {visibleHighlights.map((highlight) => {
          const timelineWidth = width * zoom
          const left = (highlight.startTime / duration) * timelineWidth - scrollLeft
          const highlightWidth = ((highlight.endTime - highlight.startTime) / duration) * timelineWidth

          // Skip if completely out of view
          if (left + highlightWidth < 0 || left > width) return null

          return (
            <HighlightMarker
              key={highlight.id}
              highlight={highlight}
              left={left}
              width={highlightWidth}
              isSelected={selectedHighlightId === highlight.id}
              onSelect={() => handleSelectHighlight(highlight.id)}
              onSeek={() => handleSeekToHighlight(highlight)}
            />
          )
        })}
      </div>
    </div>
  )
}
