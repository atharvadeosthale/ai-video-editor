/**
 * React hook for using the AI video analysis agent.
 *
 * Provides a clean interface for components to interact with the AI agent,
 * managing state and providing methods for analysis and conversation.
 */

import { useState, useCallback, useRef } from 'react'
import { ModelMessage } from 'ai'
import { useAIStore } from '@renderer/stores/ai.store'
import { useVideoStore } from '@renderer/stores/video.store'
import { useSettingsStore } from '@renderer/stores/settings.store'
import { runAnalysis, sendMessage, AgentCallbacks } from '@renderer/lib/ai/agent'
import type { AgentStatus, AIMessage } from '@shared/types'

/**
 * Hook return type
 */
interface UseAIAgentReturn {
  /** Current agent status */
  agentStatus: AgentStatus
  /** Whether the agent is currently processing */
  isProcessing: boolean
  /** Chat messages for display */
  messages: AIMessage[]
  /** Current streaming message content (while streaming) */
  streamingContent: string
  /** Error message if any */
  error: string | null
  /** Video context description */
  videoContext: string
  /** Set the video context description */
  setVideoContext: (context: string) => void
  /** Start full video analysis */
  startAnalysis: () => Promise<void>
  /** Send a follow-up message */
  sendUserMessage: (message: string) => Promise<void>
  /** Clear all messages */
  clearMessages: () => void
  /** Cancel current operation (if possible) */
  cancel: () => void
  /** Whether API key is configured */
  hasApiKey: boolean
}

/**
 * Hook for interacting with the AI video analysis agent.
 *
 * @example
 * ```tsx
 * function AnalysisPanel() {
 *   const {
 *     messages,
 *     agentStatus,
 *     isProcessing,
 *     startAnalysis,
 *     sendUserMessage,
 *     videoContext,
 *     setVideoContext,
 *     hasApiKey
 *   } = useAIAgent()
 *
 *   if (!hasApiKey) {
 *     return <div>Please configure your OpenRouter API key in settings</div>
 *   }
 *
 *   return (
 *     <div>
 *       <textarea
 *         value={videoContext}
 *         onChange={(e) => setVideoContext(e.target.value)}
 *         placeholder="Describe your video..."
 *       />
 *       <button onClick={startAnalysis} disabled={isProcessing}>
 *         {isProcessing ? `${agentStatus}...` : 'Analyze Video'}
 *       </button>
 *       {messages.map(msg => (
 *         <div key={msg.id}>{msg.content}</div>
 *       ))}
 *     </div>
 *   )
 * }
 * ```
 */
export function useAIAgent(): UseAIAgentReturn {
  // Get stores
  const aiStore = useAIStore()
  const videoStore = useVideoStore()
  const settingsStore = useSettingsStore()

  // Local state for streaming
  const [streamingContent, setStreamingContent] = useState('')
  const [error, setError] = useState<string | null>(null)

  // Track conversation history for follow-up messages
  const conversationRef = useRef<ModelMessage[]>([])

  // Abort controller for cancellation
  const abortControllerRef = useRef<AbortController | null>(null)

  /**
   * Create callbacks for the agent
   */
  const createCallbacks = useCallback((): AgentCallbacks => {
    let currentContent = ''

    return {
      onMessage: (content: string) => {
        currentContent += content
        setStreamingContent(currentContent)
      },

      onToolCall: (toolName: string, args: Record<string, unknown>, result: unknown) => {
        // Log tool calls for debugging
        console.log(`[AI Agent] Tool call: ${toolName}`, { args, result })
      },

      onStatusChange: (status: AgentStatus) => {
        aiStore.updateAgentStatus(status)
      },

      onComplete: () => {
        // Finalize the streaming content as a message
        if (currentContent.trim()) {
          aiStore.addMessage({
            role: 'assistant',
            content: currentContent
          })
        }
        setStreamingContent('')
        currentContent = ''
      },

      onError: (err: Error) => {
        setError(err.message)
        setStreamingContent('')
        currentContent = ''
        console.error('[AI Agent] Error:', err)
      }
    }
  }, [aiStore])

  /**
   * Start a full video analysis
   */
  const startAnalysis = useCallback(async () => {
    const apiKey = settingsStore.openRouterApiKey
    const duration = videoStore.duration || videoStore.metadata?.duration || 0
    const context = aiStore.videoContext

    if (!apiKey) {
      setError('Please configure your OpenRouter API key in settings')
      return
    }

    if (!videoStore.filePath) {
      setError('Please load a video file first')
      return
    }

    if (!context.trim()) {
      setError('Please provide a description of your video')
      return
    }

    // Reset state
    setError(null)
    setStreamingContent('')
    aiStore.clearMessages()
    conversationRef.current = []

    // Add user message showing the analysis request
    aiStore.addMessage({
      role: 'user',
      content: `Analyze my video: ${context}`
    })

    // Create abort controller
    abortControllerRef.current = new AbortController()

    // Run analysis
    const callbacks = createCallbacks()
    const result = await runAnalysis(apiKey, context, duration, callbacks)

    // Store conversation for follow-ups
    if (result.success) {
      conversationRef.current = result.messages
    }

    abortControllerRef.current = null
  }, [settingsStore.openRouterApiKey, videoStore, aiStore, createCallbacks])

  /**
   * Send a follow-up message
   */
  const sendUserMessage = useCallback(
    async (message: string) => {
      const apiKey = settingsStore.openRouterApiKey

      if (!apiKey) {
        setError('Please configure your OpenRouter API key in settings')
        return
      }

      if (!message.trim()) {
        return
      }

      // Reset error state
      setError(null)
      setStreamingContent('')

      // Add user message
      aiStore.addMessage({
        role: 'user',
        content: message
      })

      // Create abort controller
      abortControllerRef.current = new AbortController()

      // Send message with conversation history
      const callbacks = createCallbacks()
      const result = await sendMessage(apiKey, conversationRef.current, message, callbacks)

      // Update conversation history
      if (result.success) {
        conversationRef.current = result.messages
      }

      abortControllerRef.current = null
    },
    [settingsStore.openRouterApiKey, aiStore, createCallbacks]
  )

  /**
   * Clear all messages and reset state
   */
  const clearMessages = useCallback(() => {
    aiStore.clearMessages()
    conversationRef.current = []
    setStreamingContent('')
    setError(null)
  }, [aiStore])

  /**
   * Cancel current operation
   */
  const cancel = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
    aiStore.updateAgentStatus('idle')
    setStreamingContent('')
  }, [aiStore])

  return {
    agentStatus: aiStore.agentStatus,
    isProcessing: aiStore.agentStatus !== 'idle',
    messages: aiStore.messages,
    streamingContent,
    error,
    videoContext: aiStore.videoContext,
    setVideoContext: aiStore.setVideoContext,
    startAnalysis,
    sendUserMessage,
    clearMessages,
    cancel,
    hasApiKey: Boolean(settingsStore.openRouterApiKey)
  }
}
