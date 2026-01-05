import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import { v4 as uuidv4 } from 'uuid'
import type { AIMessage, AgentStatus } from '@shared/types'

interface AIState {
  messages: AIMessage[]
  agentStatus: AgentStatus
  videoContext: string // User's description of what the video is about
  isProcessing: boolean
  error: string | null

  // Actions
  setVideoContext: (context: string) => void
  addMessage: (message: Omit<AIMessage, 'id' | 'timestamp'>) => void
  updateAgentStatus: (status: AgentStatus) => void
  startAnalysis: () => Promise<void>
  clearMessages: () => void
  reset: () => void
}

const initialState = {
  messages: [] as AIMessage[],
  agentStatus: 'idle' as AgentStatus,
  videoContext: '',
  isProcessing: false,
  error: null as string | null
}

export const useAIStore = create<AIState>()(
  immer((set, get) => ({
    ...initialState,

    setVideoContext: (context: string) => {
      set((state) => {
        state.videoContext = context
      })
    },

    addMessage: (message: Omit<AIMessage, 'id' | 'timestamp'>) => {
      const newMessage: AIMessage = {
        ...message,
        id: uuidv4(),
        timestamp: Date.now()
      }

      set((state) => {
        state.messages.push(newMessage)
      })
    },

    updateAgentStatus: (status: AgentStatus) => {
      set((state) => {
        state.agentStatus = status
      })
    },

    startAnalysis: async () => {
      const { videoContext } = get()

      if (!videoContext.trim()) {
        set((state) => {
          state.error = 'Please provide a description of your video before starting analysis'
        })
        return
      }

      set((state) => {
        state.isProcessing = true
        state.error = null
        state.agentStatus = 'thinking'
      })

      try {
        // Add system message indicating analysis start
        const systemMessage: AIMessage = {
          id: uuidv4(),
          role: 'system',
          content: `Starting video analysis with context: "${videoContext}"`,
          timestamp: Date.now()
        }

        set((state) => {
          state.messages.push(systemMessage)
        })

        // Note: The actual AI analysis would be implemented by the consuming component
        // using the OpenRouter SDK or similar. This store manages state only.
        // The implementation would:
        // 1. Send the video context and transcript to the AI
        // 2. Process the AI's response and tool calls
        // 3. Update the cuts store based on AI suggestions

        // For now, we just set the initial state - actual implementation
        // would be done in a hook or component that uses this store
        set((state) => {
          state.agentStatus = 'idle'
          state.isProcessing = false
        })
      } catch (error) {
        set((state) => {
          state.isProcessing = false
          state.agentStatus = 'idle'
          state.error = error instanceof Error ? error.message : 'Unknown error during analysis'
        })
      }
    },

    clearMessages: () => {
      set((state) => {
        state.messages = []
      })
    },

    reset: () => {
      set(() => ({ ...initialState }))
    }
  }))
)
