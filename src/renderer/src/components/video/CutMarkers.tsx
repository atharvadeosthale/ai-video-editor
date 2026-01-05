import { useCallback, useState, useMemo } from 'react'
import { Scissors, X, Check, AlertCircle } from 'lucide-react'
import type { CutDecision } from '@shared/types'

interface CutMarkersProps {
  cuts: CutDecision[]
  duration: number
  zoom: number
  scrollLeft: number
  width: number
  selectedCutId: string | null
  onSelectCut?: (id: string | null) => void
  onSeekToCut?: (cut: CutDecision) => void
}

const CUT_STATUS_STYLES = {
  pending: {
    bg: 'bg-amber-500/15',
    border: 'border-amber-500/40',
    borderHover: 'hover:border-amber-400/60',
    accent: '#f59e0b',
    icon: AlertCircle,
    label: 'Pending Review'
  },
  accepted: {
    bg: 'bg-emerald-500/15',
    border: 'border-emerald-500/40',
    borderHover: 'hover:border-emerald-400/60',
    accent: '#22c55e',
    icon: Check,
    label: 'Accepted'
  },
  rejected: {
    bg: 'bg-red-500/10',
    border: 'border-red-500/30',
    borderHover: 'hover:border-red-400/50',
    accent: '#ef4444',
    icon: X,
    label: 'Rejected'
  }
} as const

function formatDuration(seconds: number): string {
  if (seconds < 1) {
    return `${Math.round(seconds * 1000)}ms`
  }
  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`
  }
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}m ${secs.toFixed(0)}s`
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  const frames = Math.floor((seconds % 1) * 30)
  return `${mins}:${secs.toString().padStart(2, '0')}:${frames.toString().padStart(2, '0')}`
}

interface CutMarkerProps {
  cut: CutDecision
  left: number
  width: number
  isSelected: boolean
  onSelect: () => void
  onSeek: () => void
}

function CutMarker({ cut, left, width, isSelected, onSelect, onSeek }: CutMarkerProps) {
  const [isHovered, setIsHovered] = useState(false)
  const style = CUT_STATUS_STYLES[cut.status]
  const StatusIcon = style.icon

  const cutDuration = cut.endTime - cut.startTime

  return (
    <div
      className={`
        absolute top-0 bottom-0 cursor-pointer transition-all duration-150
        ${style.bg}
        ${isSelected ? 'ring-1 ring-white/30 z-20' : 'z-10'}
      `}
      style={{
        left: `${left}px`,
        width: `${Math.max(width, 3)}px`,
        borderLeft: `2px solid ${style.accent}`,
        borderRight: width > 6 ? `1px solid ${style.accent}40` : 'none'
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
      {/* Diagonal stripes pattern for visual distinction */}
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage: `repeating-linear-gradient(
            -45deg,
            transparent,
            transparent 4px,
            ${style.accent}15 4px,
            ${style.accent}15 8px
          )`
        }}
      />

      {/* Top marker indicator */}
      <div
        className="absolute -top-0 left-0 h-1 transition-all duration-150"
        style={{
          width: `${Math.max(width, 3)}px`,
          background: `linear-gradient(to right, ${style.accent}, ${style.accent}80)`
        }}
      />

      {/* Cut type badge - only show if wide enough */}
      {width > 40 && (
        <div
          className="absolute top-2 left-1 flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-medium uppercase tracking-wider"
          style={{
            background: `${style.accent}30`,
            color: style.accent,
            border: `1px solid ${style.accent}40`
          }}
        >
          <Scissors className="w-2.5 h-2.5" />
          {cut.type}
        </div>
      )}

      {/* Hover tooltip */}
      {isHovered && (
        <div
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 pointer-events-none"
          style={{ minWidth: '180px' }}
        >
          <div className="bg-[#1a1a1c] border border-[#2a2a2e] rounded-lg shadow-2xl overflow-hidden">
            {/* Header */}
            <div
              className="flex items-center gap-2 px-3 py-2 border-b border-[#2a2a2e]"
              style={{ background: `${style.accent}15` }}
            >
              <StatusIcon
                className="w-3.5 h-3.5"
                style={{ color: style.accent }}
              />
              <span
                className="text-xs font-semibold uppercase tracking-wide"
                style={{ color: style.accent }}
              >
                {style.label}
              </span>
            </div>

            {/* Content */}
            <div className="px-3 py-2 space-y-1.5">
              {/* Time range */}
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-[#71717a] font-medium">TIME</span>
                <span className="font-mono text-[#a1a1aa]">
                  {formatTime(cut.startTime)} - {formatTime(cut.endTime)}
                </span>
              </div>

              {/* Duration */}
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-[#71717a] font-medium">DURATION</span>
                <span className="font-mono text-[#a1a1aa]">
                  {formatDuration(cutDuration)}
                </span>
              </div>

              {/* Cut type */}
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-[#71717a] font-medium">TYPE</span>
                <span className="text-[#a1a1aa] capitalize">{cut.type}</span>
              </div>

              {/* Reason */}
              {cut.reason && (
                <div className="pt-1.5 border-t border-[#2a2a2e]">
                  <p className="text-[10px] text-[#808086] leading-relaxed line-clamp-2">
                    {cut.reason}
                  </p>
                </div>
              )}
            </div>

            {/* Footer hint */}
            <div className="px-3 py-1.5 bg-[#0d0d0f] text-[9px] text-[#52525a]">
              Double-click to seek
            </div>
          </div>

          {/* Tooltip arrow */}
          <div
            className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0"
            style={{
              borderLeft: '6px solid transparent',
              borderRight: '6px solid transparent',
              borderTop: '6px solid #2a2a2e'
            }}
          />
        </div>
      )}
    </div>
  )
}

export function CutMarkers({
  cuts,
  duration,
  zoom,
  scrollLeft,
  width,
  selectedCutId,
  onSelectCut,
  onSeekToCut
}: CutMarkersProps) {
  // Calculate visible range for optimization
  const visibleStart = scrollLeft / ((width * zoom) / duration)
  const visibleEnd = (scrollLeft + width) / ((width * zoom) / duration)

  // Filter to only visible cuts
  const visibleCuts = useMemo(() => {
    return cuts.filter((cut) => {
      return cut.endTime >= visibleStart && cut.startTime <= visibleEnd
    })
  }, [cuts, visibleStart, visibleEnd])

  const handleSelectCut = useCallback(
    (id: string) => {
      if (onSelectCut) {
        onSelectCut(selectedCutId === id ? null : id)
      }
    },
    [onSelectCut, selectedCutId]
  )

  const handleSeekToCut = useCallback(
    (cut: CutDecision) => {
      if (onSeekToCut) {
        onSeekToCut(cut)
      }
    },
    [onSeekToCut]
  )

  return (
    <div className="absolute inset-0 pointer-events-none">
      <div className="relative h-full pointer-events-auto">
        {visibleCuts.map((cut) => {
          const timelineWidth = width * zoom
          const left = (cut.startTime / duration) * timelineWidth - scrollLeft
          const cutWidth = ((cut.endTime - cut.startTime) / duration) * timelineWidth

          // Skip if completely out of view
          if (left + cutWidth < 0 || left > width) return null

          return (
            <CutMarker
              key={cut.id}
              cut={cut}
              left={left}
              width={cutWidth}
              isSelected={selectedCutId === cut.id}
              onSelect={() => handleSelectCut(cut.id)}
              onSeek={() => handleSeekToCut(cut)}
            />
          )
        })}
      </div>
    </div>
  )
}
