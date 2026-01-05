import { useState, useCallback, useMemo } from 'react'
import { Flag, Plus } from 'lucide-react'
import type { Chapter } from '@shared/types'

interface ChapterMarkersProps {
  chapters: Chapter[]
  duration: number
  zoom: number
  scrollLeft: number
  width: number
  currentTime: number
  onSeekToChapter?: (chapter: Chapter) => void
  onAddChapter?: (timestamp: number) => void
}

function formatTimestamp(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

interface ChapterMarkerProps {
  chapter: Chapter
  left: number
  onSeek: () => void
}

function ChapterMarker({ chapter, left, onSeek }: ChapterMarkerProps) {
  const [isHovered, setIsHovered] = useState(false)

  return (
    <div
      className="absolute top-0 bottom-0 cursor-pointer group"
      style={{ left: `${left}px` }}
      onClick={(e) => {
        e.stopPropagation()
        onSeek()
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Vertical line */}
      <div
        className={`
          absolute top-0 bottom-0 w-px transition-all duration-200
          ${isHovered ? 'bg-cyan-400' : 'bg-cyan-500/60'}
        `}
        style={{
          boxShadow: isHovered ? '0 0 8px rgba(34, 211, 238, 0.5)' : 'none'
        }}
      />

      {/* Flag marker at top */}
      <div
        className={`
          absolute -top-0.5 -left-[5px] transition-all duration-200
          ${isHovered ? 'scale-110' : 'scale-100'}
        `}
      >
        <svg
          width="12"
          height="16"
          viewBox="0 0 12 16"
          fill="none"
          className="drop-shadow-md"
        >
          {/* Flag pole */}
          <rect
            x="0"
            y="0"
            width="2"
            height="16"
            fill={isHovered ? '#22d3ee' : '#06b6d4'}
            rx="1"
          />
          {/* Flag */}
          <path
            d="M2 1L11 4L2 7V1Z"
            fill={isHovered ? '#22d3ee' : '#06b6d4'}
            className="transition-colors duration-200"
          />
          {/* Inner flag detail */}
          <path
            d="M3 2L9 4L3 6V2Z"
            fill={isHovered ? '#67e8f9' : '#22d3ee'}
            className="transition-colors duration-200"
          />
        </svg>
      </div>

      {/* Hover tooltip */}
      {isHovered && (
        <div
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 pointer-events-none"
          style={{ minWidth: '140px' }}
        >
          <div className="bg-[#0f1419] border border-cyan-500/30 rounded-lg shadow-2xl overflow-hidden backdrop-blur-sm">
            {/* Header with icon */}
            <div className="flex items-center gap-2 px-3 py-2 bg-cyan-500/10 border-b border-cyan-500/20">
              <Flag className="w-3 h-3 text-cyan-400" />
              <span className="text-[10px] font-semibold text-cyan-400 uppercase tracking-wider">
                Chapter
              </span>
            </div>

            {/* Content */}
            <div className="px-3 py-2 space-y-1.5">
              {/* Title */}
              <p className="text-xs font-medium text-[#fafafa] line-clamp-2">
                {chapter.title}
              </p>

              {/* Timestamp */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-[#71717a] font-medium">AT</span>
                <span className="font-mono text-[10px] text-cyan-400">
                  {formatTimestamp(chapter.timestamp)}
                </span>
              </div>
            </div>

            {/* Footer hint */}
            <div className="px-3 py-1.5 bg-[#0a0d10] text-[9px] text-[#52525a]">
              Click to jump
            </div>
          </div>

          {/* Tooltip arrow */}
          <div
            className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0"
            style={{
              borderLeft: '6px solid transparent',
              borderRight: '6px solid transparent',
              borderTop: '6px solid rgba(6, 182, 212, 0.3)'
            }}
          />
        </div>
      )}
    </div>
  )
}

interface AddChapterButtonProps {
  left: number
  onClick: () => void
}

function AddChapterButton({ left, onClick }: AddChapterButtonProps) {
  const [isHovered, setIsHovered] = useState(false)

  return (
    <div
      className="absolute -top-1 cursor-pointer z-30 transition-all duration-200"
      style={{
        left: `${left}px`,
        transform: 'translateX(-50%)',
        opacity: isHovered ? 1 : 0.6
      }}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className={`
          flex items-center justify-center w-5 h-5 rounded-full
          bg-cyan-500/20 border border-cyan-500/50
          transition-all duration-200
          ${isHovered ? 'bg-cyan-500/30 border-cyan-400 scale-110' : ''}
        `}
      >
        <Plus className="w-3 h-3 text-cyan-400" />
      </div>

      {/* Tooltip */}
      {isHovered && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 whitespace-nowrap">
          <div className="px-2 py-1 bg-[#0f1419] border border-cyan-500/30 rounded text-[10px] text-cyan-400 font-medium">
            Add Chapter Here
          </div>
        </div>
      )}
    </div>
  )
}

export function ChapterMarkers({
  chapters,
  duration,
  zoom,
  scrollLeft,
  width,
  currentTime,
  onSeekToChapter,
  onAddChapter
}: ChapterMarkersProps) {
  // Calculate visible range for optimization
  const visibleStart = scrollLeft / ((width * zoom) / duration)
  const visibleEnd = (scrollLeft + width) / ((width * zoom) / duration)

  // Filter to only visible chapters
  const visibleChapters = useMemo(() => {
    return chapters.filter((chapter) => {
      const margin = duration * 0.05 // 5% margin
      return chapter.timestamp >= visibleStart - margin && chapter.timestamp <= visibleEnd + margin
    })
  }, [chapters, visibleStart, visibleEnd, duration])

  const handleSeekToChapter = useCallback(
    (chapter: Chapter) => {
      if (onSeekToChapter) {
        onSeekToChapter(chapter)
      }
    },
    [onSeekToChapter]
  )

  const handleAddChapter = useCallback(() => {
    if (onAddChapter) {
      onAddChapter(currentTime)
    }
  }, [onAddChapter, currentTime])

  // Calculate add button position (at current playhead)
  const playheadPosition = useMemo(() => {
    if (!duration || !width) return 0
    const timelineWidth = width * zoom
    return (currentTime / duration) * timelineWidth - scrollLeft
  }, [currentTime, duration, width, zoom, scrollLeft])

  const showAddButton = playheadPosition >= 0 && playheadPosition <= width

  return (
    <div className="absolute inset-0 pointer-events-none">
      <div className="relative h-full pointer-events-auto">
        {visibleChapters.map((chapter) => {
          const timelineWidth = width * zoom
          const left = (chapter.timestamp / duration) * timelineWidth - scrollLeft

          // Skip if completely out of view
          if (left < -20 || left > width + 20) return null

          return (
            <ChapterMarker
              key={chapter.id}
              chapter={chapter}
              left={left}
              onSeek={() => handleSeekToChapter(chapter)}
            />
          )
        })}

        {/* Add chapter button at playhead position */}
        {showAddButton && onAddChapter && (
          <AddChapterButton
            left={playheadPosition}
            onClick={handleAddChapter}
          />
        )}
      </div>
    </div>
  )
}
