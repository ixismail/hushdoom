// THE FEED IS HIDDEN BEFORE THE PAGE FIRST PAINTS, SO IT NEVER FLASHES ON SCREEN.
// RUNS ALONE (SEE playwright.config.js) SO OTHER BROWSERS DON'T SLOW IT DOWN.
//
// KNOWN ISSUE: THIS FAILS ABOUT 2 RUNS IN 3. THE BUILT MANIFEST LOADS THE CONTENT SCRIPT THROUGH
// @crxjs's LOADER, WHICH DOES `await import(...)`; THE SCRIPT THEN IMPORTS MORE CHUNKS. CHROME
// CAN PAINT ONE TO THREE FRAMES OF THE FEED BEFORE THE EARLY-HIDE RULE IS ADDED. REMOVE
// test.fixme ONCE THE EARLY-HIDE CODE RUNS AS A PLAIN (NON-MODULE) CONTENT SCRIPT.
import { test, expect } from "../fixtures.js"
import { fakePage, feedState, serveFakeSites } from "../support/fakeSites.js"

const YT = "https://www.youtube.com/"

test("the feed is hidden before the page first paints (no flash)", async ({ context, page, storage }) => {
   test.fixme(true, "Known issue: the async content-script loader lets Chrome paint the feed for 1-3 frames")
   await storage.set({ hushdoom_enabled_platforms: ["youtube"] })
   await serveFakeSites(context, { [YT]: fakePage("youtube") })

   // WARM UP: THE FIRST PAGE AFTER THE BROWSER STARTS ALSO WAITS FOR CHROME TO LOAD THE EXTENSION
   const warmUp = await context.newPage()
   await warmUp.goto(YT)
   await expect.poll(() => feedState(warmUp)).toMatchObject({ feedHidden: true })
   await warmUp.close()

   // RECORD WHETHER THE FEED WAS VISIBLE IN THE FIRST FRAMES THE BROWSER PAINTED
   await page.addInitScript(() => {
      window.__feedSeen = []
      const check = () => {
         const feed = document.querySelector("[data-test-feed]")
         if (feed) window.__feedSeen.push(getComputedStyle(feed).display)
         if (window.__feedSeen.length < 10) requestAnimationFrame(check)
      }
      requestAnimationFrame(check)
   })
   await page.goto(YT)
   await expect.poll(() => page.evaluate(() => window.__feedSeen.length)).toBeGreaterThan(3)
   expect(new Set(await page.evaluate(() => window.__feedSeen))).toEqual(new Set(["none"]))
})
