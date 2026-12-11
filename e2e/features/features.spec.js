// THE OTHER FEATURES, END TO END: SETTINGS PAGE, SNOOZE, SCHEDULE, EARLY HIDING, IN-APP
// NAVIGATION, "FEED NOT FOUND", THE CARD'S LINK AND THEME, SHORTS AND REELS, STATS, POPUP
import { test, expect } from "../fixtures.js"
import { elementFor, fakePage, feedState, serveFakeSites } from "../support/fakeSites.js"

const ENABLED = "hushdoom_enabled_platforms"
const YT = "https://www.youtube.com/"

test.describe("settings page", () => {
   test("switching a site on in the settings hides its feed in an open tab, without a reload", async ({ context, extensionId, page }) => {
      await serveFakeSites(context, { [YT]: fakePage("youtube") })
      await page.goto(YT)
      // SETTINGS LOADED (THE EARLY-HIDE RULE IS GONE) AND THE SITE IS OFF, SO THE FEED SHOWS
      await expect(page.locator("style[data-hushdoom-early-hide]")).toHaveCount(0)
      expect(await feedState(page)).toMatchObject({ feedHidden: false })

      const settings = await context.newPage()
      await settings.goto(`chrome-extension://${extensionId}/index.html`)
      const youtubeCard = settings.locator("div.group").filter({ hasText: "YouTube" }).first()
      await youtubeCard.locator("button.w-11").click()

      await expect.poll(() => feedState(page)).toMatchObject({ feedHidden: true, card: true })
   })

   test("the popup opens and links to the settings page", async ({ context, extensionId, page }) => {
      await page.goto(`chrome-extension://${extensionId}/popup.html`)
      await expect(page.getByText("Hushdoom", { exact: true })).toBeVisible()
      // OPENED AS A TAB, THE POPUP'S "CURRENT TAB" IS ITSELF, WHICH ISN'T A SUPPORTED SITE
      await expect(page.getByText("Hushdoom isn't active on this page.")).toBeVisible()
      await expect(page.getByText(/Today: 0 feeds hidden/)).toBeVisible()

      const opened = context.waitForEvent("page")
      await page.getByRole("button", { name: "Open settings" }).click()
      expect((await opened).url()).toBe(`chrome-extension://${extensionId}/index.html`)
   })
})

test.describe("snooze and schedule", () => {
   test.beforeEach(async ({ context, storage }) => {
      await storage.set({ [ENABLED]: ["youtube"] })
      await serveFakeSites(context, { [YT]: fakePage("youtube") })
   })

   test("a snooze shows the feed until it ends, then hides it again by itself", async ({ page, storage }) => {
      await page.goto(YT)
      await expect.poll(() => feedState(page)).toMatchObject({ feedHidden: true })

      await storage.set({ hushdoom_snoozed_platforms: [{ platformId: "youtube", until: Date.now() + 3000 }] })
      await expect.poll(() => feedState(page)).toMatchObject({ feedHidden: false })
      await expect.poll(() => feedState(page), { timeout: 8000 }).toMatchObject({ feedHidden: true })
   })

   test("outside the schedule the feed stays visible", async ({ page, storage }) => {
      const otherDay = (new Date().getDay() + 3) % 7
      await storage.set({ hushdoom_schedule: { enabled: true, days: [otherDay], start: "00:00", end: "00:00" } })
      await page.goto(YT)
      await expect(page.locator("style[data-hushdoom-early-hide]")).toHaveCount(0)
      expect(await feedState(page)).toMatchObject({ feedHidden: false, card: false })

      await storage.set({ hushdoom_schedule: { enabled: false, days: [], start: "09:00", end: "17:00" } })
      await expect.poll(() => feedState(page)).toMatchObject({ feedHidden: true })
   })
})

test.describe("on the page", () => {
   test.beforeEach(async ({ storage }) => {
      await storage.set({ [ENABLED]: ["youtube"] })
   })

   test("in-app navigation: the feed comes back on a video page and is hidden again on the way home", async ({ context, page }) => {
      await serveFakeSites(context, { [YT]: fakePage("youtube") })
      await page.goto(YT)
      await expect.poll(() => feedState(page)).toMatchObject({ feedHidden: true })

      await page.evaluate(() => history.pushState({}, "", "/watch?v=abc"))
      await page.evaluate(() => document.body.append(document.createElement("p"))) // THE SITE RE-RENDERS
      await expect.poll(() => feedState(page)).toMatchObject({ feedHidden: false, cardVisible: false })

      await page.goBack()
      await expect.poll(() => feedState(page)).toMatchObject({ feedHidden: true, cardVisible: true })
   })

   test('"Feed not found, report it" appears when the feed is missing, with a prefilled issue', async ({ context, page }) => {
      await serveFakeSites(context, { [YT]: fakePage("youtube", { withFeed: false }) })
      await page.goto(YT)
      const link = page.locator("#hushdoom-feed-not-found").getByRole("link") // PLAYWRIGHT PIERCES THE SHADOW ROOT
      await expect(link).toHaveText("Feed not found, report it", { timeout: 15_000 })
      const href = new URL(await link.getAttribute("href"))
      expect(href.pathname).toBe("/Ismail-047/hushdoom/issues/new")
      expect(href.searchParams.get("title")).toBe("Feed not found on www.youtube.com")

      await page.locator("#hushdoom-feed-not-found").getByRole("button", { name: "Dismiss" }).click()
      await expect(page.locator("#hushdoom-feed-not-found")).toHaveCount(0)
   })

   test("the card's link opens the settings page", async ({ context, extensionId, page }) => {
      await serveFakeSites(context, { [YT]: fakePage("youtube") })
      await page.goto(YT)
      const opened = context.waitForEvent("page")
      await page.getByText("Hushdoom | Feeds Blocker - Open extension").click()
      expect((await opened).url()).toBe(`chrome-extension://${extensionId}/index.html`)
   })

   test("the card shows a quote and matches a dark page", async ({ context, page, storage }) => {
      await storage.syncSet({ hushdoom_custom_quotes_count: 1, hushdoom_custom_quotes_0: [{ text: "Only mine", author: "Me" }] })
      await storage.set({ hushdoom_use_builtin_quotes: false })
      await serveFakeSites(context, { [YT]: fakePage("youtube", { background: "#0f0f0f" }) })
      await page.goto(YT)
      const quote = page.getByText('"Only mine"')
      await expect(quote).toBeVisible()
      await expect(quote).toHaveCSS("color", "rgb(250, 250, 250)")
   })

   test("each visit to a feed adds one to the time-saved counter", async ({ context, page, storage }) => {
      await serveFakeSites(context, { [YT]: fakePage("youtube") })
      await page.goto(YT)
      await expect.poll(() => feedState(page)).toMatchObject({ feedHidden: true })
      await page.evaluate(() => document.body.append(document.createElement("p"))) // RE-RENDERS DON'T COUNT
      await page.reload()
      await expect.poll(async () => {
         const stats = await storage.get("hushdoom_stats")
         return Object.values(stats?.days ?? {}).flatMap(Object.values).reduce((a, b) => a + b, 0)
      }).toBe(2)
   })
})

test.describe("Shorts and Reels", () => {
   test.beforeEach(async ({ storage }) => {
      await storage.set({ [ENABLED]: ["youtube", "instagram"], hushdoom_hide_short_videos: true })
   })

   test("YouTube: Shorts shelves and the menu entry are hidden on any page; normal videos stay", async ({ context, page }) => {
      const results = "https://www.youtube.com/results"
      await serveFakeSites(context, {
         [results]: fakePage("youtube", {
            withFeed: false,
            body: `${elementFor("ytd-reel-shelf-renderer", "Shorts shelf", 'id="shelf"')}
                   <ytd-video-renderer id="short"><a href="/shorts/abc123">a short</a></ytd-video-renderer>
                   <ytd-video-renderer id="video"><a href="/watch?v=xyz">a normal video</a></ytd-video-renderer>`,
         }),
      })
      await page.goto(`${results}?search_query=cats`)
      await expect(page.locator("#shelf")).toBeHidden()
      await expect(page.locator("#short")).toBeHidden()
      await expect(page.locator("#video")).toBeVisible()
   })

   test("YouTube: a Short opens in the normal player", async ({ context, page }) => {
      await serveFakeSites(context, {
         "https://www.youtube.com/shorts/abc123": fakePage("youtube", { withFeed: false }),
         "https://www.youtube.com/watch": fakePage("youtube", { withFeed: false, body: "<p>normal player</p>" }),
      })
      await page.goto("https://www.youtube.com/shorts/abc123")
      await expect(page).toHaveURL("https://www.youtube.com/watch?v=abc123")
   })

   test("Instagram: the Reels menu link is hidden", async ({ context, page }) => {
      const profile = "https://www.instagram.com/someuser/"
      await serveFakeSites(context, {
         [profile]: fakePage("instagram", { withFeed: false, body: '<nav><a id="home" href="/">Home</a><a id="reels" href="/reels/">Reels</a></nav>' }),
      })
      await page.goto(profile)
      await expect(page.locator("#reels")).toBeHidden()
      await expect(page.locator("#home")).toBeVisible()
   })
})

test.describe("sign-in and landing pages at a feed address", () => {
   test("Facebook signed out: the login form stays visible; signed in, the feed is hidden", async ({ context, page, storage }) => {
      await storage.set({ [ENABLED]: ["facebook"] })
      let signedIn = false
      await serveFakeSites(context, {
         "https://www.facebook.com/": () => signedIn
            ? fakePage("facebook")
            : fakePage("facebook", { withFeed: false, body: `<div role="main" id="login-page"><form id="login_form"><input name="email"><input type="password" name="pass"><button>Log in</button></form></div>` }),
      })
      await page.goto("https://www.facebook.com/")
      await expect(page.locator("style[data-hushdoom-early-hide]")).toHaveCount(0)
      await expect(page.locator("#login-page input[type=password]")).toBeVisible()
      await page.waitForTimeout(9000) // LONGER THAN THE "FEED NOT FOUND" DELAY
      await expect(page.locator("#hushdoom-feed-not-found")).toHaveCount(0)
      await expect(page.locator("[data-hushdoom-extension-link]")).toHaveCount(0)

      signedIn = true
      await page.reload()
      await expect.poll(() => feedState(page)).toMatchObject({ feedHidden: true, card: true })
   })

   test("Pinterest signed out: the landing page stays visible", async ({ context, page, storage }) => {
      await storage.set({ [ENABLED]: ["pinterest"] })
      await serveFakeSites(context, {
         "https://www.pinterest.com/": fakePage("pinterest", {
            withFeed: false,
            body: `<div data-test-id="unauth-header">Log in</div><div id="mweb-unauth-container" role="main">Landing page</div>`,
         }),
      })
      await page.goto("https://www.pinterest.com/")
      await expect(page.locator("style[data-hushdoom-early-hide]")).toHaveCount(0)
      await expect(page.getByText("Landing page")).toBeVisible()
   })
})
