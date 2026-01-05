import { create } from 'zustand'
import { v4 as uuidv4 } from 'uuid'
import type { Highlight } from '@shared/types'

interface HighlightsState {
  highlights: Highlight[]

  // Actions
  addHighlight: (startTime: number, endTime: number, description: string) => Highlight
  removeHighlight: (id: string) => void
  updateHighlight: (
    id: string,
    updates: Partial<Pick<Highlight, 'startTime' | 'endTime' | 'description'>>
  ) => void
  clearAll: () => void

  // Query methods
  getHighlightAt: (timestamp: number) => Highlight | null
  getHighlightsBetween: (startTime: number, endTime: number) => Highlight[]
  getHighlightsInRange: (startTime: number, endTime: number) => Highlight[] // Alias for getHighlightsBetween

  reset: () => void
}

const initialState = {
  highlights: [] as Highlight[]
}

export const useHighlightsStore = create<HighlightsState>((set, get) => ({
  ...initialState,

  addHighlight: (startTime, endTime, description) => {
    const newHighlight: Highlight = {
      id: uuidv4(),
      startTime,
      endTime,
      description,
      createdAt: Date.now()
    }

    set((state) => ({
      highlights: [...state.highlights, newHighlight].sort(
        (a, b) => a.startTime - b.startTime
      )
    }))

    return newHighlight
  },

  removeHighlight: (id) => {
    set((state) => ({
      highlights: state.highlights.filter((highlight) => highlight.id !== id)
    }))
  },

  updateHighlight: (id, updates) => {
    set((state) => ({
      highlights: state.highlights
        .map((highlight) =>
          highlight.id === id ? { ...highlight, ...updates } : highlight
        )
        .sort((a, b) => a.startTime - b.startTime)
    }))
  },

  clearAll: () => {
    set({ highlights: [] })
  },

  getHighlightAt: (timestamp) => {
    const { highlights } = get()
    return (
      highlights.find(
        (h) => h.startTime <= timestamp && h.endTime >= timestamp
      ) || null
    )
  },

  getHighlightsBetween: (startTime, endTime) => {
    return get().highlights.filter(
      (highlight) => highlight.startTime < endTime && highlight.endTime > startTime
    )
  },

  // Alias for getHighlightsBetween for API consistency
  getHighlightsInRange: (startTime, endTime) => {
    return get().getHighlightsBetween(startTime, endTime)
  },

  reset: () => {
    set(initialState)
  }
}))
