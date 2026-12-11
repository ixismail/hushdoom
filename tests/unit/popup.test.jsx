// TOOLBAR POPUP: THE CURRENT SITE'S SWITCH AND SNOOZE, SCHEDULE STATUS, TODAY'S COUNT AND THE SHORTCUT
import { afterEach, describe, expect, test, vi } from "vitest"
import { act } from "react"
import { installFakeChrome } from "./helpers/fakeChrome"
import { byText, cleanup, click, flush, render } from "./helpers/react"
import { dayKey } from "../../src/utils/stats"

const ENABLED = "hushdoom_enabled_platforms"
const SNOOZED = "hushdoom_snoozed_platforms"
const text = () => document.body.textContent.replace(/\s+/g, " ")
const buttons = () => [...document.querySelectorAll("button")]
const snoozeButtons = () => buttons().filter((b) => /^\d+ (min|hours?)$/.test(b.textContent))
const toggle = () => document.querySelector("button.w-11")

// FRESH MODULES FOR EVERY TEST, SO THE ZUSTAND STORES START EMPTY
async function openPopup({ local = {}, platformId = "youtube", shortcut = "Alt+Shift+H" } = {}) {
   const chrome = installFakeChrome({ local: { hushdoom_pause_before_snooze: false, ...local } })
   chrome.tabs.query.mockResolvedValue([{ id: 7 }])
   chrome.tabs.sendMessage.mockImplementation(async () => (platformId ? { platformId } : undefined))
   chrome.commands.getAll.mockResolvedValue([{ name: "toggle-current-site", shortcut }])
   window.close = vi.fn()
   vi.resetModules()
   const { default: Popup } = await import("../../src/popup/Popup")
   await render(<Popup />)
   await flush(10)
   return chrome
}

afterEach(async () => {
   await cleanup()
   vi.useRealTimers()
})

describe("current site", () => {
   test("asks the tab's content script which site it is on (no tabs permission needed)", async () => {
      const chrome = await openPopup({ local: { [ENABLED]: ["youtube"] } })
      expect(chrome.tabs.query).toHaveBeenCalledWith({ active: true, currentWindow: true })
      expect(chrome.tabs.sendMessage).toHaveBeenCalledWith(7, { type: "hushdoom_get_page_info" })
      expect(text()).toContain("YouTube")
      expect(text()).toContain("Feed hidden")
      expect(snoozeButtons()).toHaveLength(8)
   })

   test("explains when Hushdoom isn't active on the page", async () => {
      await openPopup({ platformId: null })
      expect(text()).toContain("Hushdoom isn't active on this page.")
      expect(text()).toContain("reload the page")
      expect(toggle()).toBeNull()
   })

   test("treats a tab without a content script as unsupported", async () => {
      const chrome = installFakeChrome()
      chrome.tabs.sendMessage.mockRejectedValue(new Error("Receiving end does not exist."))
      vi.resetModules()
      const { default: Popup } = await import("../../src/popup/Popup")
      await render(<Popup />)
      await flush(10)
      expect(text()).toContain("Hushdoom isn't active on this page.")
   })

   test("the switch turns the site off and on, and the snooze options follow", async () => {
      const chrome = await openPopup({ local: { [ENABLED]: ["youtube"] } })
      await click(toggle())
      expect(chrome.storage.local._dump()[ENABLED]).toEqual([])
      expect(text()).toContain("Feed visible")
      expect(snoozeButtons()).toHaveLength(0)

      await click(toggle())
      expect(chrome.storage.local._dump()[ENABLED]).toEqual(["youtube"])
      expect(text()).toContain("Feed hidden")
   })
})

describe("snooze", () => {
   test("snoozes the site, counts down, and can end the snooze early", async () => {
      vi.useFakeTimers({ now: new Date(2026, 11, 11, 12, 0, 0), toFake: ["Date", "setInterval", "clearInterval"] })
      const chrome = await openPopup({ local: { [ENABLED]: ["youtube"] } })

      await click(byText("15 min", document.body, "button"))
      const [snooze] = chrome.storage.local._dump()[SNOOZED]
      expect(snooze).toEqual({ platformId: "youtube", until: Date.now() + 15 * 60_000 })
      expect(text()).toContain("Snoozed · 15m 0s left")

      await act(() => vi.advanceTimersByTimeAsync(3000))
      expect(text()).toContain("Snoozed · 14m 57s left")

      await click(byText("Hide the feed again now", document.body, "button"))
      expect(chrome.storage.local._dump()[SNOOZED]).toEqual([])
      expect(text()).toContain("Feed hidden")
   })

   test("an already snoozed site opens with the countdown", async () => {
      await openPopup({ local: { [ENABLED]: ["youtube"], [SNOOZED]: [{ platformId: "youtube", until: Date.now() + 90_500 }] } })
      expect(text()).toMatch(/Snoozed · 1m 3\ds left/)
   })

   test("with 'pause before snoozing' on, the snooze waits for the prompt", async () => {
      const chrome = await openPopup({ local: { [ENABLED]: ["youtube"], hushdoom_pause_before_snooze: true } })
      await click(byText("5 min", document.body, "button"))
      expect(text()).toContain("Why are you here?")
      expect(text()).toContain("You're about to show the feed for YouTube, 5 min.")
      expect(chrome.storage.local._dump()[SNOOZED]).toBeUndefined()
   })
})

describe("schedule", () => {
   test("outside the schedule the feed is shown as visible and there is nothing to snooze", async () => {
      const today = new Date().getDay()
      const otherDay = (today + 3) % 7
      await openPopup({
         local: { [ENABLED]: ["youtube"], hushdoom_schedule: { enabled: true, days: [otherDay], start: "09:00", end: "17:00" } },
      })
      expect(text()).toContain("Feed visible · outside your schedule")
      expect(snoozeButtons()).toHaveLength(0)
   })
})

describe("footer", () => {
   test("shows today's count and the time saved", async () => {
      await openPopup({ local: { hushdoom_stats: { days: { [dayKey()]: { youtube: 3, x: 2 } } } } })
      expect(text()).toContain("Today: 5 feeds hidden · about 10 min saved")
   })

   test("uses the singular for one feed", async () => {
      await openPopup({ local: { hushdoom_stats: { days: { [dayKey()]: { youtube: 1 } } } } })
      expect(text()).toContain("Today: 1 feed hidden · about 2 min saved")
   })

   test("shows the keyboard shortcut and links to Chrome's shortcut settings", async () => {
      const chrome = await openPopup()
      expect(text()).toContain("Shortcut: Alt+Shift+H hides or shows this feed")
      await click(byText("Change", document.body, "button"))
      expect(chrome.tabs.create).toHaveBeenCalledWith({ url: "chrome://extensions/shortcuts" })
      expect(window.close).toHaveBeenCalled()
   })

   test("says when no shortcut is set", async () => {
      await openPopup({ shortcut: "" })
      expect(text()).toContain("No keyboard shortcut set")
      expect(byText("Set one", document.body, "button")).toBeTruthy()
   })

   test("the settings button opens the settings page and closes the popup", async () => {
      const chrome = await openPopup()
      await click(document.querySelector('[aria-label="Open settings"]'))
      expect(chrome.runtime.openOptionsPage).toHaveBeenCalled()
      expect(window.close).toHaveBeenCalled()
   })
})
