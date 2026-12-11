// THE QUOTE CARD MATCHES THE PAGE: DARK TEXT ON LIGHT SITES, LIGHT TEXT ON DARK ONES,
// AND SWITCHES WHEN THE SITE CHANGES THEME. ALSO THE CARD'S "OPEN EXTENSION" LINK.
import { afterEach, describe, expect, test } from "vitest"
import { createElement } from "react"
import { isDarkColor, isPageDark, parseColor } from "../../src/utils/pageTheme"
import BlockedPageContent from "../../src/components/BlockedPageContent"
import { installFakeChrome } from "./helpers/fakeChrome"
import { cleanup, click, flush, render } from "./helpers/react"

afterEach(async () => {
   await cleanup()
   document.documentElement.removeAttribute("style")
   document.documentElement.removeAttribute("dark")
})

test("parseColor reads the formats getComputedStyle returns", () => {
   expect(parseColor("rgb(15, 15, 15)")).toEqual({ r: 15, g: 15, b: 15, a: 1 })
   expect(parseColor("rgba(0, 0, 0, 0)")).toEqual({ r: 0, g: 0, b: 0, a: 0 })
   expect(parseColor("rgb(255 255 255 / 50%)")).toEqual({ r: 255, g: 255, b: 255, a: 0.5 })
   expect(parseColor("transparent")).toBeNull()
   expect(parseColor(undefined)).toBeNull()
})

test.each([
   ["YouTube dark #0f0f0f", [15, 15, 15], true],
   ["X dim #15202b", [21, 32, 43], true],
   ["Reddit dark #0e1113", [14, 17, 19], true],
   ["GitHub dark #0d1117", [13, 17, 23], true],
   ["Tumblr navy #001935", [0, 25, 53], true],
   ["YouTube light #ffffff", [255, 255, 255], false],
   ["LinkedIn #f4f2ee", [244, 242, 238], false],
   ["Facebook light #f0f2f5", [240, 242, 245], false],
   ["mid grey #777777", [119, 119, 119], false],
])("isDarkColor: %s", (_, [r, g, b], dark) => {
   expect(isDarkColor({ r, g, b })).toBe(dark)
})

describe("isPageDark", () => {
   test("the nearest mostly-opaque background decides; translucent ones are skipped", () => {
      document.body.innerHTML = `<div id="app" style="background-color: rgb(15,15,15)"><div id="wrap" style="background-color: rgba(255,255,255,0.1)"><div id="slot"></div></div></div>`
      const slot = document.querySelector("#slot")
      expect(isPageDark(slot)).toBe(true)
      document.querySelector("#app").style.backgroundColor = "rgb(255,255,255)"
      expect(isPageDark(slot)).toBe(false)
      document.querySelector("#wrap").style.backgroundColor = "rgb(24,24,27)"
      expect(isPageDark(slot)).toBe(true)
   })

   test("with no backgrounds at all, the page's color-scheme decides (default: white)", () => {
      document.body.innerHTML = `<div id="slot"></div>`
      const slot = document.querySelector("#slot")
      expect(isPageDark(slot)).toBe(false)
      document.documentElement.style.colorScheme = "dark"
      expect(isPageDark(slot)).toBe(true)
   })
})

describe("quote card", () => {
   const renderCard = async (background, { local = {} } = {}) => {
      const chrome = installFakeChrome({ local })
      document.body.innerHTML = `<div id="feedParent" style="background-color: ${background}"><div id="slot"></div></div>`
      await render(createElement(BlockedPageContent), document.querySelector("#slot"))
      await flush(10)
      return chrome
   }
   const quoteText = () => document.querySelector("#slot p")
   const link = () => document.querySelector("#slot a")

   test("dark text on a light page, then light text when the site switches to dark", async () => {
      await renderCard("rgb(255,255,255)")
      expect(quoteText().style.color).toBe("#171717")
      expect(link().style.color).toBe("#1d4ed8")

      document.querySelector("#feedParent").style.backgroundColor = "rgb(15,15,15)"
      document.documentElement.setAttribute("dark", "") // HOW YOUTUBE SWITCHES THEME
      await flush(10)
      expect(quoteText().style.color).toBe("#fafafa")
      expect(link().style.color).toBe("#2563eb")
   })

   test("respects the 'show quotes on blocked pages' setting", async () => {
      await renderCard("rgb(255,255,255)", { local: { hushdoom_show_quotes_on_blocked: false } })
      expect(quoteText()).toBeNull()
      expect(link()).toBeTruthy()
   })

   test("uses only custom quotes when built-in quotes are off", async () => {
      const chrome = installFakeChrome({ local: { hushdoom_use_builtin_quotes: false } })
      chrome.storage.sync._seed({ hushdoom_custom_quotes_count: 1, hushdoom_custom_quotes_0: [{ text: "Only mine", author: "Me" }] })
      document.body.innerHTML = `<div id="slot"></div>`
      await render(createElement(BlockedPageContent), document.querySelector("#slot"))
      await flush(10)
      expect(quoteText().textContent).toBe('"Only mine"')
   })

   test('"Open extension" asks the service worker to open the settings page', async () => {
      const chrome = await renderCard("rgb(255,255,255)")
      await click(link())
      expect(chrome.runtime.sendMessage).toHaveBeenCalledWith({ type: "hushdoom_open_options_page" })
   })

   test('"Open extension" does nothing (and doesn\'t throw) after the extension was updated', async () => {
      const chrome = await renderCard("rgb(255,255,255)")
      chrome.runtime.id = undefined
      await click(link())
      expect(chrome.runtime.sendMessage).not.toHaveBeenCalled()
   })
})
