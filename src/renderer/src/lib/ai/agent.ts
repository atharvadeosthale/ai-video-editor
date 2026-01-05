/**
 * AI Agent for video analysis using Vercel AI SDK with OpenRouter.
 *
 * This module provides the core agent functionality for analyzing videos,
 * suggesting cuts, marking chapters, and highlighting important moments.
 */

import { createOpenRouter } from '@openrouter/ai-sdk-provider'
import { streamText, ModelMessage, stepCountIs } from 'ai'
import { allTools, ToolName } from './tools'
import { SYSTEM_PROMPT, ANALYSIS_PROMPT } from './prompts'
import type { AgentStatus, AIToolCall } from '@shared/types'

// Default model to use
const DEFAULT_MODEL = 'openai/gpt-5-mini'

// Maximum number of tool call rounds to prevent infinite loops
const MAX_TOOL_ROUNDS = 50

/**
 * Callbacks for agent events
 */
export interface AgentCallbacks {
  /** Called when the agent streams new text content */
  onMessage: (content: string) => void
  /** Called when the agent completes a tool call */
  onToolCall: (toolName: string, args: Record<string, unknown>, result: unknown) => void
  /** Called when the agent status changes */
  onStatusChange: (status: AgentStatus) => void
  /** Called when analysis completes */
  onComplete: () => void
  /** Called on error */
  onError: (error: Error) => void
}

/**
 * Result of an analysis run
 */
export interface AnalysisResult {
  success: boolean
  messages: ModelMessage[]
  error?: string
}

/**
 * Create an OpenRouter client instance
 */
function createClient(apiKey: string) {
  return createOpenRouter({
    apiKey
  })
}

/**
 * Run a complete video analysis with the AI agent.
 *
 * Uses AI SDK's built-in multi-step tool calling with stopWhen.
 *
 * @param apiKey - OpenRouter API key
 * @param videoContext - User's description of the video content
 * @param duration - Video duration in seconds
 * @param callbacks - Event callbacks for UI updates
 * @param model - Model to use (defaults to openai/gpt-5-mini)
 */
export async function runAnalysis(
  apiKey: string,
  videoContext: string,
  duration: number,
  callbacks: AgentCallbacks,
  model: string = DEFAULT_MODEL
): Promise<AnalysisResult> {
  const { onMessage, onToolCall, onStatusChange, onComplete, onError } = callbacks

  if (!apiKey) {
    const error = new Error('API key is required')
    onError(error)
    return { success: false, messages: [], error: error.message }
  }

  const openrouter = createClient(apiKey)

  try {
    // Build the initial user message with the analysis prompt
    const analysisPrompt = ANALYSIS_PROMPT(videoContext, duration)
    const initialMessages: ModelMessage[] = [{ role: 'user', content: analysisPrompt }]

    onStatusChange('thinking')

    // Use AI SDK's built-in multi-step handling
    const result = streamText({
      model: openrouter(model),
      system: SYSTEM_PROMPT,
      messages: initialMessages,
      tools: allTools,
      temperature: 0.3,
      stopWhen: stepCountIs(MAX_TOOL_ROUNDS)
    })

    // Track tool calls to match with results
    const pendingToolCalls = new Map<string, { toolName: string; input: unknown }>()

    // Stream ALL events for real-time feedback
    for await (const part of result.fullStream) {
      switch (part.type) {
        case 'text-delta':
          onMessage(part.text)
          onStatusChange('responding')
          break

        case 'tool-call':
          onStatusChange('using_tool')
          pendingToolCalls.set(part.toolCallId, {
            toolName: part.toolName,
            input: part.input
          })
          break

        case 'tool-result':
          {
            const toolCall = pendingToolCalls.get(part.toolCallId)
            if (toolCall) {
              onToolCall(
                toolCall.toolName,
                toolCall.input as Record<string, unknown>,
                part.output
              )
              pendingToolCalls.delete(part.toolCallId)
            }
          }
          onStatusChange('thinking')
          break

        case 'error':
          throw new Error(String(part.error))
      }
    }

    // Get the final response with all messages
    const response = await result.response
    const allMessages = [...initialMessages, ...response.messages]

    onStatusChange('idle')
    onComplete()

    return { success: true, messages: allMessages }
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error))
    onError(err)
    onStatusChange('idle')
    return { success: false, messages: [], error: err.message }
  }
}

/**
 * Send a follow-up message to continue the conversation.
 *
 * @param apiKey - OpenRouter API key
 * @param previousMessages - Previous conversation messages
 * @param userMessage - New user message
 * @param callbacks - Event callbacks for UI updates
 * @param model - Model to use
 */
export async function sendMessage(
  apiKey: string,
  previousMessages: ModelMessage[],
  userMessage: string,
  callbacks: AgentCallbacks,
  model: string = DEFAULT_MODEL
): Promise<AnalysisResult> {
  const { onMessage, onToolCall, onStatusChange, onComplete, onError } = callbacks

  if (!apiKey) {
    const error = new Error('API key is required')
    onError(error)
    return { success: false, messages: [], error: error.message }
  }

  const openrouter = createClient(apiKey)
  const messages: ModelMessage[] = [...previousMessages, { role: 'user', content: userMessage }]

  try {
    onStatusChange('thinking')

    // Use AI SDK's built-in multi-step handling
    const result = streamText({
      model: openrouter(model),
      system: SYSTEM_PROMPT,
      messages,
      tools: allTools,
      temperature: 0.3,
      stopWhen: stepCountIs(MAX_TOOL_ROUNDS)
    })

    // Track tool calls to match with results
    const pendingToolCalls = new Map<string, { toolName: string; input: unknown }>()

    // Stream ALL events for real-time feedback
    for await (const part of result.fullStream) {
      switch (part.type) {
        case 'text-delta':
          onMessage(part.text)
          onStatusChange('responding')
          break

        case 'tool-call':
          onStatusChange('using_tool')
          pendingToolCalls.set(part.toolCallId, {
            toolName: part.toolName,
            input: part.input
          })
          break

        case 'tool-result':
          {
            const toolCall = pendingToolCalls.get(part.toolCallId)
            if (toolCall) {
              onToolCall(
                toolCall.toolName,
                toolCall.input as Record<string, unknown>,
                part.output
              )
              pendingToolCalls.delete(part.toolCallId)
            }
          }
          onStatusChange('thinking')
          break

        case 'error':
          throw new Error(String(part.error))
      }
    }

    // Get the final response with all messages
    const response = await result.response
    const allMessages = [...messages, ...response.messages]

    onStatusChange('idle')
    onComplete()

    return { success: true, messages: allMessages }
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error))
    onError(err)
    onStatusChange('idle')
    return { success: false, messages: [], error: err.message }
  }
}

/**
 * Convert internal messages to AI message format for display
 */
export function convertToAIMessages(messages: ModelMessage[]): Array<{
  role: 'user' | 'assistant' | 'system'
  content: string
  toolCalls?: AIToolCall[]
}> {
  const result: Array<{
    role: 'user' | 'assistant' | 'system'
    content: string
    toolCalls?: AIToolCall[]
  }> = []

  for (const message of messages) {
    if (message.role === 'user') {
      result.push({
        role: 'user',
        content:
          typeof message.content === 'string' ? message.content : JSON.stringify(message.content)
      })
    } else if (message.role === 'assistant') {
      let content = ''
      const toolCalls: AIToolCall[] = []

      if (typeof message.content === 'string') {
        content = message.content
      } else if (Array.isArray(message.content)) {
        for (const part of message.content) {
          if (typeof part === 'object' && part !== null) {
            if ('type' in part && part.type === 'text' && 'text' in part) {
              content += part.text
            } else if ('type' in part && part.type === 'tool-call') {
              const toolPart = part as { toolCallId?: string; toolName?: string; args?: unknown }
              toolCalls.push({
                id: toolPart.toolCallId || '',
                name: toolPart.toolName || '',
                arguments: (toolPart.args as Record<string, unknown>) || {}
              })
            }
          }
        }
      }

      result.push({
        role: 'assistant',
        content,
        toolCalls: toolCalls.length > 0 ? toolCalls : undefined
      })
    }
  }

  return result
}

/**
 * Get the list of available tool names
 */
export function getToolNames(): ToolName[] {
  return Object.keys(allTools) as ToolName[]
}
