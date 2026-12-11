// SERVICE WORKER: OPENING THE SETTINGS PAGE FOR THE CARD'S LINK, AND THE KEYBOARD SHORTCUT
// THAT SWITCHES THE CURRENT SITE ON OR OFF (OR ENDS ITS SNOOZE) AND FLASHES A BADGE
import { afterEach, describe, expect, test, vi } from "vitest"
import { dispatchMessage, installFakeChrome } from "./helpers/fakeChrome"

const ENABLED = "hushdoom_enabled_platforms"
const SNOOZED = "hushdoom_snoozed_platforms"

async function loadServiceWorker({ local, platformId = "youtube" } = {}) {
   const chrome = installFakeChrome({ local })
   chrome.tabs.sendMessage.mockImplementation(async (tabId, message) =>
      message.type === "hushdoom_get_page_info" && platformId ? { platformId } : undefined)
   vi.resetModules()
   await import("../../src/background.js")
   return chrome
}

// PRESS THE SHORTCUT IN TAB 7 AND WAIT FOR THE SERVICE WORKER TO FINISH
async function pressShortcut(chrome, command = "toggle-current-site", tab = { id: 7 }) {
   await Promise.all(chrome.commands.onCommand._emit(command, tab))
}
const badge = (chrome) => chrome.action.setBadgeText.mock.calls[0]?.[0]

afterEach(() => vi.useRealTimers())

test("the card's link opens the settings page", async () => {
   const chrome = await loadServiceWorker()
   dispatchMessage(chrome, { type: "hushdoom_open_options_page" })
   expect(chrome.runtime.openOptionsPage).toHaveBeenCalledTimes(1)
   dispatchMessage(chrome, { type: "unrelated" })
   dispatchMessage(chrome, null)
   expect(chrome.runtime.openOptionsPage).toHaveBeenCalledTimes(1)
})

describe("keyboard shortcut", () => {
   test("switches the current site off and shows OFF", async () => {
      const chrome = await loadServiceWorker({ local: { [ENABLED]: ["youtube", "x"] } })
      await pressShortcut(chrome)
      expect(chrome.tabs.sendMessage).toHaveBeenCalledWith(7, { type: "hushdoom_get_page_info" })
      expect(chrome.storage.local._dump()[ENABLED]).toEqual(["x"])
      expect(badge(chrome)).toEqual({ tabId: 7, text: "OFF" })
      expect(chrome.action.setBadgeBackgroundColor).toHaveBeenCalledWith({ tabId: 7, color: "#525252" })
   })

   test("switches the current site on and shows ON", async () => {
      const chrome = await loadServiceWorker({ local: { [ENABLED]: ["x"] } })
      await pressShortcut(chrome)
      expect(chrome.storage.local._dump()[ENABLED]).toEqual(["x", "youtube"])
      expect(badge(chrome)).toEqual({ tabId: 7, text: "ON" })
   })

   test("works on a fresh install with nothing stored", async () => {
      const chrome = await loadServiceWorker()
      await pressShortcut(chrome)
      expect(chrome.storage.local._dump()[ENABLED]).toEqual(["youtube"])
   })

   test("on a snoozed site, ends the snooze (the site stays on)", async () => {
      const until = Date.now() + 60_000
      const chrome = await loadServiceWorker({
         local: { [ENABLED]: ["youtube"], [SNOOZED]: [{ platformId: "youtube", until }, { platformId: "x", until }] },
      })
      await pressShortcut(chrome)
      expect(chrome.storage.local._dump()).toEqual({ [ENABLED]: ["youtube"], [SNOOZED]: [{ platformId: "x", until }] })
      expect(badge(chrome)).toEqual({ tabId: 7, text: "ON" })
   })

   test("switching off also clears a leftover (expired) snooze for that site", async () => {
      const chrome = await loadServiceWorker({ local: { [ENABLED]: ["youtube"], [SNOOZED]: [{ platformId: "youtube", until: 1 }] } })
      await pressShortcut(chrome)
      expect(chrome.storage.local._dump()).toEqual({ [ENABLED]: [], [SNOOZED]: [] })
   })

   test('shows "?" and changes nothing on a page Hushdoom doesn\'t support', async () => {
      const chrome = await loadServiceWorker({ local: { [ENABLED]: ["x"] }, platformId: null })
      await pressShortcut(chrome)
      expect(badge(chrome)).toEqual({ tabId: 7, text: "?" })
      expect(chrome.storage.local.set).not.toHaveBeenCalled()
   })

   test('shows "?" when the tab has no content script (opened before install, chrome:// pages)', async () => {
      const chrome = await loadServiceWorker({ local: { [ENABLED]: ["x"] } })
      chrome.tabs.sendMessage.mockRejectedValue(new Error("Could not establish connection. Receiving end does not exist."))
      await pressShortcut(chrome)
      expect(badge(chrome)).toEqual({ tabId: 7, text: "?" })
   })

   test("the badge clears itself after 1.5 seconds", async () => {
      vi.useFakeTimers()
      const chrome = await loadServiceWorker({ local: { [ENABLED]: ["youtube"] } })
      await pressShortcut(chrome)
      await vi.advanceTimersByTimeAsync(1499)
      expect(chrome.action.setBadgeText).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(1)
      expect(chrome.action.setBadgeText).toHaveBeenLastCalledWith({ tabId: 7, text: "" })
   })

   test("ignores other commands and windows without a tab", async () => {
      const chrome = await loadServiceWorker({ local: { [ENABLED]: ["youtube"] } })
      await pressShortcut(chrome, "something-else")
      await Promise.all(chrome.commands.onCommand._emit("toggle-current-site", undefined))
      await pressShortcut(chrome, "toggle-current-site", {}) // A TAB WITHOUT AN ID (e.g. DEVTOOLS)
      expect(chrome.tabs.sendMessage).not.toHaveBeenCalled()
      expect(chrome.action.setBadgeText).not.toHaveBeenCalled()
   })
})

test("manifest declares both shortcuts with the documented default keys", async () => {
   const manifest = (await import("../../manifest.json")).default
   expect(manifest.commands["toggle-current-site"].suggested_key.default).toBe("Alt+Shift+H")
   expect(manifest.commands._execute_action.suggested_key.default).toBe("Alt+Shift+J")
})
