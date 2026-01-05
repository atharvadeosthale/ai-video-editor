/**
 * AgentStatus - Animated status indicator for AI agent state
 *
 * Shows the current state of the AI agent with cinematic animations:
 * - Idle: Subtle breathing glow
 * - Thinking: Pulsing neural network animation
 * - Using tool: Spinning gear with tool name
 * - Responding: Streaming wave animation
 */

import { useState, useEffect } from 'react'
import { Brain, Wrench, Radio, Sparkles } from 'lucide-react'
import type { AgentStatus as AgentStatusType } from '@shared/types'

interface AgentStatusProps {
  status: AgentStatusType
  currentTool?: string
}

export function AgentStatus({ status, currentTool }: AgentStatusProps) {
  const [dots, setDots] = useState('')

  // Animate dots for thinking/responding states
  useEffect(() => {
    if (status === 'idle') {
      setDots('')
      return
    }

    const interval = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? '' : prev + '.'))
    }, 400)

    return () => clearInterval(interval)
  }, [status])

  if (status === 'idle') {
    return null
  }

  const statusConfig = {
    thinking: {
      icon: Brain,
      label: 'Analyzing',
      color: 'text-amber-400',
      bgColor: 'bg-amber-500/10',
      borderColor: 'border-amber-500/30',
      pulseColor: 'bg-amber-500'
    },
    using_tool: {
      icon: Wrench,
      label: currentTool ? `Using ${currentTool}` : 'Using tool',
      color: 'text-cyan-400',
      bgColor: 'bg-cyan-500/10',
      borderColor: 'border-cyan-500/30',
      pulseColor: 'bg-cyan-500'
    },
    responding: {
      icon: Radio,
      label: 'Generating',
      color: 'text-emerald-400',
      bgColor: 'bg-emerald-500/10',
      borderColor: 'border-emerald-500/30',
      pulseColor: 'bg-emerald-500'
    }
  }

  const config = statusConfig[status]
  const Icon = config.icon

  return (
    <div
      className={`
        inline-flex items-center gap-2.5 px-3 py-2
        ${config.bgColor} ${config.borderColor}
        border rounded-lg backdrop-blur-sm
        animate-in fade-in slide-in-from-bottom-2 duration-300
      `}
      style={{
        boxShadow: `0 0 20px ${status === 'thinking' ? 'rgba(251, 191, 36, 0.1)' : status === 'using_tool' ? 'rgba(34, 211, 238, 0.1)' : 'rgba(52, 211, 153, 0.1)'}`
      }}
    >
      {/* Animated Icon Container */}
      <div className="relative">
        {/* Pulse ring */}
        <div
          className={`
            absolute inset-0 rounded-full ${config.pulseColor}
            animate-ping opacity-30
          `}
          style={{ animationDuration: '1.5s' }}
        />

        {/* Icon */}
        <div
          className={`
            relative w-5 h-5 flex items-center justify-center
            ${status === 'using_tool' ? 'animate-spin' : 'animate-pulse'}
          `}
          style={{
            animationDuration: status === 'using_tool' ? '2s' : '1.5s',
            animationTimingFunction: 'ease-in-out'
          }}
        >
          <Icon className={`w-4 h-4 ${config.color}`} />
        </div>
      </div>

      {/* Status Text */}
      <div className="flex items-center">
        <span
          className={`
            text-sm font-medium tracking-wide ${config.color}
            font-mono uppercase
          `}
          style={{ letterSpacing: '0.05em' }}
        >
          {config.label}
        </span>
        <span
          className={`w-6 text-sm font-mono ${config.color}`}
          style={{ letterSpacing: '0.1em' }}
        >
          {dots}
        </span>
      </div>

      {/* Streaming wave effect for responding */}
      {status === 'responding' && (
        <div className="flex gap-0.5 ml-1">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="w-0.5 bg-emerald-400 rounded-full"
              style={{
                height: '12px',
                animation: 'wave 0.8s ease-in-out infinite',
                animationDelay: `${i * 0.1}s`
              }}
            />
          ))}
        </div>
      )}

      {/* Scan line effect */}
      <div
        className="absolute inset-0 pointer-events-none overflow-hidden rounded-lg opacity-20"
        style={{
          background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,0.03) 2px, rgba(255,255,255,0.03) 4px)'
        }}
      />

      <style>{`
        @keyframes wave {
          0%, 100% { transform: scaleY(0.5); opacity: 0.5; }
          50% { transform: scaleY(1); opacity: 1; }
        }
      `}</style>
    </div>
  )
}

/**
 * Compact inline status for use in message stream
 */
export function InlineAgentStatus({ status }: { status: AgentStatusType }) {
  if (status === 'idle') return null

  const labels = {
    thinking: 'Thinking',
    using_tool: 'Processing',
    responding: 'Writing'
  }

  return (
    <div className="flex items-center gap-2 text-xs text-[--color-text-muted]">
      <Sparkles className="w-3 h-3 animate-pulse text-amber-400" />
      <span className="font-mono uppercase tracking-wider">
        {labels[status]}
      </span>
    </div>
  )
}
