// TIME-SAVED COUNTER: THE COUNTING MATHS AND THE SERVICE WORKER'S QUEUED WRITES
import { describe, expect, test, vi } from "vitest"
import {
   KEEP_DAYS, MINUTES_PER_BLOCKED_FEED, addBlockedFeed, dayKey, formatMinutes, summarizeStats,
} from "../../src/utils/stats"
import { dispatchMessage, installFakeChrome, wait } from "./helpers/fakeChrome"

const d = (y, m, day) => new Date(y, m - 1, day, 12)

describe("counting", () => {
   test("counts per day and per site; today, the last 7 days and everything kept", () => {
      let s = addBlockedFeed(undefined, "youtube", d(2026, 12, 11))
      s = addBlockedFeed(s, "youtube", d(2026, 12, 11))
      s = addBlockedFeed(s, "reddit", d(2026, 12, 11))
      s = addBlockedFeed(s, "x", d(2026, 12, 5)) // 6 DAYS AGO: IN THE WEEK
      s = addBlockedFeed(s, "x", d(2026, 12, 4)) // 7 DAYS AGO: NOT IN THE WEEK
      expect(s.days["2026-12-11"]).toEqual({ youtube: 2, reddit: 1 })
      expect(summarizeStats(s, d(2026, 12, 11))).toEqual({ today: 3, week: 4, total: 5 })
   })

   test("does not change the stats it was given", () => {
      const before = { days: { "2026-12-11": { youtube: 1 } } }
      addBlockedFeed(before, "youtube", d(2026, 12, 11))
      expect(before).toEqual({ days: { "2026-12-11": { youtube: 1 } } })
   })

   test(`keeps ${KEEP_DAYS} days and drops older ones on the next write`, () => {
      const old = { days: { "2026-09-12": { youtube: 50 }, "2026-09-13": { youtube: 1 } } }
      const pruned = addBlockedFeed(old, "youtube", d(2026, 12, 11))
      expect(pruned.days).not.toHaveProperty("2026-09-12") // 90 DAYS AGO
      expect(pruned.days).toHaveProperty("2026-09-13") // 89 DAYS AGO
   })

   test("tolerates missing or corrupt data", () => {
      expect(summarizeStats(undefined)).toEqual({ today: 0, week: 0, total: 0 })
      expect(summarizeStats({ garbage: true })).toEqual({ today: 0, week: 0, total: 0 })
      expect(summarizeStats({ days: { [dayKey()]: { youtube: "lots" } } })).toEqual({ today: 0, week: 0, total: 0 })
      expect(addBlockedFeed({ days: null }, "x", d(2026, 1, 1)).days).toEqual({ "2026-01-01": { x: 1 } })
   })

   test("uses the local calendar day", () => {
      expect(dayKey(new Date(2026, 0, 5, 0, 1))).toBe("2026-01-05")
      expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05")
   })

   test("formats minutes", () => {
      expect(MINUTES_PER_BLOCKED_FEED).toBe(2)
      expect(formatMinutes(0)).toBe("0 min")
      expect(formatMinutes(12)).toBe("12 min")
      expect(formatMinutes(65)).toBe("1 h 5 min")
      expect(formatMinutes(120)).toBe("2 h")
   })
})

describe("service worker", () => {
   async function loadServiceWorker() {
      const chrome = installFakeChrome()
      vi.resetModules()
      await import("../../src/background.js")
      return chrome
   }

   test("counts every hidden feed even when many tabs report at the same moment", async () => {
      const chrome = await loadServiceWorker()
      // SLOW, UNEVEN STORAGE MAKES OVERLAPPING READ-MODIFY-WRITES LOSE COUNTS IF THEY AREN'T QUEUED
      const { get, set } = chrome.storage.local
      chrome.storage.local.get = vi.fn(async (keys) => { await wait(Math.random() * 3); return get(keys) })
      chrome.storage.local.set = vi.fn(async (items) => { await wait(Math.random() * 3); return set(items) })

      for (let i = 0; i < 30; i++) {
         dispatchMessage(chrome, { type: "hushdoom_feed_hidden", platformId: i % 3 ? "youtube" : "reddit" })
      }
      await vi.waitFor(() => expect(chrome.storage.local.set).toHaveBeenCalledTimes(30), { timeout: 3000 })
      await wait(20)
      expect(chrome.storage.local._dump().hushdoom_stats.days[dayKey()]).toEqual({ youtube: 20, reddit: 10 })
   })

   test("ignores messages without a platform and unrelated messages", async () => {
      const chrome = await loadServiceWorker()
      dispatchMessage(chrome, { type: "hushdoom_feed_hidden" })
      dispatchMessage(chrome, { type: "something_else", platformId: "youtube" })
      await wait(20)
      expect(chrome.storage.local._dump()).toEqual({})
   })

   test("a failed write doesn't stop later counts", async () => {
      const chrome = await loadServiceWorker()
      const { set } = chrome.storage.local
      chrome.storage.local.set = vi.fn().mockRejectedValueOnce(new Error("disk full")).mockImplementation(set)
      dispatchMessage(chrome, { type: "hushdoom_feed_hidden", platformId: "youtube" })
      dispatchMessage(chrome, { type: "hushdoom_feed_hidden", platformId: "youtube" })
      await vi.waitFor(() => expect(chrome.storage.local._dump().hushdoom_stats?.days[dayKey()]).toEqual({ youtube: 1 }))
   })
})
