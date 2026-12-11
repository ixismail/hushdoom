// WEEKLY CHECK AGAINST THE REAL SITES: DOES EACH PLATFORM'S FEED SELECTOR STILL FIND THE FEED,
// AND DOES THE EXTENSION HIDE IT? SITES CHANGE THEIR PAGES WITHOUT WARNING; THIS CATCHES IT
// BEFORE USERS DO.
//
// OUTCOMES PER SITE:
// - PASS: THE SELECTOR MATCHED, THE FEED IS HIDDEN AND THE QUOTE CARD IS THERE
// - FAIL: THE FEED PAGE LOADED (NO LOGIN WALL, OR SIGNED IN) BUT THE SELECTOR MATCHED NOTHING,
//         OR IT MATCHED BUT THE FEED WASN'T HIDDEN
// - SKIP: THE SITE NEEDS A SIGNED-IN SESSION (NONE CONFIGURED) OR BLOCKED THE AUTOMATED BROWSER.
//         THE REASON IS IN THE REPORT, SO A SKIP IS NEVER MISTAKEN FOR A PASS.
import { test, expect } from "../fixtures.js"
import { FEED_SELECTORS, HOST_TO_ID, isFeedPage } from "../../src/constants/feeds.js"
import { LIVE_SITES, authStateFor } from "./sites.js"

const FEED_WAIT_MS = 20_000

// COOKIE BANNERS (EU VISITORS) COVER THE PAGE ON SOME SITES; DECLINE THEM WHERE POSSIBLE
const CONSENT_BUTTONS = /^(reject all|decline optional cookies|only allow essential cookies|reject optional cookies|necessary cookies only|accept all)$/i

async function dismissConsent(page) {
   for (const frame of page.frames()) {
      const button = frame.getByRole("button", { name: CONSENT_BUTTONS }).first()
      if (await button.isVisible().catch(() => false)) {
         await button.click().catch(() => {})
         await page.waitForLoadState("domcontentloaded").catch(() => {})
         return true
      }
   }
   return false
}

async function applyAuth(context, state) {
   if (state.cookies?.length) await context.addCookies(state.cookies)
   for (const { origin, localStorage = [] } of state.origins ?? []) {
      await context.addInitScript(({ origin, entries }) => {
         if (location.origin !== origin) return
         for (const { name, value } of entries) window.localStorage.setItem(name, value)
      }, { origin, entries: localStorage })
   }
}

// WHAT THE PAGE LOOKS LIKE RIGHT NOW, FROM THE EXTENSION'S POINT OF VIEW
const inspect = (page, selector) => page.evaluate((sel) => {
   const feed = document.querySelector(sel)
   return {
      url: location.href,
      title: document.title,
      feedFound: !!feed,
      feedHidden: feed ? getComputedStyle(feed).display === "none" : null,
      card: !!document.querySelector("[data-hushdoom-extension-link]"),
      notFoundNotice: !!document.getElementById("hushdoom-feed-not-found"),
      // A PASSWORD FIELD COUNTS EVEN IF HIDDEN: THE EXTENSION MAY HAVE HIDDEN THE FORM ITSELF
      loginWall: !!document.querySelector("input[type=password]")
         || /\/(login|signin|sign-in|signup|accounts\/login|i\/flow\/login|auth)\b/i.test(location.pathname)
         || /log ?in or sign ?up|sign in to|log in to/i.test(document.title),
      captcha: !!document.querySelector("iframe[src*='captcha'], iframe[src*='challenges.cloudflare.com'], #challenge-form")
         || /js_challenge|captcha|challenge=/i.test(location.search)
         || /just a moment|access denied|blocked|are you a robot|verify you are human/i.test(document.title),
   }
}, selector)

for (const site of LIVE_SITES) {
   const selector = FEED_SELECTORS[site.id]

   test(`${site.name}: the feed selector still finds and hides the feed`, {
      tag: site.critical ? ["@live", "@critical"] : ["@live"],
      annotation: [{ type: "selector", description: selector }, { type: "url", description: site.url }],
   }, async ({ context, page, storage }, testInfo) => {
      const auth = authStateFor(site.id)
      const signInHint = `set E2E_AUTH_${site.id.toUpperCase()} to check it signed in`
      testInfo.annotations.push({ type: "session", description: auth ? "signed in" : "signed out" })
      test.skip(!auth && !site.publicFeed, `${site.name} only shows its feed when signed in; ${signInHint}`)

      if (auth) await applyAuth(context, auth)
      await storage.set({ hushdoom_enabled_platforms: [site.id] })

      // A NETWORK ERROR OR AN ERROR STATUS WITH NO PAGE MEANS THE SITE TURNED THE BROWSER AWAY
      const open = () => page.goto(site.url, { waitUntil: "domcontentloaded", timeout: 45_000 })
      let response
      try {
         response = await open()
      } catch (error) {
         const reason = /net::ERR_[A-Z_]+/.exec(error.message)?.[0]
         if (!reason) throw error
         test.skip(true, `${site.name} couldn't be loaded (${reason}): blocked or unreachable from this network`)
      }
      const status = response?.status() ?? 0
      if (await dismissConsent(page)) await open()

      // WAIT FOR THE FEED, A LOGIN WALL OR A BLOCK PAGE, WHICHEVER COMES FIRST
      let state
      const deadline = Date.now() + FEED_WAIT_MS
      do {
         await page.waitForTimeout(1000)
         state = await inspect(page, selector).catch(() => null) // THE PAGE MAY BE NAVIGATING
      } while ((!state || (!state.feedFound && !state.loginWall && !state.captcha)) && Date.now() < deadline)
      state ??= await inspect(page, selector)

      await testInfo.attach("page.png", { body: await page.screenshot(), contentType: "image/png" })
      await testInfo.attach("state.json", { body: JSON.stringify({ status, ...state }, null, 2), contentType: "application/json" })

      const finalUrl = new URL(state.url)
      const stillOnFeedPage = HOST_TO_ID[finalUrl.hostname] === site.id && isFeedPage(site.id, finalUrl.pathname)

      if (status === 403 || status === 429 || state.captcha) {
         test.skip(true, `${site.name} blocked the automated browser (HTTP ${status}, "${state.title}"), so the selector couldn't be checked`)
      }
      if (state.loginWall && !auth) {
         test.skip(true, `${site.name} showed a login page instead of its feed; ${signInHint}`)
      }

      if (state.feedFound) {
         expect(state.feedHidden, `${site.name}: "${selector}" matched, but the feed wasn't hidden`).toBe(true)
         expect(state.card, `${site.name}: the feed was hidden, but the quote card wasn't added`).toBe(true)
         return
      }

      // NOTHING MATCHED. A REDIRECT AWAY FROM THE FEED MEANS WE COULDN'T CHECK; OTHERWISE IT'S BROKEN.
      if (!auth && !stillOnFeedPage) {
         // "/@someone/..." PATHS NAME REAL PEOPLE; KEEP THEM OUT OF REPORTS AND ISSUES
         const path = finalUrl.pathname.replace(/\/@[^/]+/g, "/@…").replace(/\/[\w-]{20,}/g, "/…")
         test.skip(true, `${site.name} sent the signed-out browser to ${finalUrl.hostname}${path} instead of its feed page; ${signInHint}`)
      }

      expect(stillOnFeedPage, `${site.name}: signed in, but ended on ${finalUrl.origin}${finalUrl.pathname} instead of the feed (has the session expired?)`).toBe(true)
      expect(state.feedFound, `${site.name}: the feed selector "${selector}" matched nothing on ${finalUrl.origin}${finalUrl.pathname}. `
         + "The site has probably changed its page structure; update FEED_SELECTORS in src/constants/feeds.js.").toBe(true)
   })
}
