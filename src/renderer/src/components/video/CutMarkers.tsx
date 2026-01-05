import { useCallback, useState, useMemo } from 'react'
import { Scissors, Check, X } from 'lucide-react'
import type { CutDecision } from '@shared/types'
import { useCutsStore } from '@renderer/stores/cuts.store'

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

const CUT_COLORS = {
  pending: {
    bg: 'rgba(245, 158, 11, 0.12)',
    bgHover: 'rgba(245, 158, 11, 0.18)',
    border: '#f59e0b',
    borderFaded: 'rgba(245, 158, 11, 0.5)',
    text: '#fbbf24',
    stripe: 'rgba(245, 158, 11, 0.08)'
  },
  accepted: {
    bg: 'rgba(34, 197, 94, 0.12)',
    bgHover: 'rgba(34, 197, 94, 0.18)',
    border: '#22c55e',
    borderFaded: 'rgba(34, 197, 94, 0.5)',
    text: '#4ade80',
    stripe: 'rgba(34, 197, 94, 0.08)'
  },
  rejected: {
    bg: 'rgba(239, 68, 68, 0.08)',
    bgHover: 'rgba(239, 68, 68, 0.12)',
    border: '#ef4444',
    borderFaded: 'rgba(239, 68, 68, 0.4)',
    text: '#f87171',
    stripe: 'rgba(239, 68, 68, 0.06)'
  }
} as const

function formatDuration(seconds: number): string {
  if (seconds < 1) return `${Math.round(seconds * 1000)}ms`
  if (seconds < 60) return `${seconds.toFixed(1)}s`
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}m ${secs.toFixed(0)}s`
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

interface CutMarkerProps {
  cut: CutDecision
  left: number
  markerWidth: number
  isSelected: boolean
  onSelect: () => void
  onSeek: () => void
}

function CutMarker({ cut, left, markerWidth, isSelected, onSelect, onSeek }: CutMarkerProps) {
  const [isHovered, setIsHovered] = useState(false)
  const { acceptCut, rejectCut } = useCutsStore()
  const colors = CUT_COLORS[cut.status]
  const cutDuration = cut.endTime - cut.startTime

  // Determine if we have room for inline actions
  const showInlineActions = markerWidth > 80 && cut.status === 'pending'
  const showLabel = markerWidth > 50

  return (
    <div
      className={`absolute top-1 bottom-1 cursor-pointer transition-all duration-150 rounded-sm ${
        isSelected ? 'ring-2 ring-white/40 ring-offset-1 ring-offset-[#0a0a0b] z-30' : 'z-10'
      } ${isHovered ? 'z-20' : ''}`}
      style={{
        left: `${left}px`,
        width: `${Math.max(markerWidth, 4)}px`,
        background: isHovered ? colors.bgHover : colors.bg,
        borderLeft: `2px solid ${colors.border}`,
        borderRight: markerWidth > 8 ? `1px solid ${colors.borderFaded}` : 'none'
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
      {/* Striped pattern for rejected cuts */}
      {cut.status === 'rejected' && (
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage: `repeating-linear-gradient(
              45deg,
              transparent,
              transparent 3px,
              ${colors.stripe} 3px,
              ${colors.stripe} 6px
            )`
          }}
        />
      )}

      {/* Diagonal pattern for pending */}
      {cut.status === 'pending' && (
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage: `repeating-linear-gradient(
              -45deg,
              transparent,
              transparent 4px,
              ${colors.stripe} 4px,
              ${colors.stripe} 8px
            )`
          }}
        />
      )}

      {/* Solid fill for accepted */}
      {cut.status === 'accepted' && (
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(to right, ${colors.bg}, ${colors.bgHover})`
          }}
        />
      )}

      {/* Top accent bar */}
      <div
        className="absolute top-0 left-0 right-0 h-1"
        style={{ background: colors.border }}
      />

      {/* Content */}
      <div className="relative h-full flex items-center justify-between px-1.5 gap-1">
        {/* Left: Type label */}
        {showLabel && (
          <div
            className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider truncate"
            style={{ color: colors.text }}
          >
            <Scissors className="w-2.5 h-2.5 flex-shrink-0" />
            <span className="truncate">{cut.type}</span>
          </div>
        )}

        {/* Right: Inline actions for pending cuts */}
        {showInlineActions && (
          <div className="flex items-center gap-0.5 flex-shrink-0">
            <button
              onClick={(e) => {
                e.stopPropagation()
                acceptCut(cut.id)
              }}
              className="p-1 rounded bg-emerald-500/20 hover:bg-emerald-500/40 text-emerald-400 transition-colors"
              title="Accept cut"
            >
              <Check className="w-3 h-3" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation()
                rejectCut(cut.id)
              }}
              className="p-1 rounded bg-red-500/20 hover:bg-red-500/40 text-red-400 transition-colors"
              title="Reject cut"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* Hover tooltip */}
      {isHovered && (
        <div
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 pointer-events-none"
          style={{ minWidth: '200px' }}
        >
          <div className="bg-[#151517] border border-[#2a2a2e] rounded-lg shadow-2xl overflow-hidden">
            {/* Header */}
            <div
              className="flex items-center justify-between px-3 py-2 border-b border-[#252528]"
              style={{ background: `${colors.bg}` }}
            >
              <div className="flex items-center gap-2">
                {cut.status === 'pending' && (
                  <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                )}
                {cut.status === 'accepted' && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                {cut.status === 'rejected' && <X className="w-3.5 h-3.5 text-red-400" />}
                <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: colors.text }}>
                  {cut.status === 'pending' ? 'Pending Review' : cut.status}
                </span>
              </div>
              <span className="text-[10px] font-mono text-[#808088]">
                {formatDuration(cutDuration)}
              </span>
            </div>

            {/* Content */}
            <div className="px-3 py-2 space-y-2">
              {/* Time range */}
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-[#606068] font-medium uppercase tracking-wider">Time</span>
                <span className="font-mono text-[#b0b0b8]">
                  {formatTime(cut.startTime)} → {formatTime(cut.endTime)}
                </span>
              </div>

              {/* Cut type */}
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-[#606068] font-medium uppercase tracking-wider">Type</span>
                <span className="text-[#b0b0b8] capitalize">{cut.type}</span>
              </div>

              {/* Reason */}
              {cut.reason && (
                <div className="pt-2 border-t border-[#252528]">
                  <p className="text-[10px] text-[#909098] leading-relaxed">{cut.reason}</p>
                </div>
              )}
            </div>

            {/* Actions for pending */}
            {cut.status === 'pending' && (
              <div className="flex items-center gap-2 px-3 py-2 bg-[#0d0d0f] border-t border-[#252528]">
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    acceptCut(cut.id)
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 text-[10px] font-medium transition-colors pointer-events-auto"
                >
                  <Check className="w-3 h-3" />
                  Accept
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    rejectCut(cut.id)
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded bg-red-500/20 hover:bg-red-500/30 text-red-400 text-[10px] font-medium transition-colors pointer-events-auto"
                >
                  <X className="w-3 h-3" />
                  Reject
                </button>
              </div>
            )}

            {/* Footer hint */}
            <div className="px-3 py-1.5 bg-[#0a0a0b] text-[9px] text-[#505058] border-t border-[#1a1a1c]">
              Double-click to seek • Click to select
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
  const timelineWidth = width * zoom
  const visibleStart = (scrollLeft / timelineWidth) * duration
  const visibleEnd = ((scrollLeft + width) / timelineWidth) * duration

  // Filter to only visible cuts and sort by status (pending first, then accepted, then rejected)
  const visibleCuts = useMemo(() => {
    const statusOrder = { pending: 0, accepted: 1, rejected: 2 }
    return cuts
      .filter((cut) => cut.endTime >= visibleStart && cut.startTime <= visibleEnd)
      .sort((a, b) => statusOrder[a.status] - statusOrder[b.status])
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

  if (!duration) return null

  return (
    <div className="absolute inset-0">
      <div className="relative h-full">
        {visibleCuts.map((cut) => {
          const left = (cut.startTime / duration) * timelineWidth - scrollLeft
          const cutWidth = ((cut.endTime - cut.startTime) / duration) * timelineWidth

          // Skip if completely out of view
          if (left + cutWidth < -10 || left > width + 10) return null

          return (
            <CutMarker
              key={cut.id}
              cut={cut}
              left={left}
              markerWidth={cutWidth}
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
