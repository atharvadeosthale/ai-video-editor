import { useState, useMemo, useCallback } from 'react'
import {
  Scissors,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Filter,
  ArrowUpDown,
  Volume2,
  Pause,
  AlertTriangle,
  Repeat,
  Sparkles
} from 'lucide-react'
import type { CutDecision, CutType, CutStatus } from '@shared/types'
import { useCutsStore } from '@renderer/stores/cuts.store'
import { CutSuggestion, CutSuggestionCompact } from './CutSuggestion'
import { BatchActions } from './BatchActions'

type SortOption = 'time' | 'type' | 'duration'
type FilterType = 'all' | CutType

// Format duration for display
function formatDuration(seconds: number): string {
  if (seconds < 1) {
    return `${Math.round(seconds * 1000)}ms`
  }
  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`
  }
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  if (mins < 60) {
    return `${mins}m ${secs}s`
  }
  const hours = Math.floor(mins / 60)
  const remainingMins = mins % 60
  return `${hours}h ${remainingMins}m`
}

// Filter type config
const FILTER_CONFIG: Record<FilterType, { icon: typeof Scissors; label: string; color: string }> = {
  all: { icon: Scissors, label: 'All Types', color: 'text-[--color-text-secondary]' },
  filler: { icon: Volume2, label: 'Filler Words', color: 'text-orange-400' },
  pause: { icon: Pause, label: 'Pauses', color: 'text-blue-400' },
  irrelevant: { icon: AlertTriangle, label: 'Irrelevant', color: 'text-purple-400' },
  repetition: { icon: Repeat, label: 'Repetition', color: 'text-cyan-400' },
  manual: { icon: Scissors, label: 'Manual', color: 'text-zinc-400' }
}

// Status section config
const STATUS_SECTION_CONFIG: Record<
  CutStatus,
  { icon: typeof AlertCircle; label: string; color: string; emptyMessage: string }
> = {
  pending: {
    icon: AlertCircle,
    label: 'Pending Review',
    color: 'text-amber-400',
    emptyMessage: 'No pending cuts'
  },
  accepted: {
    icon: CheckCircle2,
    label: 'Accepted',
    color: 'text-emerald-400',
    emptyMessage: 'No accepted cuts yet'
  },
  rejected: {
    icon: XCircle,
    label: 'Rejected',
    color: 'text-red-400',
    emptyMessage: 'No rejected cuts'
  }
}

interface StatusSectionProps {
  status: CutStatus
  cuts: CutDecision[]
  isExpanded: boolean
  onToggle: () => void
  selectedCutId: string | null
  onSelectCut: (id: string | null) => void
  viewMode: 'cards' | 'compact'
}

function StatusSection({
  status,
  cuts,
  isExpanded,
  onToggle,
  selectedCutId,
  onSelectCut,
  viewMode
}: StatusSectionProps) {
  const config = STATUS_SECTION_CONFIG[status]
  const Icon = config.icon

  const totalDuration = useMemo(() => {
    return cuts.reduce((acc, cut) => acc + (cut.endTime - cut.startTime), 0)
  }, [cuts])

  return (
    <div className="mb-4">
      {/* Section header */}
      <button
        onClick={onToggle}
        className="
          w-full flex items-center gap-3 px-3 py-2.5 rounded-lg
          hover:bg-[--color-surface-elevated]/50
          transition-colors duration-150
        "
      >
        {/* Expand/collapse icon */}
        {isExpanded ? (
          <ChevronDown className="w-4 h-4 text-[--color-text-muted]" />
        ) : (
          <ChevronRight className="w-4 h-4 text-[--color-text-muted]" />
        )}

        {/* Status icon */}
        <Icon className={`w-4 h-4 ${config.color}`} />

        {/* Label */}
        <span className="text-sm font-medium text-[--color-text-primary]">{config.label}</span>

        {/* Count badge */}
        <span
          className={`
            px-1.5 py-0.5 rounded text-[10px] font-semibold
            ${status === 'pending' ? 'bg-amber-500/15 text-amber-400' : ''}
            ${status === 'accepted' ? 'bg-emerald-500/15 text-emerald-400' : ''}
            ${status === 'rejected' ? 'bg-red-500/15 text-red-400' : ''}
          `}
        >
          {cuts.length}
        </span>

        {/* Duration */}
        {cuts.length > 0 && (
          <span className="ml-auto text-xs text-[--color-text-muted] font-mono">
            {formatDuration(totalDuration)}
          </span>
        )}
      </button>

      {/* Section content */}
      {isExpanded && (
        <div className="mt-2 space-y-2 pl-7">
          {cuts.length === 0 ? (
            <div className="py-4 text-center text-sm text-[--color-text-muted]">
              {config.emptyMessage}
            </div>
          ) : viewMode === 'cards' ? (
            cuts.map((cut) => (
              <CutSuggestion
                key={cut.id}
                cut={cut}
                isSelected={selectedCutId === cut.id}
                onSelect={() => onSelectCut(selectedCutId === cut.id ? null : cut.id)}
              />
            ))
          ) : (
            cuts.map((cut) => (
              <CutSuggestionCompact
                key={cut.id}
                cut={cut}
                isSelected={selectedCutId === cut.id}
                onSelect={() => onSelectCut(selectedCutId === cut.id ? null : cut.id)}
              />
            ))
          )}
        </div>
      )}
    </div>
  )
}

export function CutList() {
  const { cuts, selectedCutId, selectCut } = useCutsStore()

  // UI state
  const [expandedSections, setExpandedSections] = useState<Record<CutStatus, boolean>>({
    pending: true,
    accepted: true,
    rejected: false
  })
  const [filterType, setFilterType] = useState<FilterType>('all')
  const [sortBy, setSortBy] = useState<SortOption>('time')
  const [showFilters, setShowFilters] = useState(false)
  const [viewMode, setViewMode] = useState<'cards' | 'compact'>('cards')

  // Filter and sort cuts
  const filteredCuts = useMemo(() => {
    let result = [...cuts]

    // Apply type filter
    if (filterType !== 'all') {
      result = result.filter((cut) => cut.type === filterType)
    }

    // Apply sort
    result.sort((a, b) => {
      switch (sortBy) {
        case 'time':
          return a.startTime - b.startTime
        case 'type':
          return a.type.localeCompare(b.type)
        case 'duration':
          return b.endTime - b.startTime - (a.endTime - a.startTime)
        default:
          return 0
      }
    })

    return result
  }, [cuts, filterType, sortBy])

  // Group by status
  const groupedCuts = useMemo(() => {
    return {
      pending: filteredCuts.filter((c) => c.status === 'pending'),
      accepted: filteredCuts.filter((c) => c.status === 'accepted'),
      rejected: filteredCuts.filter((c) => c.status === 'rejected')
    }
  }, [filteredCuts])

  // Stats
  const stats = useMemo(() => {
    const pending = groupedCuts.pending.length
    const accepted = groupedCuts.accepted.length
    const rejected = groupedCuts.rejected.length
    const pendingDuration = groupedCuts.pending.reduce(
      (acc, cut) => acc + (cut.endTime - cut.startTime),
      0
    )
    const acceptedDuration = groupedCuts.accepted.reduce(
      (acc, cut) => acc + (cut.endTime - cut.startTime),
      0
    )
    return {
      total: pending + accepted + rejected,
      pending,
      accepted,
      rejected,
      pendingDuration,
      acceptedDuration,
      totalDuration: pendingDuration + acceptedDuration
    }
  }, [groupedCuts])

  const toggleSection = useCallback((status: CutStatus) => {
    setExpandedSections((prev) => ({
      ...prev,
      [status]: !prev[status]
    }))
  }, [])

  const handleSelectCut = useCallback(
    (id: string | null) => {
      selectCut(id)
    },
    [selectCut]
  )

  // Empty state
  if (cuts.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center px-4 py-12">
        <div
          className="
            w-20 h-20 rounded-2xl mb-6
            bg-gradient-to-br from-amber-500/10 via-orange-500/10 to-red-500/10
            border border-[--color-border-subtle]
            flex items-center justify-center
          "
        >
          <Scissors className="w-10 h-10 text-amber-500/40" />
        </div>

        <h3 className="text-base font-semibold text-[--color-text-primary] mb-2">
          No cuts suggested yet
        </h3>

        <p className="text-sm text-[--color-text-muted] text-center max-w-[220px] mb-6">
          AI will analyze your video and suggest cuts to remove filler words, pauses, and more.
        </p>

        <div className="flex items-center gap-2 text-xs text-[--color-text-muted]">
          <Sparkles className="w-4 h-4 text-amber-500/60" />
          <span>Ask AI to find cuts in your video</span>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header with stats */}
      <div className="px-4 py-3 border-b border-[--color-border-subtle]">
        {/* Stats row */}
        <div className="flex items-center gap-4 mb-3">
          <div className="flex items-center gap-2">
            <Scissors className="w-4 h-4 text-[--color-text-muted]" />
            <span className="text-sm font-medium text-[--color-text-primary]">
              {stats.total} cuts
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <Clock className="w-3.5 h-3.5 text-[--color-text-muted]" />
            <span className="text-emerald-400 font-medium">
              {formatDuration(stats.acceptedDuration)} saved
            </span>
            {stats.pending > 0 && (
              <>
                <span className="text-[--color-text-muted]">/</span>
                <span className="text-amber-400">{formatDuration(stats.pendingDuration)} pending</span>
              </>
            )}
          </div>
        </div>

        {/* Filter controls */}
        <div className="flex items-center gap-2">
          {/* Filter dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`
                flex items-center gap-2 px-2.5 py-1.5 rounded-lg
                text-[11px] font-medium
                border transition-all duration-150
                ${
                  filterType !== 'all'
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                    : 'bg-[--color-surface-elevated] border-[--color-border] text-[--color-text-secondary] hover:text-[--color-text-primary]'
                }
              `}
            >
              <Filter className="w-3 h-3" />
              <span>{FILTER_CONFIG[filterType].label}</span>
              <ChevronDown className="w-3 h-3" />
            </button>

            {showFilters && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowFilters(false)} />
                <div
                  className="
                    absolute top-full left-0 mt-1 z-50
                    w-44 py-1.5 rounded-xl
                    bg-[--color-surface-elevated] border border-[--color-border]
                    shadow-xl shadow-black/40
                  "
                >
                  {(Object.keys(FILTER_CONFIG) as FilterType[]).map((type) => {
                    const config = FILTER_CONFIG[type]
                    const Icon = config.icon
                    return (
                      <button
                        key={type}
                        onClick={() => {
                          setFilterType(type)
                          setShowFilters(false)
                        }}
                        className={`
                          w-full flex items-center gap-2.5 px-3 py-2
                          text-[11px] font-medium
                          hover:bg-white/5 transition-colors
                          ${filterType === type ? config.color : 'text-[--color-text-secondary]'}
                        `}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{config.label}</span>
                        {filterType === type && (
                          <CheckCircle2 className="w-3 h-3 ml-auto text-amber-400" />
                        )}
                      </button>
                    )
                  })}
                </div>
              </>
            )}
          </div>

          {/* Sort dropdown */}
          <button
            onClick={() => setSortBy(sortBy === 'time' ? 'duration' : sortBy === 'duration' ? 'type' : 'time')}
            className="
              flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg
              bg-[--color-surface-elevated] border border-[--color-border]
              text-[11px] font-medium text-[--color-text-secondary]
              hover:text-[--color-text-primary] transition-colors
            "
          >
            <ArrowUpDown className="w-3 h-3" />
            <span className="capitalize">{sortBy}</span>
          </button>

          {/* View mode toggle */}
          <div className="ml-auto flex items-center">
            <button
              onClick={() => setViewMode('cards')}
              className={`
                px-2 py-1.5 rounded-l-lg border-y border-l
                text-[10px] font-medium transition-colors
                ${
                  viewMode === 'cards'
                    ? 'bg-[--color-surface-elevated] border-[--color-border] text-[--color-text-primary]'
                    : 'bg-transparent border-[--color-border-subtle] text-[--color-text-muted] hover:text-[--color-text-secondary]'
                }
              `}
            >
              Cards
            </button>
            <button
              onClick={() => setViewMode('compact')}
              className={`
                px-2 py-1.5 rounded-r-lg border
                text-[10px] font-medium transition-colors
                ${
                  viewMode === 'compact'
                    ? 'bg-[--color-surface-elevated] border-[--color-border] text-[--color-text-primary]'
                    : 'bg-transparent border-[--color-border-subtle] text-[--color-text-muted] hover:text-[--color-text-secondary]'
                }
              `}
            >
              Compact
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {/* Status sections */}
        <StatusSection
          status="pending"
          cuts={groupedCuts.pending}
          isExpanded={expandedSections.pending}
          onToggle={() => toggleSection('pending')}
          selectedCutId={selectedCutId}
          onSelectCut={handleSelectCut}
          viewMode={viewMode}
        />

        <StatusSection
          status="accepted"
          cuts={groupedCuts.accepted}
          isExpanded={expandedSections.accepted}
          onToggle={() => toggleSection('accepted')}
          selectedCutId={selectedCutId}
          onSelectCut={handleSelectCut}
          viewMode={viewMode}
        />

        <StatusSection
          status="rejected"
          cuts={groupedCuts.rejected}
          isExpanded={expandedSections.rejected}
          onToggle={() => toggleSection('rejected')}
          selectedCutId={selectedCutId}
          onSelectCut={handleSelectCut}
          viewMode={viewMode}
        />
      </div>

      {/* Bottom batch actions */}
      <div className="px-4 py-3 border-t border-[--color-border-subtle]">
        <BatchActions
          pendingCount={stats.pending}
          acceptedCount={stats.accepted}
          rejectedCount={stats.rejected}
          totalTimeSaved={stats.pendingDuration}
        />
      </div>
    </div>
  )
}

// Minimal version for sidebar integration
export function CutListMinimal() {
  const { cuts, selectedCutId, selectCut, getPendingCuts, getAcceptedCuts, getRejectedCuts } =
    useCutsStore()

  const pendingCuts = getPendingCuts()
  const acceptedCuts = getAcceptedCuts()
  const rejectedCuts = getRejectedCuts()

  const totalPendingDuration = useMemo(() => {
    return pendingCuts.reduce((acc, cut) => acc + (cut.endTime - cut.startTime), 0)
  }, [pendingCuts])

  const totalAcceptedDuration = useMemo(() => {
    return acceptedCuts.reduce((acc, cut) => acc + (cut.endTime - cut.startTime), 0)
  }, [acceptedCuts])

  if (cuts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 px-4">
        <div className="w-12 h-12 rounded-xl bg-[--color-surface-elevated] flex items-center justify-center mb-3">
          <Scissors className="w-6 h-6 text-[--color-text-muted]/40" />
        </div>
        <p className="text-sm text-[--color-text-muted] text-center">No cuts yet</p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {/* Quick stats */}
      <div className="flex items-center justify-between px-1 py-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs">
            <div className="w-2 h-2 rounded-full bg-amber-500" />
            <span className="text-[--color-text-muted]">{pendingCuts.length}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <div className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="text-[--color-text-muted]">{acceptedCuts.length}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <div className="w-2 h-2 rounded-full bg-red-500" />
            <span className="text-[--color-text-muted]">{rejectedCuts.length}</span>
          </div>
        </div>
        <span className="text-xs text-emerald-400 font-mono">
          {formatDuration(totalAcceptedDuration)} saved
        </span>
      </div>

      {/* Pending cuts */}
      {pendingCuts.slice(0, 5).map((cut) => (
        <CutSuggestionCompact
          key={cut.id}
          cut={cut}
          isSelected={selectedCutId === cut.id}
          onSelect={() => selectCut(selectedCutId === cut.id ? null : cut.id)}
        />
      ))}

      {pendingCuts.length > 5 && (
        <div className="text-center py-2 text-xs text-[--color-text-muted]">
          +{pendingCuts.length - 5} more pending
        </div>
      )}

      {/* Batch actions */}
      {pendingCuts.length > 0 && (
        <div className="pt-2">
          <BatchActions
            pendingCount={pendingCuts.length}
            acceptedCount={acceptedCuts.length}
            rejectedCount={rejectedCuts.length}
            totalTimeSaved={totalPendingDuration}
            compact
          />
        </div>
      )}
    </div>
  )
}
