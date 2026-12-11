// THE FEED IS HIDDEN BEFORE THE PAGE FIRST PAINTS, SO IT NEVER FLASHES ON SCREEN.
// RUNS ALONE (SEE playwright.config.js) SO OTHER BROWSERS DON'T SLOW IT DOWN.
//
// THIS PASSES BECAUSE assets/early-hide.js (src/scripts/earlyHide.js) RUNS AS A PLAIN CONTENT
// SCRIPT BEFORE THE MODULE LOADER. IF IT FAILS, CHECK THE BUILT manifest.json STILL LISTS IT FIRST.
import { test, expect } from "../fixtures.js"
import { fakePage, feedState, serveFakeSites } from "../support/fakeSites.js"

const YT = "https://www.youtube.com/"

test("the feed is hidden before the page first paints (no flash)", async ({ context, page, storage }) => {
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
