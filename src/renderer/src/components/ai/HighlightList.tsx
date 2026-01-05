import { useState, useCallback, useMemo, useEffect } from 'react'
import {
  Sparkles,
  Star,
  Trash2,
  Clock,
  Play,
  Download,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Film,
  Loader2,
  Check,
  X
} from 'lucide-react'
import type { Highlight } from '@shared/types'
import { useHighlightsStore } from '@renderer/stores/highlightsStore'
import { useVideoStore } from '@renderer/stores/video.store'
import { ipc } from '@renderer/lib/ipc'

function formatTimestamp(seconds: number): string {
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)

  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`
  }
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}m ${secs}s`
}

interface HighlightItemProps {
  highlight: Highlight
  isActive: boolean
  onSeek: () => void
  onDelete: () => void
}

function HighlightItem({ highlight, isActive, onSeek, onDelete }: HighlightItemProps) {
  const [isHovered, setIsHovered] = useState(false)

  const duration = highlight.endTime - highlight.startTime

  return (
    <div
      className={`
        group relative rounded-lg transition-all duration-200 cursor-pointer overflow-hidden
        ${isActive
          ? 'bg-amber-500/10 border border-amber-500/30'
          : 'bg-[--color-surface-elevated]/50 border border-transparent hover:border-[--color-border]'
        }
      `}
      onClick={onSeek}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Golden shimmer accent on the left */}
      <div
        className={`
          absolute left-0 top-0 bottom-0 w-1 transition-all duration-200
          ${isActive
            ? 'bg-gradient-to-b from-amber-400 via-amber-500 to-orange-500'
            : 'bg-amber-500/40'
          }
        `}
      />

      <div className="flex items-start gap-3 px-4 py-3">
        {/* Star icon with glow effect */}
        <div
          className={`
            relative flex items-center justify-center w-10 h-10 rounded-xl transition-all duration-200
            ${isActive
              ? 'bg-gradient-to-br from-amber-500/25 to-orange-500/15'
              : 'bg-[--color-surface]'
            }
          `}
        >
          <Star
            className={`w-5 h-5 transition-colors duration-200 ${
              isActive ? 'text-amber-400' : 'text-[--color-text-muted]'
            }`}
            fill={isActive ? 'currentColor' : 'none'}
          />
          {isActive && (
            <div className="absolute inset-0 rounded-xl bg-amber-400/20 blur-md" />
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Description */}
          <p className={`
            text-sm font-medium leading-snug transition-colors
            ${isActive ? 'text-[--color-text-primary]' : 'text-[--color-text-secondary]'}
            ${highlight.description ? '' : 'italic text-[--color-text-muted]'}
          `}>
            {highlight.description || 'Untitled highlight'}
          </p>

          {/* Time info */}
          <div className="flex items-center gap-3 mt-2">
            {/* Time range */}
            <div className="flex items-center gap-1.5">
              <Clock className="w-3 h-3 text-[--color-text-muted]" />
              <span className={`
                font-mono text-[11px]
                ${isActive ? 'text-amber-400' : 'text-[--color-text-muted]'}
              `}>
                {formatTimestamp(highlight.startTime)} - {formatTimestamp(highlight.endTime)}
              </span>
            </div>

            {/* Duration badge */}
            <span className={`
              px-1.5 py-0.5 rounded text-[10px] font-medium
              ${isActive
                ? 'bg-amber-500/20 text-amber-400'
                : 'bg-[--color-surface] text-[--color-text-muted]'
              }
            `}>
              {formatDuration(duration)}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div
          className={`
            flex items-center gap-1 transition-opacity duration-200
            ${isHovered ? 'opacity-100' : 'opacity-0'}
          `}
        >
          <button
            onClick={(e) => {
              e.stopPropagation()
              onSeek()
            }}
            className="p-1.5 rounded hover:bg-amber-500/10 text-[--color-text-muted] hover:text-amber-400 transition-colors"
            title="Play highlight"
          >
            <Play className="w-3.5 h-3.5" fill="currentColor" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation()
              onDelete()
            }}
            className="p-1.5 rounded hover:bg-red-500/10 text-[--color-text-muted] hover:text-red-400 transition-colors"
            title="Delete highlight"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}

interface ExportHighlightsButtonProps {
  highlights: Highlight[]
  totalDuration: number
}

type ExportStatus = 'idle' | 'processing' | 'complete' | 'error'

function ExportHighlightsButton({ highlights, totalDuration }: ExportHighlightsButtonProps) {
  const [isHovered, setIsHovered] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [exportStatus, setExportStatus] = useState<ExportStatus>('idle')
  const [exportProgress, setExportProgress] = useState(0)
  const [exportMessage, setExportMessage] = useState('')

  const { filePath, fileName } = useVideoStore()

  // Listen for export progress
  useEffect(() => {
    if (!isExporting) return

    const removeListener = ipc.export.onProgress((data) => {
      setExportProgress(data.progress)
      setExportMessage(data.message)
      if (data.status === 'complete') {
        setExportStatus('complete')
        setTimeout(() => {
          setIsExporting(false)
          setExportStatus('idle')
          setExportProgress(0)
        }, 2000)
      } else if (data.status === 'error') {
        setExportStatus('error')
        setTimeout(() => {
          setIsExporting(false)
          setExportStatus('idle')
          setExportProgress(0)
        }, 3000)
      }
    })

    return () => removeListener()
  }, [isExporting])

  const handleExport = useCallback(async () => {
    if (!filePath || highlights.length === 0) return

    // Open save dialog
    const defaultName = fileName
      ? `${fileName.replace(/\.[^/.]+$/, '')}_highlights.mp4`
      : 'highlights.mp4'

    const outputPath = await ipc.export.saveDialog({
      defaultName,
      filters: [{ name: 'MP4 Video', extensions: ['mp4'] }]
    })

    if (!outputPath) return

    setIsExporting(true)
    setExportStatus('processing')
    setExportProgress(0)
    setExportMessage('Preparing export...')

    try {
      await ipc.export.highlights({
        inputPath: filePath,
        outputPath,
        highlights,
        videoFormat: 'mp4',
        quality: 'high'
      })
    } catch (error) {
      console.error('Export failed:', error)
      setExportStatus('error')
      setExportMessage(error instanceof Error ? error.message : 'Export failed')
      setTimeout(() => {
        setIsExporting(false)
        setExportStatus('idle')
      }, 3000)
    }
  }, [filePath, fileName, highlights])

  if (highlights.length === 0) return null

  // Show progress/status overlay
  if (isExporting) {
    return (
      <div className="w-full rounded-xl bg-[--color-surface-elevated] border border-[--color-border] overflow-hidden">
        <div className="px-4 py-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              {exportStatus === 'processing' && (
                <Loader2 className="w-4 h-4 text-amber-400 animate-spin" />
              )}
              {exportStatus === 'complete' && (
                <div className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center">
                  <Check className="w-3 h-3 text-emerald-400" />
                </div>
              )}
              {exportStatus === 'error' && (
                <div className="w-5 h-5 rounded-full bg-red-500/20 flex items-center justify-center">
                  <X className="w-3 h-3 text-red-400" />
                </div>
              )}
              <span className="text-sm font-medium text-[--color-text-primary]">
                {exportStatus === 'complete' ? 'Export Complete!' :
                 exportStatus === 'error' ? 'Export Failed' : 'Exporting Highlights...'}
              </span>
            </div>
            {exportStatus === 'processing' && (
              <span className="text-xs text-amber-400 font-mono">{Math.round(exportProgress)}%</span>
            )}
          </div>

          {exportStatus === 'processing' && (
            <>
              <div className="h-1.5 bg-[--color-surface] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-300"
                  style={{ width: `${exportProgress}%` }}
                />
              </div>
              <p className="text-[11px] text-[--color-text-muted] mt-1.5">{exportMessage}</p>
            </>
          )}
        </div>
      </div>
    )
  }

  return (
    <button
      onClick={handleExport}
      disabled={!filePath}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="
        w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl
        bg-gradient-to-r from-amber-500/10 via-amber-500/15 to-orange-500/10
        border border-amber-500/30
        text-sm font-medium text-amber-400
        hover:from-amber-500/15 hover:via-amber-500/20 hover:to-orange-500/15
        hover:border-amber-400/50
        transition-all duration-300
        disabled:opacity-50 disabled:cursor-not-allowed
        group
      "
    >
      <Download className={`w-4 h-4 transition-transform duration-300 ${isHovered ? '-translate-y-0.5' : ''}`} />
      <span>Export Highlights Only</span>
      <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-[10px] font-semibold">
        {formatDuration(totalDuration)}
      </span>
      <ExternalLink className={`w-3.5 h-3.5 ml-auto transition-all duration-300 ${isHovered ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-1'}`} />
    </button>
  )
}

export function HighlightList() {
  const { highlights, removeHighlight } = useHighlightsStore()
  const { currentTime, setCurrentTime } = useVideoStore()

  const [isExpanded, setIsExpanded] = useState(true)

  // Find active highlight (current time is within a highlight)
  const activeHighlightId = useMemo(() => {
    return highlights.find(
      (h) => h.startTime <= currentTime && h.endTime >= currentTime
    )?.id || null
  }, [highlights, currentTime])

  // Calculate total highlights duration
  const totalHighlightsDuration = useMemo(() => {
    return highlights.reduce((acc, h) => acc + (h.endTime - h.startTime), 0)
  }, [highlights])

  const handleSeekToHighlight = useCallback(
    (highlight: Highlight) => {
      setCurrentTime(highlight.startTime)
    },
    [setCurrentTime]
  )

  // Empty state
  if (highlights.length === 0) {
    return (
      <div className="h-full flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[--color-border-subtle]">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-amber-500/10">
              <Sparkles className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[--color-text-primary]">Highlights</h3>
              <p className="text-[10px] text-[--color-text-muted]">Best moments</p>
            </div>
          </div>
        </div>

        {/* Empty state content */}
        <div className="flex-1 flex flex-col items-center justify-center px-4 py-12">
          <div
            className="
              w-20 h-20 rounded-2xl mb-6
              bg-gradient-to-br from-amber-500/10 via-yellow-500/10 to-orange-500/10
              border border-[--color-border-subtle]
              flex items-center justify-center
              relative overflow-hidden
            "
          >
            {/* Animated sparkle effect */}
            <div className="absolute inset-0 opacity-30">
              <div
                className="absolute w-8 h-8 bg-amber-400/40 rounded-full blur-xl animate-pulse"
                style={{ top: '20%', left: '20%' }}
              />
              <div
                className="absolute w-6 h-6 bg-yellow-400/30 rounded-full blur-lg animate-pulse"
                style={{ top: '50%', right: '20%', animationDelay: '0.5s' }}
              />
            </div>
            <Sparkles className="w-10 h-10 text-amber-500/50 relative z-10" />
          </div>

          <h3 className="text-base font-semibold text-[--color-text-primary] mb-2">
            No highlights yet
          </h3>

          <p className="text-sm text-[--color-text-muted] text-center max-w-[220px] mb-6">
            AI will identify the most engaging moments in your video and mark them as highlights.
          </p>

          <div className="flex items-center gap-2 text-xs text-[--color-text-muted]">
            <Star className="w-4 h-4 text-amber-500/60" fill="currentColor" />
            <span>Ask AI to find highlights</span>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[--color-border-subtle]">
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center gap-2"
          >
            {isExpanded ? (
              <ChevronDown className="w-4 h-4 text-[--color-text-muted]" />
            ) : (
              <ChevronRight className="w-4 h-4 text-[--color-text-muted]" />
            )}
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span className="text-sm font-medium text-[--color-text-primary]">
                Highlights
              </span>
              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-[10px] font-semibold text-amber-400">
                {highlights.length}
              </span>
            </div>
          </button>

          {/* Total duration badge */}
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[--color-surface-elevated]">
            <Film className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[11px] font-medium text-amber-400">
              {formatDuration(totalHighlightsDuration)}
            </span>
          </div>
        </div>

        {/* Visual timeline of highlights */}
        <div className="relative h-2 bg-[--color-surface] rounded-full overflow-hidden">
          {/* Gradient overlay */}
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(90deg, transparent, rgba(251, 191, 36, 0.1), transparent)'
            }}
          />
          {/* Highlight segments would go here based on actual video duration */}
          <div
            className="absolute h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full"
            style={{
              width: `${Math.min((totalHighlightsDuration / 60) * 10, 100)}%`,
              transition: 'width 0.5s ease-out'
            }}
          />
        </div>
      </div>

      {/* Highlights list */}
      {isExpanded && (
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
          {highlights.map((highlight) => (
            <HighlightItem
              key={highlight.id}
              highlight={highlight}
              isActive={highlight.id === activeHighlightId}
              onSeek={() => handleSeekToHighlight(highlight)}
              onDelete={() => removeHighlight(highlight.id)}
            />
          ))}
        </div>
      )}

      {/* Export button */}
      <div className="px-4 py-3 border-t border-[--color-border-subtle]">
        <ExportHighlightsButton
          highlights={highlights}
          totalDuration={totalHighlightsDuration}
        />
      </div>
    </div>
  )
}

// Compact version for sidebar
export function HighlightListCompact() {
  const { highlights, removeHighlight } = useHighlightsStore()
  const { currentTime, setCurrentTime } = useVideoStore()

  // Find active highlight
  const activeHighlightId = useMemo(() => {
    return highlights.find(
      (h) => h.startTime <= currentTime && h.endTime >= currentTime
    )?.id || null
  }, [highlights, currentTime])

  // Total duration
  const totalDuration = useMemo(() => {
    return highlights.reduce((acc, h) => acc + (h.endTime - h.startTime), 0)
  }, [highlights])

  if (highlights.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-6 px-4">
        <div className="w-10 h-10 rounded-xl bg-[--color-surface-elevated] flex items-center justify-center mb-2">
          <Sparkles className="w-5 h-5 text-[--color-text-muted]/40" />
        </div>
        <p className="text-xs text-[--color-text-muted] text-center">No highlights</p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {/* Quick stats */}
      <div className="flex items-center justify-between px-1 py-1.5">
        <div className="flex items-center gap-1.5">
          <Star className="w-3 h-3 text-amber-400" fill="currentColor" />
          <span className="text-xs text-[--color-text-muted]">{highlights.length} highlights</span>
        </div>
        <span className="text-xs text-amber-400 font-mono">
          {formatDuration(totalDuration)}
        </span>
      </div>

      {/* Highlight items */}
      {highlights.slice(0, 4).map((highlight) => (
        <button
          key={highlight.id}
          onClick={() => setCurrentTime(highlight.startTime)}
          className={`
            w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left
            transition-colors duration-150
            ${highlight.id === activeHighlightId
              ? 'bg-amber-500/10 border border-amber-500/30'
              : 'hover:bg-[--color-surface-elevated]/50 border border-transparent'
            }
          `}
        >
          <Star
            className={`w-3.5 h-3.5 flex-shrink-0 ${
              highlight.id === activeHighlightId ? 'text-amber-400' : 'text-[--color-text-muted]'
            }`}
            fill={highlight.id === activeHighlightId ? 'currentColor' : 'none'}
          />
          <span className={`text-xs truncate flex-1 ${
            highlight.id === activeHighlightId ? 'text-[--color-text-primary]' : 'text-[--color-text-secondary]'
          }`}>
            {highlight.description || 'Highlight'}
          </span>
          <span className={`font-mono text-[10px] ${
            highlight.id === activeHighlightId ? 'text-amber-400' : 'text-[--color-text-muted]'
          }`}>
            {formatDuration(highlight.endTime - highlight.startTime)}
          </span>
        </button>
      ))}

      {highlights.length > 4 && (
        <div className="text-center py-1.5 text-[10px] text-[--color-text-muted]">
          +{highlights.length - 4} more highlights
        </div>
      )}
    </div>
  )
}
