import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import type { TranscriptSegment, TranscriptWord, WhisperModelSize } from '@shared/types'
import { ipc } from '@renderer/lib/ipc'

interface TranscriptState {
  segments: TranscriptSegment[]
  duration: number
  isTranscribing: boolean
  transcriptionProgress: number
  selectedModel: WhisperModelSize
  error: string | null

  // Internal cleanup references
  _cleanupFunctions: (() => void)[]

  // Actions
  startTranscription: (videoPath: string) => Promise<void>
  cancelTranscription: () => void
  setSelectedModel: (model: WhisperModelSize) => void
  setSegments: (segments: TranscriptSegment[]) => void
  setDuration: (duration: number) => void
  getWordAtTime: (time: number) => TranscriptWord | null
  getSegmentAtTime: (time: number) => TranscriptSegment | null
  getSegmentsBetween: (startTime: number, endTime: number) => TranscriptSegment[]
  getWordsBetween: (startTime: number, endTime: number) => TranscriptWord[]
  getTextBetween: (startTime: number, endTime: number) => string
  reset: () => void
}

const initialState = {
  segments: [] as TranscriptSegment[],
  duration: 0,
  isTranscribing: false,
  transcriptionProgress: 0,
  selectedModel: 'base' as WhisperModelSize,
  error: null as string | null,
  _cleanupFunctions: [] as (() => void)[]
}

export const useTranscriptStore = create<TranscriptState>()(
  immer((set, get) => ({
    ...initialState,

    startTranscription: async (videoPath: string) => {
      // Clean up any existing listeners
      const { _cleanupFunctions } = get()
      _cleanupFunctions.forEach((cleanup) => cleanup())

      set((state) => {
        state.isTranscribing = true
        state.transcriptionProgress = 0
        state.error = null
        state.segments = []
        state._cleanupFunctions = []
      })

      try {
        // Set up progress listener
        const removeProgressListener = ipc.transcription.onProgress((data) => {
          set((state) => {
            state.transcriptionProgress = data.progress
          })
        })

        // Set up completion listener
        const removeCompleteListener = ipc.transcription.onComplete((result) => {
          set((state) => {
            state.segments = result.segments
            state.duration = result.duration
            state.isTranscribing = false
            state.transcriptionProgress = 100
          })

          // Clean up listeners after completion
          const { _cleanupFunctions } = get()
          _cleanupFunctions.forEach((cleanup) => cleanup())
          set((state) => {
            state._cleanupFunctions = []
          })
        })

        // Store cleanup functions
        set((state) => {
          state._cleanupFunctions = [removeProgressListener, removeCompleteListener]
        })

        // Start transcription with selected model
        const { selectedModel } = get()
        await ipc.transcription.start(videoPath, selectedModel)
      } catch (error) {
        // Clean up listeners on error
        const { _cleanupFunctions } = get()
        _cleanupFunctions.forEach((cleanup) => cleanup())

        set((state) => {
          state.isTranscribing = false
          state.transcriptionProgress = 0
          state.error = error instanceof Error ? error.message : 'Unknown error during transcription'
          state._cleanupFunctions = []
        })
      }
    },

    cancelTranscription: () => {
      // Clean up listeners
      const { _cleanupFunctions } = get()
      _cleanupFunctions.forEach((cleanup) => cleanup())

      // Call IPC to cancel
      ipc.transcription.cancel().catch(console.error)

      set((state) => {
        state.isTranscribing = false
        state.transcriptionProgress = 0
        state._cleanupFunctions = []
      })
    },

    setSelectedModel: (model: WhisperModelSize) => {
      set((state) => {
        state.selectedModel = model
      })
    },

    setSegments: (segments: TranscriptSegment[]) => {
      set((state) => {
        state.segments = segments
      })
    },

    setDuration: (duration: number) => {
      set((state) => {
        state.duration = duration
      })
    },

    getWordAtTime: (time: number): TranscriptWord | null => {
      const { segments } = get()

      for (const segment of segments) {
        if (time >= segment.start && time <= segment.end) {
          for (const word of segment.words) {
            if (time >= word.start && time <= word.end) {
              return word
            }
          }
        }
      }

      return null
    },

    getSegmentAtTime: (time: number): TranscriptSegment | null => {
      const { segments } = get()

      for (const segment of segments) {
        if (time >= segment.start && time <= segment.end) {
          return segment
        }
      }

      return null
    },

    getSegmentsBetween: (startTime: number, endTime: number): TranscriptSegment[] => {
      const { segments } = get()
      return segments.filter(
        (segment) => segment.start < endTime && segment.end > startTime
      )
    },

    getWordsBetween: (startTime: number, endTime: number): TranscriptWord[] => {
      const { segments } = get()
      const words: TranscriptWord[] = []

      for (const segment of segments) {
        if (segment.start >= endTime) break
        if (segment.end <= startTime) continue

        for (const word of segment.words) {
          if (word.start >= startTime && word.end <= endTime) {
            words.push(word)
          }
        }
      }

      return words
    },

    getTextBetween: (startTime: number, endTime: number): string => {
      const segments = get().getSegmentsBetween(startTime, endTime)
      const textParts: string[] = []

      for (const segment of segments) {
        // Get words within the time range
        const wordsInRange = segment.words.filter(
          (word) => word.start >= startTime && word.end <= endTime
        )

        if (wordsInRange.length > 0) {
          textParts.push(wordsInRange.map((w) => w.word).join(' '))
        } else if (segment.start >= startTime && segment.end <= endTime) {
          // Entire segment is within range
          textParts.push(segment.text)
        }
      }

      return textParts.join(' ').trim()
    },

    reset: () => {
      // Clean up listeners
      const { _cleanupFunctions } = get()
      _cleanupFunctions.forEach((cleanup) => cleanup())

      set(() => ({ ...initialState }))
    }
  }))
)
