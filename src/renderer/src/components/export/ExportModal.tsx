import { useState, useCallback, useEffect } from 'react'
import {
  X,
  Download,
  Film,
  FileText,
  FolderOpen,
  Clock,
  Scissors,
  ArrowRight,
  Sparkles,
  Check
} from 'lucide-react'
import { useCutsStore } from '@renderer/stores/cuts.store'
import { useVideoStore } from '@renderer/stores/video.store'
import { ipc } from '@renderer/lib/ipc'
import { ExportProgress } from './ExportProgress'

interface ExportModalProps {
  isOpen: boolean
  onClose: () => void
}

type ExportFormat = 'video' | 'edl'
type VideoFormat = 'mp4' | 'mov' | 'webm'
type Quality = 'high' | 'medium' | 'low'

const VIDEO_FORMAT_OPTIONS: { value: VideoFormat; label: string; description: string }[] = [
  { value: 'mp4', label: 'MP4', description: 'Universal compatibility' },
  { value: 'mov', label: 'MOV', description: 'Apple ecosystem' },
  { value: 'webm', label: 'WebM', description: 'Web optimized' }
]

const QUALITY_OPTIONS: { value: Quality; label: string; description: string }[] = [
  { value: 'high', label: 'High', description: 'Best quality, larger file' },
  { value: 'medium', label: 'Medium', description: 'Balanced' },
  { value: 'low', label: 'Low', description: 'Smaller file size' }
]

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
  return `${minutes}:${secs.toString().padStart(2, '0')}`
}

function formatTimeSaved(seconds: number): string {
  if (seconds < 1) return `${Math.round(seconds * 1000)}ms`
  if (seconds < 60) return `${seconds.toFixed(1)}s`
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}m ${secs}s`
}

export function ExportModal({ isOpen, onClose }: ExportModalProps) {
  const [exportFormat, setExportFormat] = useState<ExportFormat>('video')
  const [videoFormat, setVideoFormat] = useState<VideoFormat>('mp4')
  const [quality, setQuality] = useState<Quality>('high')
  const [outputPath, setOutputPath] = useState<string>('')
  const [isExporting, setIsExporting] = useState(false)
  const [showProgress, setShowProgress] = useState(false)

  const { getAcceptedCuts, getTotalCutDuration, cuts } = useCutsStore()
  const { filePath, fileName, metadata } = useVideoStore()

  const acceptedCuts = getAcceptedCuts()
  const totalCutDuration = getTotalCutDuration()
  const originalDuration = metadata?.duration || 0
  const outputDuration = originalDuration - totalCutDuration

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setIsExporting(false)
      setShowProgress(false)
      setOutputPath('')
    }
  }, [isOpen])

  const handleBrowse = useCallback(async () => {
    const extension = exportFormat === 'edl' ? 'edl' : videoFormat
    const filterName =
      exportFormat === 'edl'
        ? 'Edit Decision List'
        : VIDEO_FORMAT_OPTIONS.find((o) => o.value === videoFormat)?.label || 'Video'

    const defaultName = fileName
      ? `${fileName.replace(/\.[^/.]+$/, '')}_edited.${extension}`
      : `export.${extension}`

    const path = await ipc.export.saveDialog({
      defaultName,
      filters: [{ name: filterName, extensions: [extension] }]
    })

    if (path) {
      setOutputPath(path)
    }
  }, [exportFormat, videoFormat, fileName])

  const handleExport = useCallback(async () => {
    if (!filePath || !outputPath) return

    setIsExporting(true)
    setShowProgress(true)

    try {
      if (exportFormat === 'video') {
        await ipc.export.video({
          format: 'video',
          outputPath,
          videoFormat,
          quality,
          inputPath: filePath,
          cuts: acceptedCuts
        } as any)
      } else {
        await ipc.export.edl({
          format: 'edl',
          outputPath,
          project: {
            id: 'export',
            filePath,
            fileName: fileName || 'video',
            metadata,
            transcript: [],
            cuts,
            chapters: [],
            highlights: [],
            context: '',
            createdAt: Date.now(),
            updatedAt: Date.now()
          }
        } as any)
      }
    } catch (error) {
      console.error('Export failed:', error)
    }
  }, [filePath, outputPath, exportFormat, videoFormat, quality, acceptedCuts, cuts, fileName, metadata])

  const handleProgressComplete = useCallback(() => {
    setIsExporting(false)
  }, [])

  const handleProgressClose = useCallback(() => {
    setShowProgress(false)
    setIsExporting(false)
    onClose()
  }, [onClose])

  if (!isOpen) return null

  const canExport = outputPath && filePath && (exportFormat === 'edl' || acceptedCuts.length > 0 || cuts.length === 0)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-md"
        onClick={!isExporting ? onClose : undefined}
      />

      {/* Modal */}
      <div
        className="
          relative w-full max-w-lg mx-4 rounded-2xl overflow-hidden
          bg-gradient-to-b from-[#1c1c1f] to-[#141416]
          border border-[--color-border]
          shadow-2xl shadow-black/60
        "
        style={{
          animation: 'modalEnter 0.25s ease-out'
        }}
      >
        {/* Ambient glow effect */}
        <div
          className="absolute -top-20 -left-20 w-40 h-40 rounded-full opacity-30 blur-3xl pointer-events-none"
          style={{
            background: exportFormat === 'video'
              ? 'radial-gradient(circle, rgba(59, 130, 246, 0.4) 0%, transparent 70%)'
              : 'radial-gradient(circle, rgba(168, 85, 247, 0.4) 0%, transparent 70%)'
          }}
        />

        {/* Header */}
        <div className="relative px-6 pt-5 pb-4 border-b border-[--color-border-subtle]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 border border-white/10">
                <Download className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[--color-text-primary] tracking-tight">
                  Export Project
                </h2>
                <p className="text-xs text-[--color-text-muted]">
                  {fileName || 'Untitled video'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              disabled={isExporting}
              className="
                p-2 rounded-xl
                text-[--color-text-muted] hover:text-[--color-text-primary]
                hover:bg-white/5 transition-all duration-150
                disabled:opacity-50 disabled:cursor-not-allowed
              "
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Format Tabs */}
        <div className="px-6 pt-4">
          <div className="flex gap-2 p-1 rounded-xl bg-[--color-surface]/50 border border-[--color-border-subtle]">
            <button
              onClick={() => setExportFormat('video')}
              className={`
                flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg
                text-sm font-medium transition-all duration-200
                ${exportFormat === 'video'
                  ? 'bg-gradient-to-r from-blue-500/20 to-blue-600/20 text-blue-400 border border-blue-500/30 shadow-lg shadow-blue-500/10'
                  : 'text-[--color-text-secondary] hover:text-[--color-text-primary] hover:bg-white/5'
                }
              `}
            >
              <Film className="w-4 h-4" />
              <span>Video</span>
              {exportFormat === 'video' && <Check className="w-3.5 h-3.5 ml-1" />}
            </button>
            <button
              onClick={() => setExportFormat('edl')}
              className={`
                flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg
                text-sm font-medium transition-all duration-200
                ${exportFormat === 'edl'
                  ? 'bg-gradient-to-r from-purple-500/20 to-purple-600/20 text-purple-400 border border-purple-500/30 shadow-lg shadow-purple-500/10'
                  : 'text-[--color-text-secondary] hover:text-[--color-text-primary] hover:bg-white/5'
                }
              `}
            >
              <FileText className="w-4 h-4" />
              <span>EDL</span>
              {exportFormat === 'edl' && <Check className="w-3.5 h-3.5 ml-1" />}
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="px-6 py-5 space-y-5">
          {/* Video Options */}
          {exportFormat === 'video' && (
            <div className="grid grid-cols-2 gap-4">
              {/* Format Select */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-[--color-text-muted] uppercase tracking-wider">
                  Format
                </label>
                <div className="relative">
                  <select
                    value={videoFormat}
                    onChange={(e) => setVideoFormat(e.target.value as VideoFormat)}
                    className="
                      w-full px-3 py-2.5 rounded-xl appearance-none cursor-pointer
                      bg-[--color-surface-elevated] border border-[--color-border]
                      text-sm text-[--color-text-primary]
                      hover:border-[--color-border-subtle] focus:border-blue-500/50
                      focus:ring-2 focus:ring-blue-500/20 focus:outline-none
                      transition-all duration-150
                    "
                  >
                    {VIDEO_FORMAT_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label} - {option.description}
                      </option>
                    ))}
                  </select>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-[--color-text-muted]">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Quality Select */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-[--color-text-muted] uppercase tracking-wider">
                  Quality
                </label>
                <div className="relative">
                  <select
                    value={quality}
                    onChange={(e) => setQuality(e.target.value as Quality)}
                    className="
                      w-full px-3 py-2.5 rounded-xl appearance-none cursor-pointer
                      bg-[--color-surface-elevated] border border-[--color-border]
                      text-sm text-[--color-text-primary]
                      hover:border-[--color-border-subtle] focus:border-blue-500/50
                      focus:ring-2 focus:ring-blue-500/20 focus:outline-none
                      transition-all duration-150
                    "
                  >
                    {QUALITY_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label} - {option.description}
                      </option>
                    ))}
                  </select>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-[--color-text-muted]">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* EDL Info */}
          {exportFormat === 'edl' && (
            <div className="p-4 rounded-xl bg-purple-500/5 border border-purple-500/20">
              <div className="flex items-start gap-3">
                <div className="p-1.5 rounded-lg bg-purple-500/15">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                </div>
                <div>
                  <p className="text-sm text-[--color-text-secondary] leading-relaxed">
                    Export as CMX 3600 EDL for use in professional editing software like
                    Premiere Pro, DaVinci Resolve, or Final Cut Pro.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Cuts Summary */}
          <div className="p-4 rounded-xl bg-[--color-surface]/50 border border-[--color-border-subtle]">
            <div className="flex items-center gap-2 mb-3">
              <Scissors className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-semibold text-[--color-text-muted] uppercase tracking-wider">
                Export Summary
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="text-center p-3 rounded-lg bg-[--color-surface-elevated]/50">
                <div className="text-2xl font-bold text-emerald-400 tabular-nums">
                  {acceptedCuts.length}
                </div>
                <div className="text-[10px] text-[--color-text-muted] uppercase tracking-wide mt-0.5">
                  Cuts Applied
                </div>
              </div>

              <div className="text-center p-3 rounded-lg bg-[--color-surface-elevated]/50">
                <div className="text-2xl font-bold text-amber-400 tabular-nums">
                  {formatTimeSaved(totalCutDuration)}
                </div>
                <div className="text-[10px] text-[--color-text-muted] uppercase tracking-wide mt-0.5">
                  Time Removed
                </div>
              </div>

              <div className="text-center p-3 rounded-lg bg-[--color-surface-elevated]/50">
                <div className="flex items-center justify-center gap-1">
                  <span className="text-sm text-[--color-text-muted] line-through tabular-nums">
                    {formatDuration(originalDuration)}
                  </span>
                  <ArrowRight className="w-3 h-3 text-[--color-text-muted]" />
                  <span className="text-lg font-bold text-blue-400 tabular-nums">
                    {formatDuration(outputDuration)}
                  </span>
                </div>
                <div className="text-[10px] text-[--color-text-muted] uppercase tracking-wide mt-0.5">
                  Duration
                </div>
              </div>
            </div>
          </div>

          {/* Output Path */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-[--color-text-muted] uppercase tracking-wider">
              Save Location
            </label>
            <div className="flex gap-2">
              <div
                className="
                  flex-1 px-3 py-2.5 rounded-xl truncate
                  bg-[--color-surface-elevated] border border-[--color-border]
                  text-sm
                  ${outputPath ? 'text-[--color-text-primary]' : 'text-[--color-text-muted]'}
                "
              >
                {outputPath || 'No location selected...'}
              </div>
              <button
                onClick={handleBrowse}
                className="
                  flex items-center gap-2 px-4 py-2.5 rounded-xl
                  bg-[--color-surface-elevated] border border-[--color-border]
                  text-sm font-medium text-[--color-text-secondary]
                  hover:text-[--color-text-primary] hover:border-[--color-border-subtle]
                  hover:bg-white/5 transition-all duration-150
                "
              >
                <FolderOpen className="w-4 h-4" />
                <span>Browse</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[--color-border-subtle] bg-[--color-surface]/30">
          <div className="flex items-center justify-between gap-4">
            <button
              onClick={onClose}
              disabled={isExporting}
              className="
                px-5 py-2.5 rounded-xl
                text-sm font-medium text-[--color-text-secondary]
                hover:text-[--color-text-primary] hover:bg-white/5
                transition-all duration-150
                disabled:opacity-50 disabled:cursor-not-allowed
              "
            >
              Cancel
            </button>
            <button
              onClick={handleExport}
              disabled={!canExport || isExporting}
              className={`
                flex items-center gap-2 px-6 py-2.5 rounded-xl
                text-sm font-semibold transition-all duration-200
                ${canExport && !isExporting
                  ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 hover:from-blue-400 hover:to-blue-500'
                  : 'bg-[--color-surface-elevated] text-[--color-text-muted] border border-[--color-border] cursor-not-allowed'
                }
              `}
            >
              <Download className="w-4 h-4" />
              <span>Export {exportFormat === 'video' ? 'Video' : 'EDL'}</span>
            </button>
          </div>
        </div>

        {/* Progress Overlay */}
        {showProgress && (
          <ExportProgress
            onComplete={handleProgressComplete}
            onClose={handleProgressClose}
          />
        )}
      </div>

      <style>{`
        @keyframes modalEnter {
          from {
            opacity: 0;
            transform: scale(0.95) translateY(10px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
      `}</style>
    </div>
  )
}
