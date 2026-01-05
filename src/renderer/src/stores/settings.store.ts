import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import { persist } from 'zustand/middleware'
import type { WhisperModel, WhisperModelSize } from '@shared/types'
import { ipc } from '@renderer/lib/ipc'

interface SettingsState {
  // Whisper settings
  whisperModel: WhisperModelSize
  availableModels: WhisperModel[]

  // API settings
  openRouterApiKey: string

  // UI settings
  theme: 'dark' | 'light'
  showFillerWords: boolean
  autoScrollTranscript: boolean

  // Loading states
  isLoadingModels: boolean
  isDownloadingModel: boolean
  downloadProgress: number
  error: string | null

  // Internal cleanup references
  _cleanupFunctions: (() => void)[]

  // Actions
  setWhisperModel: (model: WhisperModelSize) => void
  setOpenRouterApiKey: (key: string) => void
  loadModels: () => Promise<void>
  downloadModel: (model: WhisperModelSize) => Promise<void>
  setShowFillerWords: (show: boolean) => void
  setAutoScrollTranscript: (scroll: boolean) => void
  setTheme: (theme: 'dark' | 'light') => void
}

const initialState = {
  whisperModel: 'base' as WhisperModelSize,
  availableModels: [] as WhisperModel[],
  openRouterApiKey: '',
  theme: 'dark' as 'dark' | 'light',
  showFillerWords: true,
  autoScrollTranscript: true,
  isLoadingModels: false,
  isDownloadingModel: false,
  downloadProgress: 0,
  error: null as string | null,
  _cleanupFunctions: [] as (() => void)[]
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    immer((set, get) => ({
      ...initialState,

      setWhisperModel: (model: WhisperModelSize) => {
        set((state) => {
          state.whisperModel = model
        })
      },

      setOpenRouterApiKey: (key: string) => {
        set((state) => {
          state.openRouterApiKey = key
        })
      },

      loadModels: async () => {
        set((state) => {
          state.isLoadingModels = true
          state.error = null
        })

        try {
          const result = await ipc.whisper.getModels()
          // Handle the response which returns { success, models } or just models array
          const models = Array.isArray(result)
            ? result
            : ((result as { models?: WhisperModel[] })?.models || [])

          set((state) => {
            state.availableModels = models
            state.isLoadingModels = false
          })
        } catch (error) {
          set((state) => {
            state.isLoadingModels = false
            state.error = error instanceof Error ? error.message : 'Failed to load models'
          })
        }
      },

      downloadModel: async (model: WhisperModelSize) => {
        // Clean up any existing listeners
        const { _cleanupFunctions } = get()
        _cleanupFunctions.forEach((cleanup) => cleanup())

        set((state) => {
          state.isDownloadingModel = true
          state.downloadProgress = 0
          state.error = null
          state._cleanupFunctions = []

          // Mark the specific model as downloading
          const modelIndex = state.availableModels.findIndex((m) => m.name === model)
          if (modelIndex !== -1) {
            state.availableModels[modelIndex].downloading = true
            state.availableModels[modelIndex].downloadProgress = 0
          }
        })

        try {
          // Set up progress listener
          const removeProgressListener = ipc.whisper.onModelProgress((data) => {
            set((state) => {
              state.downloadProgress = data.progress

              // Update the specific model's progress
              const modelIndex = state.availableModels.findIndex((m) => m.name === data.model)
              if (modelIndex !== -1) {
                state.availableModels[modelIndex].downloadProgress = data.progress

                // Mark as downloaded when complete
                if (data.progress >= 100) {
                  state.availableModels[modelIndex].downloaded = true
                  state.availableModels[modelIndex].downloading = false
                }
              }
            })
          })

          // Store cleanup function
          set((state) => {
            state._cleanupFunctions = [removeProgressListener]
          })

          // Start model download
          await ipc.whisper.downloadModel(model)

          // Clean up listener
          removeProgressListener()

          set((state) => {
            state.isDownloadingModel = false
            state.downloadProgress = 100
            state._cleanupFunctions = []

            // Mark the model as downloaded
            const modelIndex = state.availableModels.findIndex((m) => m.name === model)
            if (modelIndex !== -1) {
              state.availableModels[modelIndex].downloaded = true
              state.availableModels[modelIndex].downloading = false
            }
          })
        } catch (error) {
          // Clean up listeners on error
          const { _cleanupFunctions } = get()
          _cleanupFunctions.forEach((cleanup) => cleanup())

          set((state) => {
            state.isDownloadingModel = false
            state.downloadProgress = 0
            state.error = error instanceof Error ? error.message : 'Failed to download model'
            state._cleanupFunctions = []

            // Reset the model's download state
            const modelIndex = state.availableModels.findIndex((m) => m.name === model)
            if (modelIndex !== -1) {
              state.availableModels[modelIndex].downloading = false
              state.availableModels[modelIndex].downloadProgress = 0
            }
          })
        }
      },

      setShowFillerWords: (show: boolean) => {
        set((state) => {
          state.showFillerWords = show
        })
      },

      setAutoScrollTranscript: (scroll: boolean) => {
        set((state) => {
          state.autoScrollTranscript = scroll
        })
      },

      setTheme: (theme: 'dark' | 'light') => {
        set((state) => {
          state.theme = theme
        })
      }
    })),
    {
      name: 'ai-video-editor-settings',
      // Only persist certain fields, not loading states or cleanup functions
      partialize: (state) => ({
        whisperModel: state.whisperModel,
        openRouterApiKey: state.openRouterApiKey,
        theme: state.theme,
        showFillerWords: state.showFillerWords,
        autoScrollTranscript: state.autoScrollTranscript
      })
    }
  )
)
