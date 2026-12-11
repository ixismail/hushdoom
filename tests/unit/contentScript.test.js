// THE CONTENT SCRIPT: HIDING THE FEED, FEED PAGES ONLY, EVENT-DRIVEN UPDATES, EARLY HIDING,
// THE POPUP'S PAGE-INFO MESSAGE, THE "FEED NOT FOUND" NOTICE, AND CLEAN-UP AFTER AN UPDATE
import { afterEach, describe, expect, test } from "vitest"
import { vi } from "vitest"
import { dispatchMessage } from "./helpers/fakeChrome"
import {
   $, card, earlyHideStyle, feedNotFoundNotice, frame, isHidden, loadContentScript, setSetting, shortVideosStyle, tick,
} from "./helpers/contentScript"

const ENABLED = "hushdoom_enabled_platforms"
const HIDE_SHORTS = "hushdoom_hide_short_videos"
const youtubeHome = `<div id="page"><div id="contents">feed</div></div>`
const feed = () => $("#contents")

afterEach(() => {
   vi.restoreAllMocks()
   vi.useRealTimers()
})

describe("hiding the feed", () => {
   test("hides the feed on an enabled site and shows the quote card in its place", async () => {
      await loadContentScript({ html: youtubeHome, local: { [ENABLED]: ["youtube"] } })
      expect(feed().style.display).toBe("none")
      expect(feed().hasAttribute("data-hushdoom-hidden-feed")).toBe(true)
      expect(card()).toBeTruthy()
      expect(card().nextElementSibling).toBe(feed())
   })

   test("does nothing on a site that is switched off", async () => {
      await loadContentScript({ html: youtubeHome, local: { [ENABLED]: [] } })
      expect(feed().style.display).toBe("")
      expect(card()).toBeNull()
   })

   test("does nothing on sites Hushdoom doesn't support", async () => {
      const chrome = await loadContentScript({ url: "https://example.com/", html: youtubeHome, local: { [ENABLED]: ["youtube"] } })
      expect(feed().style.display).toBe("")
      expect(chrome.storage.local.get).not.toHaveBeenCalled()
      expect(chrome.runtime.onMessage.addListener).not.toHaveBeenCalled()
   })

   test("hides the feed again when the site re-renders it, without reading storage again", async () => {
      const chrome = await loadContentScript({ html: youtubeHome, local: { [ENABLED]: ["youtube"] }, fakeTimers: true })
      $("#page").innerHTML = `<div id="contents">new feed</div>`
      await frame()
      expect(feed().textContent).toBe("new feed")
      expect(feed().style.display).toBe("none")
      expect(card()).toBeTruthy()
      const blockingReads = chrome.storage.local.get.mock.calls.filter(([keys]) => keys.includes(ENABLED))
      expect(blockingReads).toHaveLength(1)
   })

   test("settles after its own changes (no endless loop)", async () => {
      await loadContentScript({ html: youtubeHome, local: { [ENABLED]: ["youtube"] }, fakeTimers: true })
      await tick(1000) // THE QUOTE CARD MOUNTS ASYNCHRONOUSLY, WHICH CHANGES THE PAGE ONCE MORE
      const spy = vi.spyOn(document, "querySelector")
      await tick(1000)
      expect(spy.mock.calls.filter(([s]) => s === "#contents")).toHaveLength(0)
   })

   test("switching the site off shows the feed and stops watching the page", async () => {
      const chrome = await loadContentScript({ html: youtubeHome, local: { [ENABLED]: ["youtube"] }, fakeTimers: true })
      await setSetting(chrome, ENABLED, [])
      expect(feed().style.display).toBe("")
      expect(card().style.display).toBe("none")
      expect($("[data-hushdoom-hidden-feed]")).toBeNull()

      const spy = vi.spyOn(document, "querySelector")
      $("#page").insertAdjacentHTML("beforeend", "<p>more</p>")
      await frame()
      expect(spy.mock.calls.filter(([s]) => s === "#contents")).toHaveLength(0)
   })

   test("switching the site on from the settings page hides the feed without a reload", async () => {
      const chrome = await loadContentScript({ html: youtubeHome, local: { [ENABLED]: [] } })
      await setSetting(chrome, ENABLED, ["youtube"])
      expect(feed().style.display).toBe("none")
   })
})

describe("feed pages only", () => {
   test("never hides anything on a page that isn't a feed page", async () => {
      await loadContentScript({
         url: "https://www.youtube.com/watch?v=abc",
         html: `<div id="contents">comments</div>`,
         local: { [ENABLED]: ["youtube"] },
      })
      expect(feed().style.display).toBe("")
      expect(card()).toBeNull()
   })

   test("in-app navigation: restores the feed on a video page and hides it again on the way back", async () => {
      await loadContentScript({ html: youtubeHome, local: { [ENABLED]: ["youtube"] }, fakeTimers: true })
      const homeFeed = feed()

      history.pushState({}, "", "/watch?v=abc")
      $("#page").insertAdjacentHTML("beforeend", `<div id="watch"><div id="contents">comments</div></div>`)
      await frame()
      expect(homeFeed.style.display).toBe("")
      expect(card().style.display).toBe("none")
      expect($("#watch #contents").style.display).toBe("")

      history.pushState({}, "", "/")
      window.dispatchEvent(new PopStateEvent("popstate"))
      expect(homeFeed.style.display).toBe("none")
      expect(card().style.display).toBe("")
   })

   test("only restores elements Hushdoom hid itself", async () => {
      const chrome = await loadContentScript({
         html: `${youtubeHome}<div id="site-hidden" style="display:none">hidden by the site</div>`,
         local: { [ENABLED]: ["youtube"] },
      })
      await setSetting(chrome, ENABLED, [])
      expect($("#site-hidden").style.display).toBe("none")
   })
})

describe("hiding before the feed appears (document_start)", () => {
   test("a CSS rule hides the feed before the settings have loaded", async () => {
      await loadContentScript({ html: "", local: { [ENABLED]: ["youtube"] }, fakeTimers: true, settle: false })
      expect(earlyHideStyle().textContent).toBe("#contents:not(:has(input[type='password'])) { display: none !important; }")

      document.body.innerHTML = youtubeHome // THE PAGE PAINTS ITS FEED BEFORE SETTINGS ARRIVE
      expect(isHidden(feed())).toBe(true)

      await tick(10) // SETTINGS ARRIVE
      expect(feed().style.display).toBe("none")
      expect(earlyHideStyle()).toBeNull() // HANDED OVER TO THE INLINE STYLE, RULE REMOVED
   })

   test("the rule is removed as soon as the settings say the site is off", async () => {
      await loadContentScript({ html: youtubeHome, local: { [ENABLED]: [] }, fakeTimers: true, settle: false })
      expect(earlyHideStyle()).toBeTruthy()
      await tick(10)
      expect(earlyHideStyle()).toBeNull()
      expect(isHidden(feed())).toBe(false)
   })

   test("no rule is added on pages that aren't feed pages", async () => {
      await loadContentScript({ url: "https://www.youtube.com/watch?v=1", local: { [ENABLED]: ["youtube"] }, fakeTimers: true, settle: false })
      expect(earlyHideStyle()).toBeNull()
   })
})

describe("messages", () => {
   test("tells the popup and the keyboard shortcut which platform the tab is on", async () => {
      const chrome = await loadContentScript({ html: youtubeHome, local: { [ENABLED]: [] } })
      expect(dispatchMessage(chrome, { type: "hushdoom_get_page_info" })).toEqual({ platformId: "youtube" })
      expect(dispatchMessage(chrome, { type: "something_else" })).toBeUndefined()
   })

   test("counts one hidden feed per visit, not per re-render", async () => {
      const chrome = await loadContentScript({ html: youtubeHome, local: { [ENABLED]: ["youtube"] }, fakeTimers: true })
      const counted = () => chrome.runtime.sendMessage.mock.calls.filter(([m]) => m.type === "hushdoom_feed_hidden")
      expect(counted()).toEqual([[{ type: "hushdoom_feed_hidden", platformId: "youtube" }]])

      for (let i = 0; i < 3; i++) {
         $("#page").innerHTML = `<div id="contents">feed ${i}</div>`
         await frame()
      }
      expect(counted()).toHaveLength(1)

      history.pushState({}, "", "/watch?v=1")
      $("#page").insertAdjacentHTML("beforeend", "<p>video</p>")
      await frame()
      history.pushState({}, "", "/")
      window.dispatchEvent(new PopStateEvent("popstate"))
      expect(counted()).toHaveLength(2)
   })
})

describe('"Feed not found" notice', () => {
   const brokenPage = `<div id="page"><div id="new-markup">feed</div></div>`

   test("appears 8 seconds after reaching a feed page whose feed can't be found", async () => {
      await loadContentScript({ html: brokenPage, local: { [ENABLED]: ["youtube"] }, fakeTimers: true })
      await tick(7900)
      expect(feedNotFoundNotice()).toBeNull()
      await tick(200)
      expect(feedNotFoundNotice()).toBeTruthy()

      const link = feedNotFoundNotice().shadowRoot.querySelector("a")
      expect(link.textContent).toBe("Feed not found, report it")
      const url = new URL(link.href)
      expect(url.origin + url.pathname).toBe("https://github.com/Ismail-047/hushdoom/issues/new")
      expect(url.searchParams.get("title")).toBe("Feed not found on www.youtube.com")
      expect(url.searchParams.get("body")).toContain("- Feed selector: `#contents`")
      expect(url.searchParams.get("body")).toContain("- Hushdoom version: 1.0.2")
   })

   test("goes away when the feed appears", async () => {
      await loadContentScript({ html: brokenPage, local: { [ENABLED]: ["youtube"] }, fakeTimers: true })
      await tick(8100)
      $("#page").insertAdjacentHTML("beforeend", `<div id="contents">feed</div>`)
      await frame()
      expect(feedNotFoundNotice()).toBeNull()
      expect(feed().style.display).toBe("none")
   })

   test("stays dismissed until the page reloads", async () => {
      await loadContentScript({ html: brokenPage, local: { [ENABLED]: ["youtube"] }, fakeTimers: true })
      await tick(8100)
      feedNotFoundNotice().shadowRoot.querySelector("button").click()
      expect(feedNotFoundNotice()).toBeNull()
      $("#page").insertAdjacentHTML("beforeend", "<p>more</p>")
      await tick(9000)
      expect(feedNotFoundNotice()).toBeNull()
   })

   test("never appears when the site is off or on a non-feed page", async () => {
      await loadContentScript({ html: brokenPage, local: { [ENABLED]: [] }, fakeTimers: true })
      await tick(9000)
      expect(feedNotFoundNotice()).toBeNull()

      await loadContentScript({ url: "https://www.youtube.com/results", html: brokenPage, local: { [ENABLED]: ["youtube"] }, fakeTimers: true })
      await tick(9000)
      expect(feedNotFoundNotice()).toBeNull()
   })
})

describe("after an extension update", () => {
   test("an orphaned script removes all its listeners and stops watching the page", async () => {
      const chrome = await loadContentScript({ html: youtubeHome, local: { [ENABLED]: ["youtube"] }, fakeTimers: true })
      chrome.runtime.id = undefined // WHAT CHROME DOES TO OLD CONTENT SCRIPTS AFTER AN UPDATE
      $("#page").insertAdjacentHTML("beforeend", "<p>x</p>")
      await frame()
      expect(chrome.storage.onChanged._listeners.size).toBe(0)
      expect(chrome.runtime.onMessage._listeners.size).toBe(0)

      const spy = vi.spyOn(document, "querySelector")
      $("#page").insertAdjacentHTML("beforeend", "<p>y</p>")
      await frame()
      expect(spy.mock.calls.filter(([s]) => s === "#contents")).toHaveLength(0)
   })
})

describe("Shorts and Reels", () => {
   const youtubeSearch = `
      <ytd-reel-shelf-renderer id="shelf">Shorts shelf</ytd-reel-shelf-renderer>
      <ytd-video-renderer id="short"><a href="/shorts/abc123">a short</a></ytd-video-renderer>
      <ytd-video-renderer id="video"><a href="/watch?v=xyz">a normal video</a></ytd-video-renderer>
      <ytd-guide-entry-renderer id="guide-shorts"><a href="/shorts/" title="Shorts">Shorts</a></ytd-guide-entry-renderer>
      <ytd-guide-entry-renderer id="guide-home"><a href="/" title="Home">Home</a></ytd-guide-entry-renderer>`

   test("hides Shorts shelves, single Shorts and the menu entry on every page, not just the feed", async () => {
      await loadContentScript({
         url: "https://www.youtube.com/results?search_query=cats",
         html: youtubeSearch,
         local: { [ENABLED]: ["youtube"], [HIDE_SHORTS]: true },
      })
      expect(shortVideosStyle()).toBeTruthy()
      expect(isHidden($("#shelf"))).toBe(true)
      expect(isHidden($("#short"))).toBe(true)
      expect(isHidden($("#guide-shorts"))).toBe(true)
      expect(isHidden($("#video"))).toBe(false)
      expect(isHidden($("#guide-home"))).toBe(false)
   })

   test("follows the setting and the site switch live", async () => {
      const chrome = await loadContentScript({
         url: "https://www.youtube.com/results?search_query=cats",
         html: youtubeSearch,
         local: { [ENABLED]: ["youtube"], [HIDE_SHORTS]: true },
      })
      await setSetting(chrome, HIDE_SHORTS, false)
      expect(shortVideosStyle()).toBeNull()
      expect(isHidden($("#shelf"))).toBe(false)

      await setSetting(chrome, HIDE_SHORTS, true)
      expect(isHidden($("#shelf"))).toBe(true)
      await setSetting(chrome, ENABLED, [])
      expect(isHidden($("#shelf"))).toBe(false)
   })

   test("off by default", async () => {
      await loadContentScript({ url: "https://www.youtube.com/results", html: youtubeSearch, local: { [ENABLED]: ["youtube"] } })
      expect(shortVideosStyle()).toBeNull()
   })

   test("opens a YouTube Short in the normal player", async () => {
      const replace = vi.spyOn(Object.getPrototypeOf(window.location), "replace").mockImplementation(() => {})
      await loadContentScript({
         url: "https://www.youtube.com/shorts/abc123",
         local: { [ENABLED]: ["youtube"], [HIDE_SHORTS]: true },
         fakeTimers: true,
      })
      expect(replace).toHaveBeenCalledWith("/watch?v=abc123")

      // SHORTS OPENED BY IN-APP NAVIGATION ARE REDIRECTED TOO
      await setSetting(globalThis.chrome, HIDE_SHORTS, true)
      expect(replace).toHaveBeenCalledTimes(1) // AND ONLY ONCE WHILE THE REDIRECT IS UNDER WAY
   })

   test("leaves Shorts alone when the setting is off", async () => {
      const replace = vi.spyOn(Object.getPrototypeOf(window.location), "replace").mockImplementation(() => {})
      await loadContentScript({ url: "https://www.youtube.com/shorts/abc123", local: { [ENABLED]: ["youtube"] } })
      expect(replace).not.toHaveBeenCalled()
   })

   test("Instagram: hides the Reels menu link but leaves profile pages alone", async () => {
      await loadContentScript({
         url: "https://www.instagram.com/someuser/",
         html: `<nav><a id="home" href="/">Home</a><a id="reels" href="/reels/">Reels</a></nav>
                <main><a id="post" href="/reel/ABC/">a reel post on a profile</a></main>`,
         local: { [ENABLED]: ["instagram"], [HIDE_SHORTS]: true },
      })
      expect(isHidden($("#reels"))).toBe(true)
      expect(isHidden($("#home"))).toBe(false)
      expect(isHidden($("#post"))).toBe(false)
      expect(isHidden($("main"))).toBe(false)
   })
})

describe("sign-in and landing pages at a feed address", () => {
   const facebookLogin = `<div role="main"><form id="login_form"><input name="email"><input type="password" name="pass"></form></div>`
   const facebookFeed = `<div role="main"><article>post</article></div>`
   const main = () => $("[role=main]")

   test("Facebook signed out: the login form is not hidden, and no 'feed not found' notice", async () => {
      await loadContentScript({ url: "https://www.facebook.com/", html: facebookLogin, local: { [ENABLED]: ["facebook"] }, fakeTimers: true })
      expect(main().style.display).toBe("")
      expect(isHidden(main())).toBe(false)
      expect(card()).toBeNull()
      await tick(9000)
      expect(feedNotFoundNotice()).toBeNull()
   })

   test("Facebook signed in: the feed is still hidden", async () => {
      await loadContentScript({ url: "https://www.facebook.com/", html: facebookFeed, local: { [ENABLED]: ["facebook"] } })
      expect(main().style.display).toBe("none")
      expect(card()).toBeTruthy()
   })

   test("a sign-in form that appears later brings the page back", async () => {
      await loadContentScript({ url: "https://www.facebook.com/", html: facebookFeed, local: { [ENABLED]: ["facebook"] }, fakeTimers: true })
      expect(main().style.display).toBe("none")
      main().insertAdjacentHTML("beforeend", `<input type="password">`) // e.g. "SESSION EXPIRED, LOG IN AGAIN"
      await frame()
      expect(main().style.display).toBe("")
      expect(card().style.display).toBe("none")
   })

   test("Pinterest signed out: the landing page is not hidden", async () => {
      await loadContentScript({
         url: "https://www.pinterest.com/",
         html: `<div data-test-id="unauth-header">Log in</div><div id="mweb-unauth-container" role="main">Landing</div>`,
         local: { [ENABLED]: ["pinterest"] },
      })
      expect(main().style.display).toBe("")
      expect(card()).toBeNull()
   })

   test("the early CSS rule leaves sign-in pages alone", async () => {
      await loadContentScript({ url: "https://www.facebook.com/", local: { [ENABLED]: ["facebook"] }, fakeTimers: true, settle: false })
      document.body.innerHTML = facebookLogin
      expect(isHidden(main())).toBe(false)
      document.body.innerHTML = facebookFeed
      expect(isHidden(main())).toBe(true)
   })
})
