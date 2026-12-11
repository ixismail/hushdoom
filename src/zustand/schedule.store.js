import { create } from "zustand"
import { SCHEDULE_STORAGE_KEY } from "../constants/constants"
import { DEFAULT_SCHEDULE, normalizeSchedule } from "../utils/schedule"

export const useScheduleStore = create((set, get) => ({

   schedule: DEFAULT_SCHEDULE,

   // MERGE THE CHANGES, VALIDATE, AND SAVE (THE CONTENT SCRIPT PICKS IT UP VIA storage.onChanged)
   updateSchedule: (changes) => {
      const schedule = normalizeSchedule({ ...get().schedule, ...changes })
      set({ schedule })
      if (typeof chrome !== "undefined" && chrome.storage?.local) {
         chrome.storage.local.set({ [SCHEDULE_STORAGE_KEY]: schedule })
      }
   },

   toggleDay: (day) => {
      const { days } = get().schedule
      get().updateSchedule({ days: days.includes(day) ? days.filter((d) => d !== day) : [...days, day] })
   },

   loadSchedule: async () => {
      if (typeof chrome === "undefined" || !chrome.storage?.local) return
      const result = await chrome.storage.local.get([SCHEDULE_STORAGE_KEY])
      set({ schedule: normalizeSchedule(result[SCHEDULE_STORAGE_KEY]) })
   },

}))
