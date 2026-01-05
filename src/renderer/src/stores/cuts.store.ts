import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import { v4 as uuidv4 } from 'uuid'
import type { CutDecision, CutStatus } from '@shared/types'

interface CutsState {
  cuts: CutDecision[]
  selectedCutId: string | null

  // Actions
  addCut: (cut: Omit<CutDecision, 'id' | 'createdAt'>) => CutDecision
  removeCut: (id: string) => void
  updateCutStatus: (id: string, status: CutStatus) => void
  acceptCut: (id: string) => void
  rejectCut: (id: string) => void
  acceptAllPending: () => void
  rejectAllPending: () => void
  selectCut: (id: string | null) => void
  getCutsInRange: (start: number, end: number) => CutDecision[]
  getCutsBetween: (startTime: number, endTime: number) => CutDecision[]
  getAcceptedCuts: () => CutDecision[]
  getPendingCuts: () => CutDecision[]
  getRejectedCuts: () => CutDecision[]
  getTotalCutDuration: () => number
  reset: () => void
}

const initialState = {
  cuts: [] as CutDecision[],
  selectedCutId: null as string | null
}

export const useCutsStore = create<CutsState>()(
  immer((set, get) => ({
    ...initialState,

    addCut: (cut: Omit<CutDecision, 'id' | 'createdAt'>): CutDecision => {
      const newCut: CutDecision = {
        ...cut,
        id: uuidv4(),
        createdAt: Date.now()
      }

      set((state) => {
        // Insert cut in sorted order by startTime
        const insertIndex = state.cuts.findIndex((c) => c.startTime > newCut.startTime)
        if (insertIndex === -1) {
          state.cuts.push(newCut)
        } else {
          state.cuts.splice(insertIndex, 0, newCut)
        }
      })

      return newCut
    },

    removeCut: (id: string) => {
      set((state) => {
        const index = state.cuts.findIndex((cut) => cut.id === id)
        if (index !== -1) {
          state.cuts.splice(index, 1)
        }
        // Clear selection if removed cut was selected
        if (state.selectedCutId === id) {
          state.selectedCutId = null
        }
      })
    },

    updateCutStatus: (id: string, status: CutStatus) => {
      set((state) => {
        const cut = state.cuts.find((c) => c.id === id)
        if (cut) {
          cut.status = status
        }
      })
    },

    acceptCut: (id: string) => {
      set((state) => {
        const cut = state.cuts.find((c) => c.id === id)
        if (cut) {
          cut.status = 'accepted'
        }
      })
    },

    rejectCut: (id: string) => {
      set((state) => {
        const cut = state.cuts.find((c) => c.id === id)
        if (cut) {
          cut.status = 'rejected'
        }
      })
    },

    acceptAllPending: () => {
      set((state) => {
        state.cuts.forEach((cut) => {
          if (cut.status === 'pending') {
            cut.status = 'accepted'
          }
        })
      })
    },

    rejectAllPending: () => {
      set((state) => {
        state.cuts.forEach((cut) => {
          if (cut.status === 'pending') {
            cut.status = 'rejected'
          }
        })
      })
    },

    selectCut: (id: string | null) => {
      set((state) => {
        state.selectedCutId = id
      })
    },

    getCutsInRange: (start: number, end: number): CutDecision[] => {
      const { cuts } = get()
      return cuts.filter((cut) => {
        // Check if cut overlaps with the range
        return cut.startTime < end && cut.endTime > start
      })
    },

    getCutsBetween: (startTime: number, endTime: number): CutDecision[] => {
      // Alias for getCutsInRange for API compatibility
      return get().getCutsInRange(startTime, endTime)
    },

    getAcceptedCuts: (): CutDecision[] => {
      const { cuts } = get()
      return cuts.filter((cut) => cut.status === 'accepted')
    },

    getPendingCuts: (): CutDecision[] => {
      const { cuts } = get()
      return cuts.filter((cut) => cut.status === 'pending')
    },

    getRejectedCuts: (): CutDecision[] => {
      const { cuts } = get()
      return cuts.filter((cut) => cut.status === 'rejected')
    },

    getTotalCutDuration: (): number => {
      return get()
        .getAcceptedCuts()
        .reduce((total, cut) => total + (cut.endTime - cut.startTime), 0)
    },

    reset: () => {
      set(() => ({ ...initialState }))
    }
  }))
)
