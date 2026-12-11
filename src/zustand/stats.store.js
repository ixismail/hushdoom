import { create } from "zustand"
import { STATS_STORAGE_KEY } from "../constants/constants"

// THE TIME-SAVED COUNTER (WRITTEN BY THE SERVICE WORKER, KEPT ON THIS DEVICE ONLY)
export const useStatsStore = create((set) => ({

   stats: { days: {} },

   loadStats: async () => {
      if (typeof chrome === "undefined" || !chrome.storage?.local) return
      const result = await chrome.storage.local.get([STATS_STORAGE_KEY])
      set({ stats: result[STATS_STORAGE_KEY] || { days: {} } })
   },

   resetStats: () => {
      set({ stats: { days: {} } })
      if (typeof chrome !== "undefined" && chrome.storage?.local) {
         chrome.storage.local.remove(STATS_STORAGE_KEY)
      }
   },

}))
