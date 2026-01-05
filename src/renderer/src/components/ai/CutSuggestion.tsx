import { useState, useCallback } from 'react'
import {
  Check,
  X,
  Play,
  Scissors,
  MessageCircle,
  Clock,
  Pause,
  Volume2,
  Repeat,
  AlertTriangle
} from 'lucide-react'
import type { CutDecision, CutType } from '@shared/types'
import { useCutsStore } from '@renderer/stores/cuts.store'
import { useVideoStore } from '@renderer/stores/video.store'

interface CutSuggestionProps {
  cut: CutDecision
  isSelected?: boolean
  onSelect?: () => void
}

// Status configuration with colors and styles
const STATUS_CONFIG = {
  pending: {
    gradient: 'from-amber-500/8 via-amber-500/4 to-transparent',
    border: 'border-amber-500/30',
    borderHover: 'hover:border-amber-400/50',
    glow: 'shadow-[inset_0_1px_0_rgba(245,158,11,0.1)]',
    badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    indicator: 'bg-amber-500',
    label: 'Pending'
  },
  accepted: {
    gradient: 'from-emerald-500/8 via-emerald-500/4 to-transparent',
    border: 'border-emerald-500/30',
    borderHover: 'hover:border-emerald-400/50',
    glow: 'shadow-[inset_0_1px_0_rgba(34,197,94,0.1)]',
    badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    indicator: 'bg-emerald-500',
    label: 'Accepted'
  },
  rejected: {
    gradient: 'from-red-500/6 via-red-500/3 to-transparent',
    border: 'border-red-500/20',
    borderHover: 'hover:border-red-400/40',
    glow: 'shadow-[inset_0_1px_0_rgba(239,68,68,0.08)]',
    badge: 'bg-red-500/15 text-red-400 border-red-500/30',
    indicator: 'bg-red-500',
    label: 'Rejected'
  }
} as const

// Cut type configuration with icons and colors
const TYPE_CONFIG: Record<CutType, { icon: typeof Scissors; color: string; label: string }> = {
  filler: {
    icon: Volume2,
    color: 'text-orange-400',
    label: 'Filler'
  },
  pause: {
    icon: Pause,
    color: 'text-blue-400',
    label: 'Pause'
  },
  irrelevant: {
    icon: AlertTriangle,
    color: 'text-purple-400',
    label: 'Irrelevant'
  },
  repetition: {
    icon: Repeat,
    color: 'text-cyan-400',
    label: 'Repetition'
  },
  manual: {
    icon: Scissors,
    color: 'text-zinc-400',
    label: 'Manual'
  }
}

// Format time as mm:ss.ff
function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  const frames = Math.floor((seconds % 1) * 30)
  return `${mins}:${secs.toString().padStart(2, '0')}.${frames.toString().padStart(2, '0')}`
}

// Format duration intelligently
function formatDuration(seconds: number): string {
  if (seconds < 1) {
    return `${Math.round(seconds * 1000)}ms`
  }
  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`
  }
  const mins = Math.floor(seconds / 60)
  const secs = (seconds % 60).toFixed(0)
  return `${mins}m ${secs}s`
}

export function CutSuggestion({ cut, isSelected, onSelect }: CutSuggestionProps) {
  const [isHovered, setIsHovered] = useState(false)
  const { acceptCut, rejectCut, selectCut } = useCutsStore()
  const { setCurrentTime } = useVideoStore()

  const statusStyle = STATUS_CONFIG[cut.status]
  const typeConfig = TYPE_CONFIG[cut.type]
  const TypeIcon = typeConfig.icon
  const duration = cut.endTime - cut.startTime

  const handleAccept = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      acceptCut(cut.id)
    },
    [acceptCut, cut.id]
  )

  const handleReject = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      rejectCut(cut.id)
    },
    [rejectCut, cut.id]
  )

  const handlePreview = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      // Seek to slightly before the cut start for context
      setCurrentTime(Math.max(0, cut.startTime - 0.5))
    },
    [setCurrentTime, cut.startTime]
  )

  const handleClick = useCallback(() => {
    if (onSelect) {
      onSelect()
    } else {
      selectCut(isSelected ? null : cut.id)
    }
  }, [onSelect, selectCut, isSelected, cut.id])

  return (
    <div
      className={`
        group relative rounded-xl overflow-hidden cursor-pointer
        bg-gradient-to-br ${statusStyle.gradient}
        border ${statusStyle.border} ${statusStyle.borderHover}
        ${statusStyle.glow}
        transition-all duration-200 ease-out
        ${isSelected ? 'ring-1 ring-white/20 scale-[1.01]' : ''}
        ${isHovered && !isSelected ? 'scale-[1.005]' : ''}
      `}
      onClick={handleClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Status indicator line */}
      <div
        className={`absolute left-0 top-0 bottom-0 w-[3px] ${statusStyle.indicator}`}
        style={{
          opacity: cut.status === 'pending' ? 1 : 0.7
        }}
      />

      {/* Card content */}
      <div className="pl-4 pr-3 py-3">
        {/* Header row: Type badge + Time range + Duration */}
        <div className="flex items-center justify-between gap-3 mb-2">
          {/* Type badge */}
          <div
            className={`
              inline-flex items-center gap-1.5 px-2 py-1 rounded-md
              bg-[--color-surface-elevated]/80 border border-[--color-border-subtle]
              ${typeConfig.color}
            `}
          >
            <TypeIcon className="w-3 h-3" />
            <span className="text-[10px] font-semibold uppercase tracking-wider">
              {typeConfig.label}
            </span>
          </div>

          {/* Time range */}
          <div className="flex items-center gap-2 text-[11px] font-mono text-[--color-text-muted]">
            <span>{formatTime(cut.startTime)}</span>
            <span className="text-[--color-text-muted]/50">-</span>
            <span>{formatTime(cut.endTime)}</span>
          </div>
        </div>

        {/* Duration badge */}
        <div className="flex items-center gap-2 mb-2.5">
          <div className="flex items-center gap-1.5 text-[10px] text-[--color-text-muted]">
            <Clock className="w-3 h-3" />
            <span className="font-medium">{formatDuration(duration)} to cut</span>
          </div>

          {/* Status badge */}
          <div
            className={`
              px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wider
              border ${statusStyle.badge}
            `}
          >
            {statusStyle.label}
          </div>
        </div>

        {/* Reason / Explanation */}
        {(cut.reason || cut.agentExplanation) && (
          <div className="mb-3">
            <div className="flex items-start gap-2">
              <MessageCircle className="w-3 h-3 mt-0.5 text-[--color-text-muted]/60 flex-shrink-0" />
              <p className="text-[11px] text-[--color-text-secondary] leading-relaxed line-clamp-2">
                {cut.agentExplanation || cut.reason}
              </p>
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex items-center gap-2">
          {/* Preview button */}
          <button
            onClick={handlePreview}
            className={`
              flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg
              bg-[--color-surface-elevated] border border-[--color-border]
              text-[10px] font-medium text-[--color-text-secondary]
              hover:text-[--color-text-primary] hover:border-[--color-border-subtle]
              hover:bg-[--color-surface-elevated]/80
              transition-all duration-150
            `}
          >
            <Play className="w-3 h-3" />
            <span>Preview</span>
          </button>

          {/* Accept/Reject buttons - only show for pending */}
          {cut.status === 'pending' && (
            <>
              <button
                onClick={handleAccept}
                className={`
                  flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg
                  bg-emerald-500/10 border border-emerald-500/30
                  text-[10px] font-medium text-emerald-400
                  hover:bg-emerald-500/20 hover:border-emerald-400/50
                  transition-all duration-150
                `}
              >
                <Check className="w-3 h-3" />
                <span>Accept</span>
              </button>

              <button
                onClick={handleReject}
                className={`
                  flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg
                  bg-red-500/10 border border-red-500/30
                  text-[10px] font-medium text-red-400
                  hover:bg-red-500/20 hover:border-red-400/50
                  transition-all duration-150
                `}
              >
                <X className="w-3 h-3" />
                <span>Reject</span>
              </button>
            </>
          )}

          {/* Undo actions for non-pending */}
          {cut.status === 'accepted' && (
            <button
              onClick={handleReject}
              className={`
                flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg
                bg-[--color-surface-elevated] border border-[--color-border]
                text-[10px] font-medium text-[--color-text-muted]
                hover:text-red-400 hover:border-red-500/30 hover:bg-red-500/10
                transition-all duration-150
              `}
            >
              <X className="w-3 h-3" />
              <span>Undo</span>
            </button>
          )}

          {cut.status === 'rejected' && (
            <button
              onClick={handleAccept}
              className={`
                flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg
                bg-[--color-surface-elevated] border border-[--color-border]
                text-[10px] font-medium text-[--color-text-muted]
                hover:text-emerald-400 hover:border-emerald-500/30 hover:bg-emerald-500/10
                transition-all duration-150
              `}
            >
              <Check className="w-3 h-3" />
              <span>Restore</span>
            </button>
          )}
        </div>
      </div>

      {/* Subtle shine effect on hover */}
      <div
        className={`
          absolute inset-0 pointer-events-none
          bg-gradient-to-r from-transparent via-white/[0.02] to-transparent
          transition-opacity duration-300
          ${isHovered ? 'opacity-100' : 'opacity-0'}
        `}
        style={{
          transform: 'translateX(-100%)',
          animation: isHovered ? 'shine 0.6s ease-out forwards' : 'none'
        }}
      />

      <style>{`
        @keyframes shine {
          to {
            transform: translateX(100%);
          }
        }
      `}</style>
    </div>
  )
}

// Compact variant for dense lists
export function CutSuggestionCompact({ cut, isSelected, onSelect }: CutSuggestionProps) {
  const { acceptCut, rejectCut, selectCut } = useCutsStore()
  const { setCurrentTime } = useVideoStore()

  const statusStyle = STATUS_CONFIG[cut.status]
  const typeConfig = TYPE_CONFIG[cut.type]
  const TypeIcon = typeConfig.icon
  const duration = cut.endTime - cut.startTime

  const handleAccept = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      acceptCut(cut.id)
    },
    [acceptCut, cut.id]
  )

  const handleReject = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      rejectCut(cut.id)
    },
    [rejectCut, cut.id]
  )

  const handlePreview = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      setCurrentTime(Math.max(0, cut.startTime - 0.5))
    },
    [setCurrentTime, cut.startTime]
  )

  const handleClick = useCallback(() => {
    if (onSelect) {
      onSelect()
    } else {
      selectCut(isSelected ? null : cut.id)
    }
  }, [onSelect, selectCut, isSelected, cut.id])

  return (
    <div
      className={`
        group flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer
        bg-[--color-surface]/50 border border-[--color-border-subtle]
        hover:bg-[--color-surface-elevated]/50 hover:border-[--color-border]
        transition-all duration-150
        ${isSelected ? 'ring-1 ring-white/10 bg-[--color-surface-elevated]/70' : ''}
      `}
      onClick={handleClick}
    >
      {/* Status dot */}
      <div className={`w-2 h-2 rounded-full ${statusStyle.indicator} flex-shrink-0`} />

      {/* Type icon */}
      <TypeIcon className={`w-3.5 h-3.5 ${typeConfig.color} flex-shrink-0`} />

      {/* Time range */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 text-[11px] font-mono text-[--color-text-secondary]">
          <span>{formatTime(cut.startTime)}</span>
          <span className="text-[--color-text-muted]/50">-</span>
          <span>{formatTime(cut.endTime)}</span>
          <span className="text-[--color-text-muted]">({formatDuration(duration)})</span>
        </div>
      </div>

      {/* Quick actions */}
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={handlePreview}
          className="p-1 rounded hover:bg-white/10 text-[--color-text-muted] hover:text-[--color-text-primary]"
        >
          <Play className="w-3 h-3" />
        </button>
        {cut.status === 'pending' && (
          <>
            <button
              onClick={handleAccept}
              className="p-1 rounded hover:bg-emerald-500/20 text-[--color-text-muted] hover:text-emerald-400"
            >
              <Check className="w-3 h-3" />
            </button>
            <button
              onClick={handleReject}
              className="p-1 rounded hover:bg-red-500/20 text-[--color-text-muted] hover:text-red-400"
            >
              <X className="w-3 h-3" />
            </button>
          </>
        )}
      </div>
    </div>
  )
}
