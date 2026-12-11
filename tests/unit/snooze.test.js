// SNOOZE LOGIC: THE STORE THAT WRITES SNOOZES, THE COUNTDOWN TEXT, AND THE CONTENT SCRIPT
// THAT HIDES THE FEED AGAIN WHEN A SNOOZE ENDS
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { installFakeChrome, wait } from "./helpers/fakeChrome"
import { loadContentScript, setSetting } from "./helpers/contentScript"
import { useSnoozeStore } from "../../src/zustand/snooze.store"
import { useSitesStore } from "../../src/zustand/sites.store"
import { formatRemainingSnooze } from "../../src/utils/formatRemainingSnooze"
import { SNOOZE_DURATIONS } from "../../src/constants/snoozeDurations"

const KEY = "hushdoom_snoozed_platforms"
const MIN = 60 * 1000

describe("snooze store", () => {
   let chrome
   beforeEach(() => {
      chrome = installFakeChrome()
      useSnoozeStore.setState({ snoozedPlatforms: [] })
      useSitesStore.setState({ enabledPlatforms: [] })
      vi.useFakeTimers({ now: new Date(2026, 11, 14, 10, 0) })
   })
   afterEach(() => vi.useRealTimers())

   test("snoozing a site stores an end time and saves it", () => {
      useSnoozeStore.getState().setPlatformSnooze("youtube", 15)
      const expected = [{ platformId: "youtube", until: Date.now() + 15 * MIN }]
      expect(useSnoozeStore.getState().snoozedPlatforms).toEqual(expected)
      expect(chrome.storage.local._dump()[KEY]).toEqual(expected)
   })

   test("snoozing the same site again replaces its snooze instead of adding a second one", () => {
      const { setPlatformSnooze } = useSnoozeStore.getState()
      setPlatformSnooze("youtube", 15)
      setPlatformSnooze("youtube", 60)
      expect(chrome.storage.local._dump()[KEY]).toEqual([{ platformId: "youtube", until: Date.now() + 60 * MIN }])
   })

   test("clearing one site's snooze leaves the others", () => {
      const { setPlatformSnooze, clearPlatformSnooze } = useSnoozeStore.getState()
      setPlatformSnooze("youtube", 15)
      setPlatformSnooze("reddit", 5)
      clearPlatformSnooze("youtube")
      expect(chrome.storage.local._dump()[KEY].map((p) => p.platformId)).toEqual(["reddit"])
   })

   test("snooze all snoozes exactly the given sites with one end time", () => {
      useSnoozeStore.getState().setPlatformSnooze("github", 1)
      useSnoozeStore.getState().snoozeAllPlatforms(30, ["youtube", "reddit"])
      const saved = chrome.storage.local._dump()[KEY]
      expect(saved).toHaveLength(3)
      expect(saved.filter((p) => p.until === Date.now() + 30 * MIN).map((p) => p.platformId).sort()).toEqual(["reddit", "youtube"])
   })

   test("clear all removes every snooze", () => {
      useSnoozeStore.getState().snoozeAllPlatforms(30, ["youtube", "reddit"])
      useSnoozeStore.getState().clearAllSnoozes()
      expect(chrome.storage.local._dump()[KEY]).toEqual([])
   })

   test("switching a site off also clears its snooze", () => {
      useSitesStore.setState({ enabledPlatforms: ["youtube"] })
      useSnoozeStore.getState().setPlatformSnooze("youtube", 15)
      useSitesStore.getState().togglePlatform("youtube")
      expect(chrome.storage.local._dump()[KEY]).toEqual([])
      expect(chrome.storage.local._dump().hushdoom_enabled_platforms).toEqual([])
   })

   test("loading tolerates missing or corrupt data", async () => {
      chrome.storage.local._seed({ [KEY]: "not an array" })
      await useSnoozeStore.getState().loadSnoozedPlatforms()
      expect(useSnoozeStore.getState().snoozedPlatforms).toEqual([])
   })

   test("the presets run from 1 minute to 24 hours", () => {
      expect(SNOOZE_DURATIONS.map((d) => d.minutes)).toEqual([1, 5, 15, 30, 60, 360, 720, 1440])
   })
})

describe("countdown text", () => {
   beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 11, 14, 10, 0) }))
   afterEach(() => vi.useRealTimers())

   test.each([
      [59 * 1000, "59s"],
      [90 * 1000, "1m 30s"],
      [60 * MIN, "1h 0m 0s"],
      [(2 * 60 + 5) * MIN + 7000, "2h 5m 7s"],
   ])("%i ms left -> %s", (ms, text) => {
      expect(formatRemainingSnooze(Date.now() + ms)).toBe(text)
   })

   test("an ended snooze has no countdown", () => {
      expect(formatRemainingSnooze(Date.now())).toBeNull()
      expect(formatRemainingSnooze(Date.now() - 1000)).toBeNull()
   })
})

describe("content script and snoozes", () => {
   const html = `<div id="page"><div id="contents">feed</div></div>`
   const feed = () => document.querySelector("#contents")

   test("a snoozed site shows its feed, and hides it again when the snooze ends", async () => {
      const chrome = await loadContentScript({
         html,
         local: { hushdoom_enabled_platforms: ["youtube"], [KEY]: [{ platformId: "youtube", until: Date.now() + 300 }] },
      })
      expect(feed().style.display).toBe("")
      await wait(450)
      expect(feed().style.display).toBe("none")
      // ONE TIMER, NO POLLING: THE BLOCKING SETTINGS ARE READ ONCE (THE QUOTE CARD READS ITS OWN SETTINGS)
      const blockingReads = chrome.storage.local.get.mock.calls.filter(([keys]) => keys.includes("hushdoom_enabled_platforms"))
      expect(blockingReads).toHaveLength(1)
   })

   test("an expired snooze is ignored", async () => {
      await loadContentScript({
         html,
         local: { hushdoom_enabled_platforms: ["youtube"], [KEY]: [{ platformId: "youtube", until: Date.now() - 1000 }] },
      })
      expect(feed().style.display).toBe("none")
   })

   test("another site's snooze has no effect", async () => {
      await loadContentScript({
         html,
         local: { hushdoom_enabled_platforms: ["youtube"], [KEY]: [{ platformId: "reddit", until: Date.now() + 60000 }] },
      })
      expect(feed().style.display).toBe("none")
   })

   test("snoozing from the settings page shows the feed straight away, without a reload", async () => {
      const chrome = await loadContentScript({ html, local: { hushdoom_enabled_platforms: ["youtube"] } })
      expect(feed().style.display).toBe("none")
      await setSetting(chrome, KEY, [{ platformId: "youtube", until: Date.now() + 60000 }])
      expect(feed().style.display).toBe("")
      await setSetting(chrome, KEY, [])
      expect(feed().style.display).toBe("none")
   })
})
