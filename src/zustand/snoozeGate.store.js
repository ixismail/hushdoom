import { create } from "zustand"
import { PAUSE_BEFORE_SNOOZE_STORAGE_KEY } from "../constants/constants"

// EVERY SNOOZE GOES THROUGH requestSnooze. WITH "PAUSE BEFORE SNOOZING" ON, IT OPENS THE
// "WHY ARE YOU HERE?" PROMPT (<SnoozeGate />) AND ONLY RUNS onConfirm AFTER THE WAIT.
let requestCount = 0

export const useSnoozeGateStore = create((set, get) => ({

   pauseBeforeSnooze: true, // ON BY DEFAULT
   setPauseBeforeSnooze: (pauseBeforeSnooze) => {
      set({ pauseBeforeSnooze })
      if (typeof chrome !== "undefined" && chrome.storage?.local) {
         chrome.storage.local.set({ [PAUSE_BEFORE_SNOOZE_STORAGE_KEY]: pauseBeforeSnooze })
      }
   },
   loadPauseBeforeSnooze: async () => {
      if (typeof chrome === "undefined" || !chrome.storage?.local) return
      const result = await chrome.storage.local.get([PAUSE_BEFORE_SNOOZE_STORAGE_KEY])
      set({ pauseBeforeSnooze: result[PAUSE_BEFORE_SNOOZE_STORAGE_KEY] !== false })
   },

   pending: null, // { id, label, onConfirm }

   requestSnooze: ({ label, onConfirm }) => {
      if (!get().pauseBeforeSnooze) return onConfirm()
      set({ pending: { id: ++requestCount, label, onConfirm } })
   },
   cancelSnooze: () => set({ pending: null }),
   confirmSnooze: () => {
      const { pending } = get()
      set({ pending: null })
      pending?.onConfirm()
   },

}))
