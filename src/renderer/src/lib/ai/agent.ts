/**
 * AI Agent for video analysis using Vercel AI SDK with OpenRouter.
 *
 * This module provides the core agent functionality for analyzing videos,
 * suggesting cuts, marking chapters, and highlighting important moments.
 */

import { createOpenRouter } from '@openrouter/ai-sdk-provider'
import { streamText, ModelMessage } from 'ai'
import { allTools, ToolName } from './tools'
import { SYSTEM_PROMPT, ANALYSIS_PROMPT } from './prompts'
import type { AgentStatus, AIToolCall } from '@shared/types'

// Default model to use
const DEFAULT_MODEL = 'google/gemini-3-flash-preview'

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
 * This function handles the full agentic loop:
 * 1. Sends initial prompt to the model
 * 2. Processes tool calls as they occur
 * 3. Feeds tool results back to the model
 * 4. Continues until the model stops calling tools
 *
 * @param apiKey - OpenRouter API key
 * @param videoContext - User's description of the video content
 * @param duration - Video duration in seconds
 * @param callbacks - Event callbacks for UI updates
 * @param model - Model to use (defaults to google/gemini-3-flash-preview)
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
  const messages: ModelMessage[] = []

  try {
    // Build the initial user message with the analysis prompt
    const analysisPrompt = ANALYSIS_PROMPT(videoContext, duration)
    messages.push({ role: 'user', content: analysisPrompt })

    onStatusChange('thinking')

    let toolRound = 0
    let continueLoop = true

    while (continueLoop && toolRound < MAX_TOOL_ROUNDS) {
      toolRound++

      // Stream the response
      const result = streamText({
        model: openrouter(model),
        system: SYSTEM_PROMPT,
        messages,
        tools: allTools,
        temperature: 0.3 // Lower temperature for more consistent analysis
      })

      let assistantContent = ''
      const toolCalls: Array<{ toolCallId: string; toolName: string; args: unknown }> = []
      const toolResults: Array<{ toolCallId: string; toolName: string; result: unknown }> = []

      // Process the stream
      for await (const part of result.fullStream) {
        switch (part.type) {
          case 'text-delta':
            assistantContent += part.text
            onMessage(part.text)
            onStatusChange('responding')
            break

          case 'tool-call':
            onStatusChange('using_tool')
            toolCalls.push({
              toolCallId: part.toolCallId,
              toolName: part.toolName,
              args: 'input' in part ? part.input : {}
            })
            break

          case 'tool-result':
            // eslint-disable-next-line no-case-declarations
            const toolResult = 'output' in part ? part.output : part
            toolResults.push({
              toolCallId: part.toolCallId,
              toolName: part.toolName,
              result: toolResult
            })

            // Notify about the tool call completion
            // eslint-disable-next-line no-case-declarations
            const matchingCall = toolCalls.find((tc) => tc.toolCallId === part.toolCallId)
            if (matchingCall) {
              onToolCall(part.toolName, matchingCall.args as Record<string, unknown>, toolResult)
            }
            break

          case 'error':
            throw new Error(String(part.error))
        }
      }

      // Build the assistant message
      if (assistantContent || toolCalls.length > 0) {
        // Construct content array based on AI SDK v6 format
        const contentParts: unknown[] = []

        if (assistantContent) {
          contentParts.push({ type: 'text', text: assistantContent })
        }

        for (const tc of toolCalls) {
          contentParts.push({
            type: 'tool-call',
            toolCallId: tc.toolCallId,
            toolName: tc.toolName,
            args: tc.args
          })
        }

        messages.push({
          role: 'assistant',
          content: contentParts
        } as ModelMessage)
      }

      // If there were tool calls, add the results as a tool message
      if (toolResults.length > 0) {
        messages.push({
          role: 'tool',
          content: toolResults.map((tr) => ({
            type: 'tool-result' as const,
            toolCallId: tr.toolCallId,
            toolName: tr.toolName,
            output: {
              type: 'json' as const,
              value: tr.result
            }
          }))
        } as ModelMessage)
        onStatusChange('thinking')
      } else {
        // No more tool calls, we're done
        continueLoop = false
      }
    }

    if (toolRound >= MAX_TOOL_ROUNDS) {
      console.warn('Analysis reached maximum tool call rounds')
    }

    onStatusChange('idle')
    onComplete()

    return { success: true, messages }
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error))
    onError(err)
    onStatusChange('idle')
    return { success: false, messages, error: err.message }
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

    let toolRound = 0
    let continueLoop = true

    while (continueLoop && toolRound < MAX_TOOL_ROUNDS) {
      toolRound++

      const result = streamText({
        model: openrouter(model),
        system: SYSTEM_PROMPT,
        messages,
        tools: allTools,
        temperature: 0.3
      })

      let assistantContent = ''
      const toolCalls: Array<{ toolCallId: string; toolName: string; args: unknown }> = []
      const toolResults: Array<{ toolCallId: string; toolName: string; result: unknown }> = []

      for await (const part of result.fullStream) {
        switch (part.type) {
          case 'text-delta':
            assistantContent += part.text
            onMessage(part.text)
            onStatusChange('responding')
            break

          case 'tool-call':
            onStatusChange('using_tool')
            toolCalls.push({
              toolCallId: part.toolCallId,
              toolName: part.toolName,
              args: 'input' in part ? part.input : {}
            })
            break

          case 'tool-result':
            // eslint-disable-next-line no-case-declarations
            const toolResult = 'output' in part ? part.output : part
            toolResults.push({
              toolCallId: part.toolCallId,
              toolName: part.toolName,
              result: toolResult
            })

            // eslint-disable-next-line no-case-declarations
            const matchingCall = toolCalls.find((tc) => tc.toolCallId === part.toolCallId)
            if (matchingCall) {
              onToolCall(part.toolName, matchingCall.args as Record<string, unknown>, toolResult)
            }
            break

          case 'error':
            throw new Error(String(part.error))
        }
      }

      if (assistantContent || toolCalls.length > 0) {
        const contentParts: unknown[] = []

        if (assistantContent) {
          contentParts.push({ type: 'text', text: assistantContent })
        }

        for (const tc of toolCalls) {
          contentParts.push({
            type: 'tool-call',
            toolCallId: tc.toolCallId,
            toolName: tc.toolName,
            args: tc.args
          })
        }

        messages.push({
          role: 'assistant',
          content: contentParts
        } as ModelMessage)
      }

      if (toolResults.length > 0) {
        // Transform toolResults into the correct ToolContent[]
        messages.push({
          role: 'tool',
          content: toolResults.map((tr) => ({
            type: 'tool-result' as const,
            toolCallId: tr.toolCallId,
            toolName: tr.toolName,
            output: {
              type: 'json' as const,
              value: tr.result
            }
          }))
        } as ModelMessage)
        onStatusChange('thinking')
      } else {
        continueLoop = false
      }
    }

    onStatusChange('idle')
    onComplete()

    return { success: true, messages }
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error))
    onError(err)
    onStatusChange('idle')
    return { success: false, messages, error: err.message }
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
