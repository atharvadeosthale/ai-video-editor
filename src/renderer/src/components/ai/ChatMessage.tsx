/**
 * ChatMessage - Individual chat message component
 *
 * Renders user and assistant messages with distinct visual treatments:
 * - User: Right-aligned, warm amber accent, compact
 * - Assistant: Left-aligned, surface color, full width with markdown
 * - System: Centered, subtle, informational
 *
 * Features:
 * - Collapsible tool call sections
 * - Markdown rendering for assistant responses
 * - Timestamp display
 * - Smooth entrance animations
 */

import { useState, useMemo } from 'react'
import {
  User,
  Bot,
  ChevronDown,
  ChevronRight,
  Terminal,
  CheckCircle2,
  Clock,
  Wrench
} from 'lucide-react'
import type { AIMessage, AIToolCall } from '@shared/types'

interface ChatMessageProps {
  message: AIMessage
  isStreaming?: boolean
}

export function ChatMessage({ message, isStreaming = false }: ChatMessageProps) {
  const { role, content, toolCalls, timestamp } = message

  // Format timestamp
  const formattedTime = useMemo(() => {
    const date = new Date(timestamp)
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    })
  }, [timestamp])

  if (role === 'system') {
    return <SystemMessage content={content} time={formattedTime} />
  }

  if (role === 'user') {
    return <UserMessage content={content} time={formattedTime} />
  }

  return (
    <AssistantMessage
      content={content}
      toolCalls={toolCalls}
      time={formattedTime}
      isStreaming={isStreaming}
    />
  )
}

/**
 * User message - right aligned with amber accent
 */
function UserMessage({ content, time }: { content: string; time: string }) {
  return (
    <div
      className="flex justify-end animate-in slide-in-from-right-4 fade-in duration-300"
      style={{ animationFillMode: 'backwards' }}
    >
      <div className="max-w-[85%] flex flex-col items-end gap-1">
        {/* Message bubble */}
        <div
          className="
            relative px-4 py-2.5 rounded-2xl rounded-br-md
            bg-gradient-to-br from-amber-500/90 to-orange-600/90
            text-white text-sm leading-relaxed
            shadow-lg shadow-amber-900/20
          "
          style={{
            backdropFilter: 'blur(8px)'
          }}
        >
          {/* Subtle inner glow */}
          <div
            className="absolute inset-0 rounded-2xl rounded-br-md opacity-30"
            style={{
              background: 'linear-gradient(135deg, rgba(255,255,255,0.2) 0%, transparent 50%)'
            }}
          />
          <span className="relative">{content}</span>
        </div>

        {/* Timestamp */}
        <div className="flex items-center gap-1.5 px-1 text-[10px] text-[--color-text-muted]">
          <Clock className="w-2.5 h-2.5" />
          <span>{time}</span>
        </div>
      </div>
    </div>
  )
}

/**
 * Assistant message - left aligned with surface background
 */
function AssistantMessage({
  content,
  toolCalls,
  time,
  isStreaming
}: {
  content: string
  toolCalls?: AIToolCall[]
  time: string
  isStreaming: boolean
}) {
  return (
    <div
      className="flex gap-3 animate-in slide-in-from-left-4 fade-in duration-300"
      style={{ animationFillMode: 'backwards' }}
    >
      {/* Avatar */}
      <div
        className="
          flex-shrink-0 w-8 h-8 rounded-lg
          bg-gradient-to-br from-[--color-surface-elevated] to-[--color-surface]
          border border-[--color-border]
          flex items-center justify-center
          shadow-lg
        "
        style={{
          boxShadow: '0 4px 12px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.05)'
        }}
      >
        <Bot className="w-4 h-4 text-amber-400" />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 flex flex-col gap-2">
        {/* Tool calls (if any) */}
        {toolCalls && toolCalls.length > 0 && (
          <div className="flex flex-col gap-1.5">
            {toolCalls.map((tool) => (
              <ToolCallCard key={tool.id} toolCall={tool} />
            ))}
          </div>
        )}

        {/* Message content */}
        {content && (
          <div
            className="
              relative px-4 py-3 rounded-2xl rounded-tl-md
              bg-[--color-surface-elevated]
              border border-[--color-border-subtle]
              text-[--color-text-primary] text-sm leading-relaxed
            "
            style={{
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.02), 0 4px 12px rgba(0,0,0,0.2)'
            }}
          >
            {/* Render markdown content */}
            <MarkdownContent content={content} />

            {/* Streaming cursor */}
            {isStreaming && (
              <span
                className="inline-block w-2 h-4 ml-0.5 bg-amber-400 rounded-sm"
                style={{
                  animation: 'blink 0.8s ease-in-out infinite'
                }}
              />
            )}

            {/* Subtle scan line effect */}
            <div
              className="absolute inset-0 pointer-events-none rounded-2xl rounded-tl-md opacity-10 overflow-hidden"
              style={{
                background: 'repeating-linear-gradient(0deg, transparent, transparent 3px, rgba(255,255,255,0.02) 3px, rgba(255,255,255,0.02) 6px)'
              }}
            />
          </div>
        )}

        {/* Timestamp */}
        <div className="flex items-center gap-1.5 px-1 text-[10px] text-[--color-text-muted]">
          <Clock className="w-2.5 h-2.5" />
          <span>{time}</span>
          {!isStreaming && content && (
            <>
              <span className="text-[--color-border]">|</span>
              <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500" />
              <span className="text-emerald-500/70">Delivered</span>
            </>
          )}
        </div>
      </div>

      <style>{`
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
      `}</style>
    </div>
  )
}

/**
 * System message - centered informational
 */
function SystemMessage({ content, time }: { content: string; time: string }) {
  return (
    <div
      className="flex justify-center animate-in fade-in zoom-in-95 duration-300"
      style={{ animationFillMode: 'backwards' }}
    >
      <div
        className="
          flex items-center gap-2 px-3 py-1.5
          bg-[--color-surface]/50 rounded-full
          border border-[--color-border-subtle]
          text-xs text-[--color-text-muted]
        "
      >
        <Terminal className="w-3 h-3" />
        <span>{content}</span>
        <span className="text-[--color-border]">|</span>
        <span>{time}</span>
      </div>
    </div>
  )
}

/**
 * Tool call card - collapsible section showing tool usage
 */
function ToolCallCard({ toolCall }: { toolCall: AIToolCall }) {
  const [isExpanded, setIsExpanded] = useState(false)

  const toolDisplayNames: Record<string, string> = {
    addCut: 'Add Cut',
    removeCut: 'Remove Cut',
    updateCut: 'Update Cut',
    addChapter: 'Add Chapter',
    addHighlight: 'Add Highlight',
    getTranscriptSegment: 'Read Transcript',
    analyzeSegment: 'Analyze Segment'
  }

  const displayName = toolDisplayNames[toolCall.name] || toolCall.name

  return (
    <div
      className="
        relative overflow-hidden rounded-xl
        bg-cyan-950/30 border border-cyan-500/20
      "
      style={{
        boxShadow: '0 0 20px rgba(34, 211, 238, 0.05)'
      }}
    >
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="
          w-full flex items-center gap-2 px-3 py-2
          text-left text-sm
          hover:bg-cyan-500/5 transition-colors
        "
      >
        <div
          className="
            w-5 h-5 rounded-md
            bg-cyan-500/20 border border-cyan-500/30
            flex items-center justify-center
          "
        >
          <Wrench className="w-3 h-3 text-cyan-400" />
        </div>

        <span className="flex-1 font-medium text-cyan-300">
          {displayName}
        </span>

        {toolCall.result !== undefined && (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
        )}

        {isExpanded ? (
          <ChevronDown className="w-4 h-4 text-cyan-500" />
        ) : (
          <ChevronRight className="w-4 h-4 text-cyan-500" />
        )}
      </button>

      {/* Expanded content */}
      {isExpanded && (
        <div
          className="
            px-3 pb-3 pt-1 border-t border-cyan-500/10
            animate-in slide-in-from-top-2 fade-in duration-200
          "
        >
          {/* Arguments */}
          <div className="mb-2">
            <div className="text-[10px] uppercase tracking-wider text-cyan-500/70 mb-1">
              Arguments
            </div>
            <pre
              className="
                text-xs font-mono text-cyan-200/80
                bg-cyan-950/50 rounded-lg p-2
                overflow-x-auto
              "
            >
              {JSON.stringify(toolCall.arguments, null, 2)}
            </pre>
          </div>

          {/* Result */}
          {toolCall.result !== undefined && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-emerald-500/70 mb-1">
                Result
              </div>
              <pre
                className="
                  text-xs font-mono text-emerald-200/80
                  bg-emerald-950/30 rounded-lg p-2
                  overflow-x-auto
                "
              >
                {typeof toolCall.result === 'string'
                  ? toolCall.result
                  : JSON.stringify(toolCall.result, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Scan line decoration */}
      <div
        className="absolute inset-0 pointer-events-none opacity-10"
        style={{
          background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(34, 211, 238, 0.05) 2px, rgba(34, 211, 238, 0.05) 4px)'
        }}
      />
    </div>
  )
}

/**
 * Simple markdown renderer for assistant messages
 */
function MarkdownContent({ content }: { content: string }) {
  // Simple markdown parsing for common patterns
  const rendered = useMemo(() => {
    let html = content
      // Escape HTML
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      // Bold
      .replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-[--color-text-primary]">$1</strong>')
      // Italic
      .replace(/\*(.+?)\*/g, '<em class="italic">$1</em>')
      // Code inline
      .replace(/`(.+?)`/g, '<code class="px-1.5 py-0.5 rounded bg-[--color-surface] font-mono text-xs text-amber-300 border border-[--color-border-subtle]">$1</code>')
      // Line breaks
      .replace(/\n/g, '<br/>')
      // Bullet points
      .replace(/^- (.+)/gm, '<span class="flex gap-2"><span class="text-amber-500">-</span><span>$1</span></span>')

    return html
  }, [content])

  return (
    <div
      className="prose prose-sm prose-invert max-w-none"
      dangerouslySetInnerHTML={{ __html: rendered }}
    />
  )
}

/**
 * Streaming message placeholder
 */
export function StreamingMessage({ content }: { content: string }) {
  return (
    <div className="flex gap-3">
      {/* Avatar */}
      <div
        className="
          flex-shrink-0 w-8 h-8 rounded-lg
          bg-gradient-to-br from-[--color-surface-elevated] to-[--color-surface]
          border border-[--color-border]
          flex items-center justify-center
          shadow-lg
        "
        style={{
          boxShadow: '0 4px 12px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.05)'
        }}
      >
        <Bot className="w-4 h-4 text-amber-400 animate-pulse" />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div
          className="
            relative px-4 py-3 rounded-2xl rounded-tl-md
            bg-[--color-surface-elevated]
            border border-[--color-border-subtle]
            text-[--color-text-primary] text-sm leading-relaxed
          "
          style={{
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.02), 0 4px 12px rgba(0,0,0,0.2)'
          }}
        >
          {content ? (
            <>
              <MarkdownContent content={content} />
              <span
                className="inline-block w-2 h-4 ml-0.5 bg-amber-400 rounded-sm"
                style={{
                  animation: 'blink 0.8s ease-in-out infinite'
                }}
              />
            </>
          ) : (
            <div className="flex items-center gap-2 text-[--color-text-muted]">
              <div className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="w-2 h-2 rounded-full bg-amber-400"
                    style={{
                      animation: 'bounce 1s ease-in-out infinite',
                      animationDelay: `${i * 0.15}s`
                    }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
        @keyframes bounce {
          0%, 100% { transform: translateY(0); opacity: 0.5; }
          50% { transform: translateY(-4px); opacity: 1; }
        }
      `}</style>
    </div>
  )
}
