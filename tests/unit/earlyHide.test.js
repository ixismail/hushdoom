// THE PLAIN CONTENT SCRIPT THAT HIDES THE FEED BEFORE THE FIRST PAINT, AND ITS HANDOVER TO
// THE MAIN CONTENT SCRIPT ONCE THE SETTINGS ARRIVE
import { afterEach, describe, expect, test, vi } from "vitest"
import { $, earlyHideStyle, isHidden, loadContentScript } from "./helpers/contentScript"

async function runEarlyHide(url, html = "") {
   window.happyDOM.setURL(url)
   document.head.innerHTML = ""
   document.body.innerHTML = html
   vi.resetModules()
   await import("../../src/scripts/earlyHide.js")
}

afterEach(() => vi.useRealTimers())

describe("early-hide script", () => {
   test("adds the rule on a feed page, which hides the feed as soon as it is parsed", async () => {
      await runEarlyHide("https://www.youtube.com/")
      expect(earlyHideStyle().textContent).toBe("#contents:not(:has(input[type='password'])) { display: none !important; }")
      document.body.innerHTML = `<div id="contents">feed</div>`
      expect(isHidden($("#contents"))).toBe(true)
   })

   test("does nothing on pages that aren't feed pages, or on other sites", async () => {
      await runEarlyHide("https://www.youtube.com/watch?v=1")
      expect(earlyHideStyle()).toBeNull()
      await runEarlyHide("https://example.com/")
      expect(earlyHideStyle()).toBeNull()
   })

   test("never adds the rule twice", async () => {
      await runEarlyHide("https://www.reddit.com/")
      const { addEarlyHideRule } = await import("../../src/scripts/earlyHide.js")
      addEarlyHideRule()
      expect(document.querySelectorAll("style[data-hushdoom-early-hide]")).toHaveLength(1)
   })
})

describe("handover to the main content script", () => {
   const html = `<div id="page"><div id="contents">feed</div></div>`
   const withEarlyHide = (chrome) => {
      // WHAT CHROME DOES: THE PLAIN SCRIPT RUNS FIRST, THEN THE MODULE
      const style = document.createElement("style")
      style.setAttribute("data-hushdoom-early-hide", "")
      style.textContent = "#contents { display: none !important; }"
      document.head.appendChild(style)
      return chrome
   }

   test("site on: the feed is hidden directly and the rule is removed", async () => {
      await loadContentScript({ html, local: { hushdoom_enabled_platforms: ["youtube"] }, beforeImport: withEarlyHide })
      expect($("#contents").style.display).toBe("none")
      expect(document.querySelectorAll("style[data-hushdoom-early-hide]")).toHaveLength(0)
   })

   test("site off: the rule is removed and the feed shows", async () => {
      await loadContentScript({ html, local: { hushdoom_enabled_platforms: [] }, beforeImport: withEarlyHide })
      expect(earlyHideStyle()).toBeNull()
      expect(isHidden($("#contents"))).toBe(false)
   })
})
