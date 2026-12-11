// SETTINGS PAGE: SHORTS TOGGLE, TIME-SAVED CARD, SCHEDULE TAB, PAUSE-BEFORE-SNOOZE SWITCH,
// ADDING A QUOTE WHEN STORAGE IS FULL, BACKUP BUTTONS, AND STAYING IN SYNC WITH THE POPUP
import { afterEach, describe, expect, test, vi } from "vitest"
import { act } from "react"
import { installFakeChrome } from "./helpers/fakeChrome"
import { button, cleanup, click, flush, render, type } from "./helpers/react"
import { dayKey } from "../../src/utils/stats"

const text = () => document.body.textContent.replace(/\s+/g, " ")
const switchNamed = (name) => document.querySelector(`[role=switch][aria-label="${name}"]`)

// FRESH MODULES (AND SO FRESH ZUSTAND STORES) FOR EVERY TEST
async function openSettings({ local = {}, sync = {}, tab } = {}) {
   const chrome = installFakeChrome({ local, sync })
   vi.resetModules()
   const { default: App } = await import("../../src/App")
   const stores = {
      quotes: (await import("../../src/zustand/quotes.store")).useQuotesStore,
      sites: (await import("../../src/zustand/sites.store")).useSitesStore,
   }
   await render(<App />)
   await flush(10)
   if (tab) await click(button(tab))
   return { chrome, stores }
}

// happy-dom HAS NO window.confirm; TESTS SET WHAT THE USER ANSWERS
window.confirm = () => true

afterEach(async () => {
   await cleanup()
   vi.restoreAllMocks()
})

describe("Sites tab", () => {
   test("the Shorts and Reels switch is saved", async () => {
      const { chrome } = await openSettings()
      const shorts = switchNamed("Also hide Shorts and Reels")
      expect(shorts.getAttribute("aria-checked")).toBe("false")
      await click(shorts)
      expect(shorts.getAttribute("aria-checked")).toBe("true")
      expect(chrome.storage.local._dump().hushdoom_hide_short_videos).toBe(true)
   })

   test("the time-saved card shows today, the week and the total, and can be reset", async () => {
      const today = new Date()
      const threeDaysAgo = dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 3))
      const { chrome } = await openSettings({
         local: { hushdoom_stats: { days: { [dayKey()]: { youtube: 1 }, [threeDaysAgo]: { x: 30 } } } },
      })
      expect(text()).toContain("2 minToday1 feed hidden")
      expect(text()).toContain("1 h 2 minLast 7 days31 feeds hidden")
      expect(text()).toContain("Kept only on this device and never sent anywhere.")

      vi.spyOn(window, "confirm").mockReturnValueOnce(false)
      await click(button("Reset"))
      expect(chrome.storage.local._dump()).toHaveProperty("hushdoom_stats")

      vi.spyOn(window, "confirm").mockReturnValueOnce(true)
      await click(button("Reset"))
      expect(chrome.storage.local._dump()).not.toHaveProperty("hushdoom_stats")
      expect(text()).toContain("0 minToday0 feeds hidden")
      expect(button("Reset")).toBeUndefined()
   })

   test("the counter updates live while the page is open", async () => {
      const { chrome } = await openSettings()
      await act(() => chrome.storage.local.set({ hushdoom_stats: { days: { [dayKey()]: { youtube: 2 } } } }))
      await flush(10)
      expect(text()).toContain("4 minToday2 feeds hidden")
   })
})

describe("staying in sync", () => {
   test("changes made in the popup or with the shortcut show up without a reload", async () => {
      const { chrome, stores } = await openSettings({ local: { hushdoom_enabled_platforms: ["youtube"] } })
      expect(stores.sites.getState().enabledPlatforms).toEqual(["youtube"])

      await act(() => chrome.storage.local.set({ hushdoom_enabled_platforms: ["youtube", "x"], hushdoom_hide_short_videos: true }))
      await flush(10)
      expect(stores.sites.getState().enabledPlatforms).toEqual(["youtube", "x"])
      expect(switchNamed("Also hide Shorts and Reels").getAttribute("aria-checked")).toBe("true")
   })

   test("ignores sync-storage changes and stops listening when closed", async () => {
      const { chrome } = await openSettings()
      const reads = chrome.storage.local.get.mock.calls.length
      await act(() => chrome.storage.sync.set({ hushdoom_custom_quotes_count: 0 }))
      expect(chrome.storage.local.get.mock.calls.length).toBe(reads)

      await cleanup()
      expect(chrome.storage.onChanged._listeners.size).toBe(0)
   })
})

describe("Schedule tab", () => {
   test("switching it on shows the days and hours; changes are saved and summarised", async () => {
      const { chrome } = await openSettings({ tab: "Schedule" })
      expect(text()).toContain("Off: feeds are hidden at all times.")

      await click(switchNamed("Only hide feeds on a schedule"))
      expect(text()).toContain("Feeds are visible outside these hours.")
      expect(text()).toContain("Feeds are hidden Mon–Fri, 09:00–17:00.")

      await click(button("Sat"))
      await click(button("Sun"))
      expect(text()).toContain("Feeds are hidden Every day, 09:00–17:00.")

      const [from, to] = document.querySelectorAll("input[type=time]")
      await type(from, "22:00")
      await type(to, "06:00")
      expect(text()).toContain("22:00–06:00 (continues past midnight).")
      await type(to, "") // A CLEARED FIELD IS IGNORED, NOT SAVED
      expect(chrome.storage.local._dump().hushdoom_schedule).toEqual({
         enabled: true, days: [0, 1, 2, 3, 4, 5, 6], start: "22:00", end: "06:00",
      })
   })

   test("says whether feeds are hidden right now", async () => {
      await openSettings({
         tab: "Schedule",
         local: { hushdoom_schedule: { enabled: true, days: [0, 1, 2, 3, 4, 5, 6], start: "00:00", end: "00:00" } },
      })
      expect(text()).toContain("all day")
      expect(text()).toContain("Right now: feeds are hidden.")
   })
})

describe("Quick Snooze tab", () => {
   test("the 'pause before snoozing' switch is on by default and saved when changed", async () => {
      const { chrome } = await openSettings({ tab: "Quick Snooze" })
      const pause = switchNamed("Pause before snoozing")
      expect(pause.getAttribute("aria-checked")).toBe("true")
      await click(pause)
      expect(pause.getAttribute("aria-checked")).toBe("false")
      expect(chrome.storage.local._dump().hushdoom_pause_before_snooze).toBe(false)
   })
})

describe("adding a quote", () => {
   const openModal = async (stores) => act(() => stores.quotes.getState().setShowAddNewQuoteModal(true))
   const fill = async (quote, author) => {
      await type(document.querySelector("#quote-text"), quote)
      await type(document.querySelector("#quote-author"), author)
   }
   const submit = () => act(async () => document.querySelector("form").requestSubmit())

   test("saves the quote and closes", async () => {
      const { chrome, stores } = await openSettings()
      await openModal(stores)
      await fill("Less, but better", "Dieter Rams")
      await submit()
      await flush(10)
      expect(document.querySelector("form")).toBeNull()
      expect(chrome.storage.sync._dump().hushdoom_custom_quotes_0).toEqual([{ text: "Less, but better", author: "Dieter Rams" }])
   })

   test("when sync storage is full, explains why and keeps what was typed", async () => {
      const { chrome, stores } = await openSettings()
      chrome.storage.sync.set.mockRejectedValueOnce(new Error("QUOTA_BYTES quota exceeded"))
      await openModal(stores)
      await fill("Less, but better", "Dieter Rams")
      await submit()
      await flush(10)
      expect(document.querySelector("[role=alert]").textContent).toBe(
         "Chrome's sync storage for Hushdoom is full. Remove some custom quotes and try again.",
      )
      expect(document.querySelector("#quote-text").value).toBe("Less, but better")
      expect(document.querySelector("#quote-author").value).toBe("Dieter Rams")
      expect(stores.quotes.getState().customQuotes).toEqual([])
   })
})

describe("backup buttons (About tab)", () => {
   test("export downloads a dated JSON file and says what it saved", async () => {
      vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:backup")
      vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {})
      const downloads = []
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { downloads.push(this.download) })

      await openSettings({
         tab: "About",
         local: { hushdoom_enabled_platforms: ["youtube"] },
         sync: { hushdoom_custom_quotes_count: 1, hushdoom_custom_quotes_0: [{ text: "Mine", author: "Me" }] },
      })
      await click(button("Export to file"))
      await flush(10)
      expect(downloads).toEqual([`hushdoom-backup-${new Date().toISOString().slice(0, 10)}.json`])
      expect(document.querySelector("[role=status]").textContent).toBe("Saved 1 custom quotes and your settings.")
   })

   const chooseFile = async (contents) => {
      const input = document.querySelector("input[type=file]")
      const file = new File([contents], "backup.json", { type: "application/json" })
      Object.defineProperty(input, "files", { configurable: true, value: [file] })
      await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })))
      await flush(10)
   }

   test("import asks first, then restores and reports what changed", async () => {
      const { chrome } = await openSettings({ tab: "About" })
      const confirm = vi.spyOn(window, "confirm").mockReturnValue(true)
      await chooseFile(JSON.stringify({
         format: "hushdoom-backup", version: 1,
         settings: { enabledPlatforms: ["reddit"], hideShortVideos: true },
         customQuotes: [{ text: "Stay hungry", author: "Jobs" }],
      }))
      expect(confirm).toHaveBeenCalled()
      expect(document.querySelector("[role=status]").textContent).toBe("Restored 2 settings and added 1 quotes.")
      expect(chrome.storage.local._dump().hushdoom_enabled_platforms).toEqual(["reddit"])
   })

   test("import does nothing if the user cancels", async () => {
      const { chrome } = await openSettings({ tab: "About" })
      vi.spyOn(window, "confirm").mockReturnValue(false)
      await chooseFile(JSON.stringify({ format: "hushdoom-backup", version: 1, settings: { enabledPlatforms: ["reddit"] } }))
      expect(chrome.storage.local.set).not.toHaveBeenCalled()
      expect(document.querySelector("[role=status]")).toBeNull()
   })

   test("a file that isn't a backup shows a clear error", async () => {
      await openSettings({ tab: "About" })
      await chooseFile("{ not json")
      expect(document.querySelector("[role=status]").textContent).toBe("This file isn't valid JSON.")
   })
})
