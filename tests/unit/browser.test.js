import { afterEach, describe, expect, test, vi } from "vitest"
import { BROWSER, getShortcutSettingsOpener, getStoreListing } from "../../src/constants/browser"
import { EXTENSION_CHROME_WEB_STORE_URL, EXTENSION_EDGE_ADD_ONS_URL, EXTENSION_FIREFOX_ADD_ONS_URL } from "../../src/constants/constants"

afterEach(() => vi.unstubAllGlobals())

describe("browser target", () => {
   test("tests and dev builds count as Chrome", () => {
      expect(BROWSER).toBe("chrome")
   })
})

describe("getShortcutSettingsOpener", () => {
   test.each([
      ["chrome", "chrome://extensions/shortcuts"],
      ["edge", "edge://extensions/shortcuts"],
   ])("opens %s's shortcut page in a new tab", (browser, url) => {
      const create = vi.fn()
      vi.stubGlobal("chrome", { tabs: { create } })
      getShortcutSettingsOpener(browser)()
      expect(create).toHaveBeenCalledWith({ url })
   })

   test("uses Firefox's own API, since add-ons can't open about:addons", () => {
      const openShortcutSettings = vi.fn()
      vi.stubGlobal("browser", { commands: { openShortcutSettings } })
      getShortcutSettingsOpener("firefox")()
      expect(openShortcutSettings).toHaveBeenCalled()
   })

   test("offers nothing in Firefox versions without that API", () => {
      vi.stubGlobal("browser", { commands: {} })
      expect(getShortcutSettingsOpener("firefox")).toBeNull()
   })

   test("offers nothing for a browser it doesn't know", () => {
      expect(getShortcutSettingsOpener("opera")).toBeNull()
   })
})

describe("getStoreListing", () => {
   test.each([
      ["chrome", "Chrome Web Store", EXTENSION_CHROME_WEB_STORE_URL],
      ["edge", "Microsoft Edge Add-ons", EXTENSION_EDGE_ADD_ONS_URL],
      ["firefox", "Firefox Add-ons", EXTENSION_FIREFOX_ADD_ONS_URL],
   ])("links %s to its store", (browser, name, url) => {
      expect(getStoreListing(browser)).toEqual({ name, url })
   })

   test("has no listing for a browser it doesn't know", () => {
      expect(getStoreListing("opera")).toBeNull()
   })
})
