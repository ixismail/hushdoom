// EVERY PLATFORM, IN REAL CHROMIUM WITH THE BUILT EXTENSION: THE FEED IS HIDDEN ON ITS FEED PAGE,
// LEFT ALONE ON OTHER PAGES, AND COMES BACK WHEN THE SITE IS SWITCHED OFF.
import { test, expect } from "../fixtures.js"
import { SITES, fakePage, feedState, isFeedUrl, platformOf, serveFakeSites } from "../support/fakeSites.js"

const ENABLED = "hushdoom_enabled_platforms"

for (const [platformId, { feed, other }] of Object.entries(SITES)) {
   test.describe(platformId, () => {
      test.beforeEach(async ({ context, storage }) => {
         await storage.set({ [ENABLED]: [platformId] })
         await serveFakeSites(context, { [feed]: fakePage(platformId), [other]: fakePage(platformId) })
      })

      test("hides the feed on the feed page and shows the quote card", async ({ page }) => {
         expect(platformOf(feed)).toBe(platformId)
         expect(isFeedUrl(feed)).toBe(true)
         await page.goto(feed)
         await expect.poll(() => feedState(page)).toMatchObject({ feedFound: true, feedHidden: true, card: true, cardVisible: true, notice: false })
         await expect(page.locator("#test-header")).toBeVisible() // ONLY THE FEED IS HIDDEN
         await expect(page.locator("#test-sidebar")).toBeVisible()
      })

      test("leaves pages without a feed alone", async ({ page }) => {
         expect(isFeedUrl(other)).toBe(false)
         await page.goto(other)
         await page.waitForTimeout(500) // NO EARLY-HIDE RULE ON NON-FEED PAGES, SO NOTHING TO WAIT FOR
         await expect(page.locator("style[data-hushdoom-early-hide]")).toHaveCount(0)
         expect(await feedState(page)).toMatchObject({ feedHidden: false, card: false })
      })

      test("shows the feed again when the site is switched off", async ({ page, storage }) => {
         await page.goto(feed)
         await expect.poll(() => feedState(page)).toMatchObject({ feedHidden: true })
         await storage.set({ [ENABLED]: [] })
         await expect.poll(() => feedState(page)).toMatchObject({ feedHidden: false, cardVisible: false })
      })
   })
}
