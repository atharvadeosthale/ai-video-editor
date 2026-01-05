/**
 * ModelSelector - Whisper Model Selection Interface
 *
 * A professional model selection component with download progress,
 * size indicators, and status badges. Designed for the broadcast
 * control-room aesthetic with precise visual feedback.
 *
 * Features:
 * - Model list with detailed size/capability info
 * - Download progress visualization
 * - Active model indicator
 * - Recommended badge for optimal choice
 */

import { useEffect } from 'react'
import {
  Check,
  Download,
  Loader2,
  HardDrive,
  Zap,
  Clock,
  Star,
  AlertCircle
} from 'lucide-react'
import { useSettingsStore } from '@renderer/stores/settings.store'
import type { WhisperModelSize } from '@shared/types'

interface ModelInfo {
  id: WhisperModelSize
  name: string
  size: string
  description: string
  speed: 'fastest' | 'fast' | 'moderate' | 'slow' | 'slowest'
  accuracy: 'basic' | 'good' | 'better' | 'great' | 'best'
  recommended?: boolean
}

const MODEL_INFO: ModelInfo[] = [
  {
    id: 'tiny',
    name: 'Tiny',
    size: '~75 MB',
    description: 'Fastest processing, basic accuracy',
    speed: 'fastest',
    accuracy: 'basic'
  },
  {
    id: 'base',
    name: 'Base',
    size: '~142 MB',
    description: 'Quick processing, good accuracy',
    speed: 'fast',
    accuracy: 'good'
  },
  {
    id: 'small',
    name: 'Small',
    size: '~466 MB',
    description: 'Balanced speed and accuracy',
    speed: 'moderate',
    accuracy: 'better'
  },
  {
    id: 'medium',
    name: 'Medium',
    size: '~1.5 GB',
    description: 'Great accuracy, reasonable speed',
    speed: 'slow',
    accuracy: 'great',
    recommended: true
  },
  {
    id: 'large',
    name: 'Large',
    size: '~2.9 GB',
    description: 'Best accuracy, slower processing',
    speed: 'slowest',
    accuracy: 'best'
  }
]

const SPEED_COLORS = {
  fastest: 'text-emerald-400',
  fast: 'text-emerald-300',
  moderate: 'text-amber-300',
  slow: 'text-orange-300',
  slowest: 'text-orange-400'
}

const ACCURACY_COLORS = {
  basic: 'text-zinc-400',
  good: 'text-blue-300',
  better: 'text-blue-400',
  great: 'text-violet-300',
  best: 'text-violet-400'
}

export function ModelSelector() {
  const {
    whisperModel,
    availableModels,
    isLoadingModels,
    isDownloadingModel,
    error,
    setWhisperModel,
    loadModels,
    downloadModel
  } = useSettingsStore()

  // Load models on mount
  useEffect(() => {
    loadModels()
  }, [loadModels])

  const getModelStatus = (modelId: WhisperModelSize) => {
    // Safety check in case availableModels is not an array
    const models = Array.isArray(availableModels) ? availableModels : []
    const model = models.find((m) => m.name === modelId)
    return {
      downloaded: model?.downloaded ?? false,
      downloading: model?.downloading ?? false,
      progress: model?.downloadProgress ?? 0
    }
  }

  const handleDownload = async (modelId: WhisperModelSize) => {
    await downloadModel(modelId)
  }

  const handleSelect = (modelId: WhisperModelSize) => {
    const status = getModelStatus(modelId)
    if (status.downloaded) {
      setWhisperModel(modelId)
    }
  }

  return (
    <div className="space-y-3">
      {/* Loading state */}
      {isLoadingModels && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 text-[--color-text-muted] animate-spin" />
          <span className="ml-2 text-sm text-[--color-text-muted]">Loading models...</span>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div
          className="
            flex items-center gap-3 p-4 rounded-xl
            bg-red-500/10 border border-red-500/20
          "
        >
          <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
          <div>
            <div className="text-sm font-medium text-red-300">Error loading models</div>
            <div className="text-xs text-red-300/70">{error}</div>
          </div>
        </div>
      )}

      {/* Model list */}
      {!isLoadingModels && (
        <div className="space-y-2">
          {MODEL_INFO.map((model) => {
            const status = getModelStatus(model.id)
            const isSelected = whisperModel === model.id
            const canSelect = status.downloaded && !status.downloading

            return (
              <div
                key={model.id}
                className={`
                  relative p-4 rounded-xl
                  border transition-all duration-200
                  ${
                    isSelected
                      ? 'bg-gradient-to-r from-amber-500/10 to-orange-500/5 border-amber-500/30'
                      : status.downloaded
                        ? 'bg-[--color-surface]/50 border-[--color-border-subtle] hover:border-[--color-border] cursor-pointer'
                        : 'bg-[--color-surface]/30 border-[--color-border-subtle]'
                  }
                `}
                onClick={() => canSelect && handleSelect(model.id)}
                style={
                  isSelected
                    ? { boxShadow: '0 0 30px rgba(251, 191, 36, 0.08)' }
                    : undefined
                }
              >
                <div className="flex items-start justify-between gap-4">
                  {/* Model Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-semibold text-[--color-text-primary]">
                        {model.name}
                      </span>

                      {/* Badges */}
                      {model.recommended && (
                        <span
                          className="
                            inline-flex items-center gap-1
                            px-2 py-0.5 rounded-full
                            bg-amber-500/15 text-amber-300
                            text-[10px] font-medium uppercase tracking-wider
                          "
                        >
                          <Star className="w-2.5 h-2.5" />
                          Recommended
                        </span>
                      )}

                      {isSelected && status.downloaded && (
                        <span
                          className="
                            inline-flex items-center gap-1
                            px-2 py-0.5 rounded-full
                            bg-emerald-500/15 text-emerald-300
                            text-[10px] font-medium uppercase tracking-wider
                          "
                        >
                          <Check className="w-2.5 h-2.5" />
                          Active
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-[--color-text-muted] mb-3">
                      {model.description}
                    </p>

                    {/* Stats */}
                    <div className="flex items-center gap-4 text-xs">
                      <div className="flex items-center gap-1.5">
                        <HardDrive className="w-3.5 h-3.5 text-[--color-text-muted]" />
                        <span className="text-[--color-text-secondary]">{model.size}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-[--color-text-muted]" />
                        <span className={SPEED_COLORS[model.speed]}>
                          {model.speed.charAt(0).toUpperCase() + model.speed.slice(1)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[--color-text-muted]" />
                        <span className={ACCURACY_COLORS[model.accuracy]}>
                          {model.accuracy.charAt(0).toUpperCase() + model.accuracy.slice(1)} accuracy
                        </span>
                      </div>
                    </div>

                    {/* Download Progress */}
                    {status.downloading && (
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-[--color-text-muted]">Downloading...</span>
                          <span className="text-amber-300 font-mono">
                            {Math.round(status.progress)}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[--color-surface] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-300"
                            style={{ width: `${status.progress}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Action Button */}
                  <div className="flex-shrink-0">
                    {status.downloading ? (
                      <div
                        className="
                          w-10 h-10 rounded-xl
                          bg-amber-500/10 border border-amber-500/30
                          flex items-center justify-center
                        "
                      >
                        <Loader2 className="w-5 h-5 text-amber-400 animate-spin" />
                      </div>
                    ) : status.downloaded ? (
                      <div
                        className={`
                          w-10 h-10 rounded-xl
                          flex items-center justify-center
                          transition-all duration-200
                          ${
                            isSelected
                              ? 'bg-emerald-500/20 border border-emerald-500/30'
                              : 'bg-[--color-surface] border border-[--color-border-subtle]'
                          }
                        `}
                      >
                        <Check
                          className={`w-5 h-5 ${
                            isSelected ? 'text-emerald-400' : 'text-[--color-text-muted]'
                          }`}
                        />
                      </div>
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDownload(model.id)
                        }}
                        disabled={isDownloadingModel}
                        className="
                          w-10 h-10 rounded-xl
                          bg-[--color-surface-elevated]
                          border border-[--color-border]
                          flex items-center justify-center
                          text-[--color-text-muted]
                          hover:text-[--color-text-primary]
                          hover:border-[--color-border]
                          hover:bg-white/5
                          disabled:opacity-50 disabled:cursor-not-allowed
                          transition-all duration-200
                        "
                        title="Download model"
                      >
                        <Download className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Selected indicator line */}
                {isSelected && (
                  <div
                    className="
                      absolute left-0 top-1/2 -translate-y-1/2
                      w-1 h-8 rounded-r-full
                      bg-gradient-to-b from-amber-400 to-orange-500
                    "
                    style={{
                      boxShadow: '0 0 12px rgba(251, 191, 36, 0.4)'
                    }}
                  />
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Help text */}
      <p className="text-xs text-[--color-text-muted] leading-relaxed px-1 pt-2">
        Larger models provide better accuracy but require more disk space and processing time.
        We recommend the <span className="text-amber-300">Medium</span> model for most use cases.
      </p>
    </div>
  )
}
