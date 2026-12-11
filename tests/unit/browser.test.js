import { afterEach, describe, expect, test, vi } from "vitest"
import { BROWSER, getShortcutSettingsOpener, getStoreListing } from "../../src/constants/browser"
import { EXTENSION_CHROME_WEB_STORE_URL } from "../../src/constants/constants"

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

   test("offers nothing in Safari, which has no shortcut settings", () => {
      expect(getShortcutSettingsOpener("safari")).toBeNull()
   })
})

describe("getStoreListing", () => {
   test("links Chrome to the Chrome Web Store", () => {
      expect(getStoreListing("chrome")).toEqual({ name: "Chrome Web Store", url: EXTENSION_CHROME_WEB_STORE_URL })
   })

   test.each(["edge", "firefox", "safari"])("has no listing for %s yet", (browser) => {
      expect(getStoreListing(browser)).toBeNull()
   })
})
