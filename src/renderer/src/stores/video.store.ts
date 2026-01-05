import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import type { VideoMetadata } from '@shared/types'
import { ipc } from '@renderer/lib/ipc'

interface VideoState {
  // Video file
  filePath: string | null
  fileName: string | null
  metadata: VideoMetadata | null

  // Playback state
  isPlaying: boolean
  currentTime: number
  duration: number
  volume: number
  playbackRate: number

  // Loading states
  isLoading: boolean
  error: string | null

  // Actions
  loadVideo: (filePath: string) => Promise<void>
  setCurrentTime: (time: number) => void
  setIsPlaying: (playing: boolean) => void
  setVolume: (volume: number) => void
  setPlaybackRate: (rate: number) => void
  reset: () => void
}

const initialState = {
  filePath: null,
  fileName: null,
  metadata: null,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: 1,
  playbackRate: 1,
  isLoading: false,
  error: null
}

export const useVideoStore = create<VideoState>()(
  immer((set) => ({
    ...initialState,

    loadVideo: async (filePath: string) => {
      console.log('[VideoStore] loadVideo called with:', filePath)
      set((state) => {
        state.isLoading = true
        state.error = null
      })

      try {
        // Load and validate video file
        console.log('[VideoStore] Calling ipc.video.load...')
        const loadResult = await ipc.video.load(filePath)
        console.log('[VideoStore] Load result:', loadResult)

        if (!loadResult.success) {
          console.error('[VideoStore] Load failed:', loadResult.error)
          set((state) => {
            state.isLoading = false
            state.error = loadResult.error || 'Failed to load video'
          })
          return
        }

        // Get video metadata
        console.log('[VideoStore] Getting metadata...')
        const metadata = await ipc.video.getMetadata(filePath)
        console.log('[VideoStore] Metadata:', metadata)

        if (!metadata) {
          console.error('[VideoStore] Failed to get metadata')
          set((state) => {
            state.isLoading = false
            state.error = 'Failed to get video metadata'
          })
          return
        }

        console.log('[VideoStore] Setting state with loaded video')
        set((state) => {
          state.filePath = loadResult.filePath || filePath
          state.fileName = loadResult.fileName || filePath.split('/').pop() || null
          state.metadata = metadata
          state.duration = metadata.duration
          state.currentTime = 0
          state.isPlaying = false
          state.isLoading = false
          state.error = null
        })
        console.log('[VideoStore] Video loaded successfully')
      } catch (error) {
        console.error('[VideoStore] Error loading video:', error)
        set((state) => {
          state.isLoading = false
          state.error = error instanceof Error ? error.message : 'Unknown error loading video'
        })
      }
    },

    setCurrentTime: (time: number) => {
      set((state) => {
        state.currentTime = Math.max(0, Math.min(time, state.duration))
      })
    },

    setIsPlaying: (playing: boolean) => {
      set((state) => {
        state.isPlaying = playing
      })
    },

    setVolume: (volume: number) => {
      set((state) => {
        state.volume = Math.max(0, Math.min(1, volume))
      })
    },

    setPlaybackRate: (rate: number) => {
      set((state) => {
        state.playbackRate = Math.max(0.25, Math.min(4, rate))
      })
    },

    reset: () => {
      set(() => ({ ...initialState }))
    }
  }))
)
