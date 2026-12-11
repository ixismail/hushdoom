// BLOCKING SCHEDULE ("HIDE FEEDS 09:00–17:00 ON WEEKDAYS"): THE TIME MATHS, AND THE CONTENT
// SCRIPT'S TIMER THAT HIDES AND SHOWS THE FEED AT THE START AND END OF THE WINDOW WITHOUT A RELOAD
import { afterEach, describe, expect, test, vi } from "vitest"
import {
   DEFAULT_SCHEDULE, describeDays, isWithinSchedule, msUntilScheduleChange, normalizeSchedule,
} from "../../src/utils/schedule"
import { $, loadContentScript, setSetting, tick } from "./helpers/contentScript"

// LOCAL TIMES. 11 DEC 2026 IS A FRIDAY.
const at = (day, time) => {
   const [h, m, s = 0] = time.split(":").map(Number)
   return new Date(2026, 11, day, h, m, s)
}
const FRI = 11, SAT = 12, SUN = 13, MON = 14
const weekdays = { enabled: true, days: [1, 2, 3, 4, 5], start: "09:00", end: "17:00" }
const overnight = { enabled: true, days: [5], start: "22:00", end: "06:00" } // FRIDAY NIGHT
const MIN = 60 * 1000

describe("normalizeSchedule", () => {
   test("fills missing or invalid fields with the defaults", () => {
      expect(normalizeSchedule(undefined)).toEqual(DEFAULT_SCHEDULE)
      expect(normalizeSchedule("nonsense")).toEqual(DEFAULT_SCHEDULE)
      expect(normalizeSchedule({ enabled: "yes", days: [9, -1, 2, 2, 1.5, 0], start: "24:00", end: "7:5" })).toEqual({
         enabled: false, days: [0, 2], start: "09:00", end: "17:00",
      })
   })

   test("keeps valid values", () => {
      expect(normalizeSchedule(overnight)).toEqual(overnight)
   })
})

describe("isWithinSchedule", () => {
   test("a switched-off schedule means feeds are hidden at all times", () => {
      expect(isWithinSchedule({ ...weekdays, enabled: false }, at(SAT, "03:00"))).toBe(true)
      expect(isWithinSchedule(undefined, at(SAT, "03:00"))).toBe(true)
   })

   test("same-day window: start is included, end is not", () => {
      expect(isWithinSchedule(weekdays, at(FRI, "08:59"))).toBe(false)
      expect(isWithinSchedule(weekdays, at(FRI, "09:00"))).toBe(true)
      expect(isWithinSchedule(weekdays, at(FRI, "16:59"))).toBe(true)
      expect(isWithinSchedule(weekdays, at(FRI, "17:00"))).toBe(false)
      expect(isWithinSchedule(weekdays, at(SAT, "12:00"))).toBe(false)
   })

   test("overnight window belongs to the day it starts", () => {
      expect(isWithinSchedule(overnight, at(FRI, "21:59"))).toBe(false)
      expect(isWithinSchedule(overnight, at(FRI, "23:30"))).toBe(true)
      expect(isWithinSchedule(overnight, at(SAT, "05:59"))).toBe(true)
      expect(isWithinSchedule(overnight, at(SAT, "06:00"))).toBe(false)
      expect(isWithinSchedule(overnight, at(SAT, "23:00"))).toBe(false) // SATURDAY ISN'T SELECTED
      expect(isWithinSchedule(overnight, at(FRI, "03:00"))).toBe(false) // THURSDAY NIGHT ISN'T EITHER
   })

   test("start equal to end means the whole day", () => {
      const allDay = { enabled: true, days: [6], start: "00:00", end: "00:00" }
      expect(isWithinSchedule(allDay, at(SAT, "00:00"))).toBe(true)
      expect(isWithinSchedule(allDay, at(SAT, "23:59"))).toBe(true)
      expect(isWithinSchedule(allDay, at(SUN, "00:00"))).toBe(false)
   })
})

describe("msUntilScheduleChange", () => {
   test("time until the window starts, ends, and the next working day", () => {
      expect(msUntilScheduleChange(weekdays, at(FRI, "08:59:58"))).toBe(2000)
      expect(msUntilScheduleChange(weekdays, at(FRI, "12:00"))).toBe(5 * 60 * MIN)
      // FRIDAY 17:00 -> MONDAY 09:00
      expect(msUntilScheduleChange(weekdays, at(FRI, "17:00"))).toBe(at(MON, "09:00") - at(FRI, "17:00"))
   })

   test("overnight windows", () => {
      expect(msUntilScheduleChange(overnight, at(FRI, "23:00"))).toBe(7 * 60 * MIN)
   })

   test("null when nothing will ever change", () => {
      expect(msUntilScheduleChange({ ...weekdays, enabled: false })).toBeNull()
      expect(msUntilScheduleChange({ ...weekdays, days: [] }, at(FRI, "12:00"))).toBeNull()
      expect(msUntilScheduleChange({ ...weekdays, days: [0, 1, 2, 3, 4, 5, 6], start: "00:00", end: "00:00" }, at(FRI, "12:00"))).toBeNull()
   })
})

test("describeDays", () => {
   expect(describeDays([0, 1, 2, 3, 4, 5, 6])).toBe("Every day")
   expect(describeDays([])).toBe("No days")
   expect(describeDays([1, 2, 3, 4, 5])).toBe("Mon–Fri")
   expect(describeDays([6, 0])).toBe("Weekends")
   expect(describeDays([0, 3, 1])).toBe("Mon, Wed, Sun")
})

describe("content script follows the schedule", () => {
   afterEach(() => vi.useRealTimers())

   const ENABLED = "hushdoom_enabled_platforms"
   const SCHEDULE = "hushdoom_schedule"
   const html = `<div id="page"><div id="contents">feed</div></div>`
   const feedHidden = () => $("#contents").style.display === "none"

   test("the feed is visible before the window and hidden the moment it starts", async () => {
      await loadContentScript({
         html, fakeTimers: true, now: at(FRI, "08:59:58"),
         local: { [ENABLED]: ["youtube"], [SCHEDULE]: weekdays },
      })
      expect(feedHidden()).toBe(false)
      expect($("style[data-hushdoom-early-hide]")).toBeNull()

      await tick(2100)
      expect(feedHidden()).toBe(true)
   })

   test("the feed comes back when the window ends", async () => {
      await loadContentScript({
         html, fakeTimers: true, now: at(FRI, "16:59:58"),
         local: { [ENABLED]: ["youtube"], [SCHEDULE]: weekdays },
      })
      expect(feedHidden()).toBe(true)
      await tick(2100)
      expect(feedHidden()).toBe(false)
   })

   test("long waits are re-checked at least once a minute (sleep, clock changes)", async () => {
      const chrome = await loadContentScript({
         html, fakeTimers: true, now: at(FRI, "12:00"),
         local: { [ENABLED]: ["youtube"], [SCHEDULE]: weekdays },
      })
      expect(feedHidden()).toBe(true)
      expect(vi.getTimerCount()).toBeGreaterThan(0)
      // THE NEXT CHANGE IS 5 HOURS AWAY, BUT THE TIMER FIRES WITHIN A MINUTE AND RE-ARMS ITSELF
      await tick(5 * 60 * MIN + 1000)
      expect(feedHidden()).toBe(false)
      expect(chrome.storage.local.get.mock.calls.filter(([k]) => k.includes(ENABLED))).toHaveLength(1)
   })

   test("schedule changes from the settings page apply immediately", async () => {
      const chrome = await loadContentScript({
         html, fakeTimers: true, now: at(FRI, "12:00"),
         local: { [ENABLED]: ["youtube"], [SCHEDULE]: weekdays },
      })
      await setSetting(chrome, SCHEDULE, { ...weekdays, days: [1, 2, 3, 4] }) // FRIDAY REMOVED
      expect(feedHidden()).toBe(false)
      await setSetting(chrome, SCHEDULE, { ...weekdays, enabled: false }) // HIDE ALL THE TIME
      expect(feedHidden()).toBe(true)
   })
})
