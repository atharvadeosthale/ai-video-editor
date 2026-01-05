/**
 * ContextInput - Video context form for AI analysis
 *
 * Provides a rich text input for users to describe their video content,
 * with example prompts and quick-action suggestions.
 *
 * Features:
 * - Expandable textarea with character count
 * - Quick prompt suggestions
 * - Analyze button with loading state
 * - API key warning when not configured
 */

import { useState, useRef, useEffect } from 'react'
import {
  Sparkles,
  Video,
  Lightbulb,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Zap,
  Film,
  Mic,
  BookOpen
} from 'lucide-react'

interface ContextInputProps {
  value: string
  onChange: (value: string) => void
  onAnalyze: () => void
  isProcessing: boolean
  hasApiKey: boolean
  hasVideo: boolean
}

const EXAMPLE_PROMPTS = [
  {
    icon: Film,
    label: 'YouTube Video',
    prompt: 'This is a YouTube video tutorial about...'
  },
  {
    icon: Mic,
    label: 'Podcast',
    prompt: 'This is a podcast episode discussing...'
  },
  {
    icon: BookOpen,
    label: 'Educational',
    prompt: 'This is an educational video explaining...'
  },
  {
    icon: Video,
    label: 'Vlog',
    prompt: 'This is a personal vlog about my experience with...'
  }
]

const QUICK_ACTIONS = [
  'Remove all filler words',
  'Cut long pauses',
  'Find highlight moments',
  'Create chapter markers'
]

export function ContextInput({
  value,
  onChange,
  onAnalyze,
  isProcessing,
  hasApiKey,
  hasVideo
}: ContextInputProps) {
  const [isExpanded, setIsExpanded] = useState(true)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`
    }
  }, [value])

  const handlePromptSelect = (prompt: string) => {
    onChange(prompt)
    setShowSuggestions(false)
    textareaRef.current?.focus()
  }

  const canAnalyze = hasApiKey && hasVideo && value.trim().length > 0 && !isProcessing

  return (
    <div
      className="
        relative overflow-hidden
        bg-gradient-to-b from-[--color-surface-elevated]/80 to-[--color-surface]/50
        border-b border-[--color-border-subtle]
      "
      style={{
        boxShadow: 'inset 0 -1px 0 rgba(0,0,0,0.3)'
      }}
    >
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="
          w-full flex items-center justify-between
          px-4 py-3
          hover:bg-white/[0.02] transition-colors
        "
      >
        <div className="flex items-center gap-3">
          <div
            className="
              w-8 h-8 rounded-lg
              bg-gradient-to-br from-amber-500/20 to-orange-600/20
              border border-amber-500/20
              flex items-center justify-center
            "
            style={{
              boxShadow: '0 0 20px rgba(251, 191, 36, 0.1)'
            }}
          >
            <Video className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-left">
            <h3 className="text-sm font-semibold text-[--color-text-primary]">
              Video Context
            </h3>
            <p className="text-xs text-[--color-text-muted]">
              Describe your video for better AI analysis
            </p>
          </div>
        </div>

        {isExpanded ? (
          <ChevronUp className="w-4 h-4 text-[--color-text-muted]" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[--color-text-muted]" />
        )}
      </button>

      {/* Expandable Content */}
      {isExpanded && (
        <div
          className="px-4 pb-4 animate-in slide-in-from-top-2 fade-in duration-200"
          style={{ animationFillMode: 'backwards' }}
        >
          {/* Warnings */}
          {!hasApiKey && (
            <div
              className="
                flex items-center gap-2 px-3 py-2 mb-3
                bg-amber-500/10 border border-amber-500/20 rounded-lg
                text-xs text-amber-300
              "
            >
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Configure your OpenRouter API key in settings to use AI</span>
            </div>
          )}

          {!hasVideo && hasApiKey && (
            <div
              className="
                flex items-center gap-2 px-3 py-2 mb-3
                bg-blue-500/10 border border-blue-500/20 rounded-lg
                text-xs text-blue-300
              "
            >
              <Video className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Load a video file to begin analysis</span>
            </div>
          )}

          {/* Textarea */}
          <div className="relative mb-3">
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="Describe what your video is about, its purpose, and what kind of edits you're looking for..."
              disabled={isProcessing}
              rows={3}
              className="
                w-full px-4 py-3 min-h-[80px]
                bg-[--color-surface] rounded-xl
                border border-[--color-border] focus:border-amber-500/50
                text-sm text-[--color-text-primary]
                placeholder:text-[--color-text-muted]
                outline-none resize-none
                transition-colors
                disabled:opacity-50 disabled:cursor-not-allowed
              "
              style={{
                boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.2)'
              }}
            />

            {/* Character count */}
            <div className="absolute bottom-2 right-3 text-[10px] text-[--color-text-muted]">
              {value.length} chars
            </div>
          </div>

          {/* Quick prompts toggle */}
          <button
            onClick={() => setShowSuggestions(!showSuggestions)}
            className="
              flex items-center gap-2 mb-3
              text-xs text-[--color-text-muted]
              hover:text-[--color-text-secondary] transition-colors
            "
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Need inspiration?</span>
            {showSuggestions ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </button>

          {/* Example prompts */}
          {showSuggestions && (
            <div
              className="grid grid-cols-2 gap-2 mb-4 animate-in slide-in-from-top-2 fade-in duration-200"
              style={{ animationFillMode: 'backwards' }}
            >
              {EXAMPLE_PROMPTS.map((item) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.label}
                    onClick={() => handlePromptSelect(item.prompt)}
                    className="
                      flex items-center gap-2 px-3 py-2
                      bg-[--color-surface] rounded-lg
                      border border-[--color-border-subtle]
                      text-xs text-left
                      hover:border-amber-500/30 hover:bg-amber-500/5
                      transition-all duration-150
                    "
                  >
                    <Icon className="w-3.5 h-3.5 text-[--color-text-muted]" />
                    <span className="text-[--color-text-secondary]">{item.label}</span>
                  </button>
                )
              })}
            </div>
          )}

          {/* Quick actions */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {QUICK_ACTIONS.map((action) => (
              <button
                key={action}
                onClick={() => {
                  const newValue = value
                    ? `${value}\n\nPlease: ${action}`
                    : `Please: ${action}`
                  onChange(newValue)
                }}
                className="
                  px-2.5 py-1 rounded-full
                  bg-[--color-surface]/50 border border-[--color-border-subtle]
                  text-[10px] text-[--color-text-muted]
                  hover:border-amber-500/30 hover:text-amber-400
                  transition-all duration-150
                "
              >
                + {action}
              </button>
            ))}
          </div>

          {/* Analyze button */}
          <button
            onClick={onAnalyze}
            disabled={!canAnalyze}
            className={`
              w-full flex items-center justify-center gap-2
              px-4 py-3 rounded-xl
              font-medium text-sm
              transition-all duration-200
              ${
                canAnalyze
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-900/30 hover:shadow-amber-900/50 hover:scale-[1.02] active:scale-[0.98]'
                  : 'bg-[--color-surface] text-[--color-text-muted] cursor-not-allowed'
              }
            `}
            style={
              canAnalyze
                ? {
                    boxShadow: '0 0 30px rgba(251, 191, 36, 0.2), inset 0 1px 0 rgba(255,255,255,0.2)'
                  }
                : undefined
            }
          >
            {isProcessing ? (
              <>
                <Zap
                  className="w-4 h-4 animate-pulse"
                  style={{ animationDuration: '0.5s' }}
                />
                <span>Analyzing...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Analyze Video</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Decorative scan lines */}
      <div
        className="absolute inset-0 pointer-events-none opacity-5"
        style={{
          background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,0.03) 2px, rgba(255,255,255,0.03) 4px)'
        }}
      />
    </div>
  )
}
