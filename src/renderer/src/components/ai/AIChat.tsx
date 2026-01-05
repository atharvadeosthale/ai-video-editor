/**
 * AIChat - Main AI Chat Interface for the Video Editor
 *
 * A cinematic control-room inspired chat interface for communicating
 * with the AI video editing assistant.
 *
 * Features:
 * - Scrollable message list with auto-scroll
 * - Context input for video description
 * - Agent status indicator
 * - User message input with send button
 * - Empty state with quick actions
 * - Streaming response display
 */

import { useState, useRef, useEffect, useCallback } from 'react'
import {
  Send,
  Trash2,
  Sparkles,
  MessageSquare,
  Command,
  X,
  Settings,
  Film
} from 'lucide-react'
import { useAIAgent } from '@renderer/hooks/useAIAgent'
import { useVideoStore } from '@renderer/stores/video.store'
import { ChatMessage, StreamingMessage } from './ChatMessage'
import { AgentStatus } from './AgentStatus'
import { ContextInput } from './ContextInput'

export function AIChat() {
  const {
    messages,
    agentStatus,
    isProcessing,
    streamingContent,
    error,
    videoContext,
    setVideoContext,
    startAnalysis,
    sendUserMessage,
    clearMessages,
    hasApiKey
  } = useAIAgent()

  const { filePath } = useVideoStore()
  const hasVideo = Boolean(filePath)

  const [userInput, setUserInput] = useState('')
  const [showClearConfirm, setShowClearConfirm] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streamingContent])

  // Handle send message
  const handleSend = useCallback(async () => {
    const trimmed = userInput.trim()
    if (!trimmed || isProcessing) return

    setUserInput('')
    await sendUserMessage(trimmed)
    inputRef.current?.focus()
  }, [userInput, isProcessing, sendUserMessage])

  // Handle key press
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSend()
      }
    },
    [handleSend]
  )

  // Handle clear messages
  const handleClear = useCallback(() => {
    clearMessages()
    setShowClearConfirm(false)
  }, [clearMessages])

  const hasMessages = messages.length > 0 || streamingContent

  return (
    <div className="h-full flex flex-col bg-[--color-background]">
      {/* Header */}
      <div
        className="
          flex items-center justify-between
          px-4 py-3
          bg-gradient-to-r from-[--color-surface-elevated]/80 to-[--color-surface]/50
          border-b border-[--color-border-subtle]
        "
        style={{
          boxShadow: 'inset 0 -1px 0 rgba(0,0,0,0.3)'
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="
              w-9 h-9 rounded-xl
              bg-gradient-to-br from-amber-500/20 to-orange-600/20
              border border-amber-500/20
              flex items-center justify-center
            "
            style={{
              boxShadow: '0 0 20px rgba(251, 191, 36, 0.15)'
            }}
          >
            <Sparkles className="w-4.5 h-4.5 text-amber-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[--color-text-primary] flex items-center gap-2">
              AI Editor
              {hasVideo && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-[10px] text-emerald-400 font-normal">
                  <Film className="w-2.5 h-2.5" />
                  Ready
                </span>
              )}
            </h2>
            <p className="text-xs text-[--color-text-muted]">
              {hasApiKey ? 'Intelligent video editing assistant' : 'API key required'}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1">
          {hasMessages && (
            <>
              {showClearConfirm ? (
                <div className="flex items-center gap-1 animate-in fade-in duration-150">
                  <button
                    onClick={handleClear}
                    className="
                      px-2 py-1 rounded-lg
                      bg-red-500/20 text-red-400
                      text-xs font-medium
                      hover:bg-red-500/30 transition-colors
                    "
                  >
                    Clear
                  </button>
                  <button
                    onClick={() => setShowClearConfirm(false)}
                    className="
                      p-1 rounded-lg
                      text-[--color-text-muted]
                      hover:text-[--color-text-primary] hover:bg-white/5
                      transition-colors
                    "
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowClearConfirm(true)}
                  className="
                    p-2 rounded-lg
                    text-[--color-text-muted]
                    hover:text-[--color-text-primary] hover:bg-white/5
                    transition-colors
                  "
                  title="Clear chat"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div
          className="
            flex items-center gap-2 px-4 py-2
            bg-red-500/10 border-b border-red-500/20
            text-xs text-red-300
            animate-in slide-in-from-top-2 fade-in duration-200
          "
        >
          <X className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="flex-1">{error}</span>
        </div>
      )}

      {/* Context Input */}
      <ContextInput
        value={videoContext}
        onChange={setVideoContext}
        onAnalyze={startAnalysis}
        isProcessing={isProcessing}
        hasApiKey={hasApiKey}
        hasVideo={hasVideo}
      />

      {/* Agent Status */}
      {isProcessing && (
        <div className="px-4 py-3 border-b border-[--color-border-subtle]">
          <AgentStatus status={agentStatus} />
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto">
        {hasMessages ? (
          <div className="flex flex-col gap-4 p-4">
            {messages.map((message, index) => (
              <ChatMessage
                key={message.id}
                message={message}
                isStreaming={false}
              />
            ))}

            {/* Streaming message */}
            {streamingContent && <StreamingMessage content={streamingContent} />}

            {/* Scroll anchor */}
            <div ref={messagesEndRef} />
          </div>
        ) : (
          <EmptyState hasApiKey={hasApiKey} hasVideo={hasVideo} />
        )}
      </div>

      {/* Input Area */}
      <div
        className="
          p-3 border-t border-[--color-border-subtle]
          bg-gradient-to-t from-[--color-surface]/80 to-transparent
        "
      >
        <div
          className={`
            flex items-center gap-2 px-4 py-3
            bg-[--color-surface-elevated] rounded-2xl
            border transition-colors duration-150
            ${
              isProcessing
                ? 'border-amber-500/30 bg-amber-500/5'
                : 'border-[--color-border] focus-within:border-amber-500/50'
            }
          `}
          style={{
            boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.1), 0 4px 12px rgba(0,0,0,0.2)'
          }}
        >
          <input
            ref={inputRef}
            type="text"
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isProcessing
                ? 'AI is processing...'
                : messages.length > 0
                  ? 'Ask a follow-up question...'
                  : 'Describe your edit or ask a question...'
            }
            disabled={isProcessing || !hasApiKey}
            className="
              flex-1 bg-transparent
              text-sm text-[--color-text-primary]
              placeholder:text-[--color-text-muted]
              outline-none
              disabled:opacity-50 disabled:cursor-not-allowed
            "
          />

          {/* Keyboard hint */}
          <div className="hidden sm:flex items-center gap-1 text-[10px] text-[--color-text-muted] px-2">
            <kbd
              className="
                px-1.5 py-0.5 rounded
                bg-[--color-surface] border border-[--color-border-subtle]
                font-mono
              "
            >
              <Command className="w-2.5 h-2.5 inline" />
            </kbd>
            <span>+</span>
            <kbd
              className="
                px-1.5 py-0.5 rounded
                bg-[--color-surface] border border-[--color-border-subtle]
                font-mono
              "
            >
              Enter
            </kbd>
          </div>

          {/* Send button */}
          <button
            onClick={handleSend}
            disabled={!userInput.trim() || isProcessing || !hasApiKey}
            className={`
              p-2 rounded-xl transition-all duration-150
              ${
                userInput.trim() && !isProcessing && hasApiKey
                  ? 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-900/30 hover:shadow-amber-900/50 hover:scale-105 active:scale-95'
                  : 'bg-[--color-surface] text-[--color-text-muted] cursor-not-allowed'
              }
            `}
            style={
              userInput.trim() && !isProcessing && hasApiKey
                ? { boxShadow: '0 0 20px rgba(251, 191, 36, 0.2)' }
                : undefined
            }
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Decorative elements */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.02]"
        style={{
          background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,0.03) 2px, rgba(255,255,255,0.03) 4px)'
        }}
      />
    </div>
  )
}

/**
 * Empty state when no messages
 */
function EmptyState({ hasApiKey, hasVideo }: { hasApiKey: boolean; hasVideo: boolean }) {
  const quickActions = [
    { label: 'Remove silences', desc: 'Cut dead air and pauses' },
    { label: 'Remove filler words', desc: 'Clean up ums and uhs' },
    { label: 'Find highlights', desc: 'Mark engaging moments' },
    { label: 'Add chapters', desc: 'Structure your content' }
  ]

  return (
    <div className="h-full flex flex-col items-center justify-center p-6">
      {/* Icon */}
      <div
        className="
          w-20 h-20 mb-6 rounded-3xl
          bg-gradient-to-br from-amber-500/10 to-orange-600/10
          border border-amber-500/10
          flex items-center justify-center
        "
        style={{
          boxShadow: '0 0 40px rgba(251, 191, 36, 0.1)'
        }}
      >
        <MessageSquare
          className="w-10 h-10 text-amber-500/40"
          strokeWidth={1.5}
        />
      </div>

      {/* Title */}
      <h3 className="text-lg font-semibold text-[--color-text-primary] mb-2 text-center">
        AI Video Editor
      </h3>

      {/* Description */}
      <p className="text-sm text-[--color-text-muted] text-center max-w-[280px] mb-8 leading-relaxed">
        {!hasApiKey
          ? 'Configure your OpenRouter API key in settings to start using AI editing.'
          : !hasVideo
            ? 'Load a video file to start using the AI editor.'
            : 'Describe your video above and click "Analyze" to get intelligent editing suggestions.'}
      </p>

      {/* Quick actions (only show when ready) */}
      {hasApiKey && hasVideo && (
        <div className="w-full max-w-[300px]">
          <p className="text-xs text-[--color-text-muted] mb-3 uppercase tracking-wider text-center">
            Common Tasks
          </p>
          <div className="grid grid-cols-2 gap-2">
            {quickActions.map((action) => (
              <div
                key={action.label}
                className="
                  px-3 py-3 rounded-xl
                  bg-[--color-surface-elevated]/50
                  border border-[--color-border-subtle]
                  text-left
                "
              >
                <div className="text-xs font-medium text-[--color-text-secondary] mb-0.5">
                  {action.label}
                </div>
                <div className="text-[10px] text-[--color-text-muted]">
                  {action.desc}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Settings hint if no API key */}
      {!hasApiKey && (
        <div
          className="
            flex items-center gap-2 mt-4
            px-4 py-2 rounded-full
            bg-amber-500/10 border border-amber-500/20
            text-xs text-amber-300
          "
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Open settings to configure API key</span>
        </div>
      )}
    </div>
  )
}
