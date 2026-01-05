import { create } from 'zustand'
import { v4 as uuidv4 } from 'uuid'
import type { Chapter } from '@shared/types'

interface ChaptersState {
  chapters: Chapter[]

  // Actions
  addChapter: (timestamp: number, title: string) => Chapter
  removeChapter: (id: string) => void
  updateChapter: (id: string, updates: Partial<Pick<Chapter, 'timestamp' | 'title'>>) => void
  clearAll: () => void

  // Query methods
  getChapterAt: (timestamp: number) => Chapter | null
  getChapterAtTime: (time: number) => Chapter | null // Alias for getChapterAt
  getChaptersBetween: (startTime: number, endTime: number) => Chapter[]

  reset: () => void
}

const initialState = {
  chapters: [] as Chapter[]
}

export const useChaptersStore = create<ChaptersState>((set, get) => ({
  ...initialState,

  addChapter: (timestamp, title) => {
    const newChapter: Chapter = {
      id: uuidv4(),
      timestamp,
      title,
      createdAt: Date.now()
    }

    set((state) => ({
      chapters: [...state.chapters, newChapter].sort(
        (a, b) => a.timestamp - b.timestamp
      )
    }))

    return newChapter
  },

  removeChapter: (id) => {
    set((state) => ({
      chapters: state.chapters.filter((chapter) => chapter.id !== id)
    }))
  },

  updateChapter: (id, updates) => {
    set((state) => ({
      chapters: state.chapters
        .map((chapter) =>
          chapter.id === id ? { ...chapter, ...updates } : chapter
        )
        .sort((a, b) => a.timestamp - b.timestamp)
    }))
  },

  clearAll: () => {
    set({ chapters: [] })
  },

  getChapterAt: (timestamp) => {
    const { chapters } = get()
    // Find the chapter that starts at or before this timestamp
    for (let i = chapters.length - 1; i >= 0; i--) {
      if (chapters[i].timestamp <= timestamp) {
        return chapters[i]
      }
    }
    return null
  },

  // Alias for getChapterAt for API consistency
  getChapterAtTime: (time) => {
    return get().getChapterAt(time)
  },

  getChaptersBetween: (startTime, endTime) => {
    return get().chapters.filter(
      (chapter) => chapter.timestamp >= startTime && chapter.timestamp < endTime
    )
  },

  reset: () => {
    set(initialState)
  }
}))
