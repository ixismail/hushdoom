import {
   EARLY_HIDE_STYLE_ATTR, FEED_SELECTORS, HOST_TO_ID, SHORT_VIDEO_SELECTORS, getEarlyHideRule, getShortsRedirect, isFeedPage, isSignedOutPage,
} from "../constants/feeds"
import { isPageDark } from "../utils/pageTheme"
import { isWithinSchedule, msUntilScheduleChange } from "../utils/schedule"

// REACT AND THE QUOTE CARD ARE IMPORTED LAZILY (SEE mountCard) SO THIS SCRIPT CAN START
// AT document_start WITHOUT WAITING FOR THE REACT BUNDLE TO LOAD
import {
   EXTENSION_LINK_ATTR,
   EXTENSION_GITHUB_ISSUES_URL,
   GET_PAGE_INFO_MESSAGE,
   FEED_HIDDEN_MESSAGE,
   ENABLED_PLATFORMS_STORAGE_KEY,
   SNOOZED_PLATFORMS_STORAGE_KEY,
   SCHEDULE_STORAGE_KEY,
   HIDE_SHORT_VIDEOS_STORAGE_KEY,
} from "../constants/constants"

// THE CONTENT SCRIPT IS EVENT-DRIVEN INSTEAD OF POLLING:
// - SETTINGS ARE READ ONCE, THEN KEPT UP TO DATE WITH chrome.storage.onChanged
// - WHILE THE SITE IS ACTIVE, A MutationObserver RE-HIDES THE FEED WHEN THE PAGE RE-RENDERS IT
// - A SINGLE TIMER RE-CHECKS WHEN THIS SITE'S SNOOZE ENDS, AND ANOTHER WHEN THE SCHEDULE STARTS OR ENDS
// THE FEED IS ONLY HIDDEN ON FEED PAGES (FEED_PAGES), NEVER ON PROFILES, SEARCH OR MESSAGES.
// ON A FEED PAGE, A CSS RULE HIDES THE FEED FROM THE VERY START OF THE PAGE LOAD, SO IT NEVER FLASHES.
// IN THE BUILT EXTENSION earlyHide.js ADDS THAT RULE FIRST; addEarlyHideStyle IS THE FALLBACK (e.g. IN DEV).

const HIDDEN_FEED_ATTR = "data-hushdoom-hidden-feed"
const SHORT_VIDEOS_STYLE_ATTR = "data-hushdoom-short-videos"

const platformId = HOST_TO_ID[window.location.hostname]
const feedSelector = platformId ? FEED_SELECTORS[platformId] : null

let enabledPlatforms = []
let snoozedPlatforms = []
let schedule = null // null = NO SCHEDULE: HIDE AT ALL TIMES
let hideShortVideos = false
let redirecting = false
let isHidingFeed = false

let observer = null
let snoozeTimer = null
let scheduleTimer = null
let frameRequested = false

// "FEED NOT FOUND" NOTICE: SHOWN WHEN THE SELECTOR STILL MATCHES NOTHING SOME TIME AFTER
// REACHING A FEED PAGE, USUALLY BECAUSE THE SITE CHANGED ITS PAGE STRUCTURE
const FEED_NOT_FOUND_ID = "hushdoom-feed-not-found"
const FEED_NOT_FOUND_DELAY_MS = 8000
let feedNotFoundTimer = null
let feedNotFoundDismissed = false

const isExtensionAlive = () => !!chrome.runtime?.id

function getOrCreateExtensionLink(feed) {

   const existing = document.querySelector(`[${EXTENSION_LINK_ATTR}]`)
   if (existing) return existing

   const container = document.createElement("div")
   container.setAttribute(EXTENSION_LINK_ATTR, "")
   feed.parentNode.insertBefore(container, feed)

   mountCard(container)

   return container
}

// LOAD REACT AND THE QUOTE CARD ONLY WHEN THE CARD IS NEEDED
async function mountCard(container) {
   try {
      const [{ createElement }, { createRoot }, { default: BlockedPageContent }] = await Promise.all([
         import("react"),
         import("react-dom/client"),
         import("../components/BlockedPageContent"),
      ])
      if (!isExtensionAlive()) return
      createRoot(container).render(createElement(BlockedPageContent))
   } catch {
      // THE EXTENSION WAS UPDATED OR REMOVED WHILE LOADING; THE FEED STAYS HIDDEN WITHOUT THE CARD
   }
}

// A CSS RULE THAT HIDES EVERY MATCH OF THE FEED SELECTOR AS SOON AS IT IS PARSED.
// IT IS ONLY NEEDED UNTIL THE FEED ELEMENT IS FOUND AND HIDDEN DIRECTLY: AFTER THAT IT IS
// REMOVED, SO BROAD SELECTORS CAN'T KEEP OTHER ELEMENTS HIDDEN.
function addEarlyHideStyle() {
   if (document.querySelector(`style[${EARLY_HIDE_STYLE_ATTR}]`)) return
   const root = document.head || document.documentElement
   if (!root) return

   const style = document.createElement("style")
   style.setAttribute(EARLY_HIDE_STYLE_ATTR, "")
   style.textContent = getEarlyHideRule(platformId)
   root.appendChild(style)
}

function removeEarlyHideStyle() {
   document.querySelector(`style[${EARLY_HIDE_STYLE_ATTR}]`)?.remove()
}

// THE END TIME OF THIS SITE'S ACTIVE SNOOZE, OR 0 IF IT ISN'T SNOOZED
function getSnoozeEnd() {
   const now = Date.now()
   return snoozedPlatforms
      .filter((p) => p.platformId === platformId && p.until > now)
      .reduce((latest, p) => Math.max(latest, p.until), 0)
}

// THE SITE IS SWITCHED ON, NOT SNOOZED, AND INSIDE THE SCHEDULE (THE FEED IS HIDDEN WHEN ON A FEED PAGE)
function isSiteActive() {
   return enabledPlatforms.includes(platformId) && getSnoozeEnd() === 0 && isWithinSchedule(schedule)
}

// HIDE THE FEED. RETURNS "hidden", "missing" (NOT ON THE PAGE YET, OR THE SELECTOR IS BROKEN)
// OR "signed-out" (A SIGN-IN OR LANDING PAGE AT THE FEED'S ADDRESS, WHICH STAYS VISIBLE)
function hideFeed() {
   const feed = document.querySelector(feedSelector)
   if (isSignedOutPage(platformId, feed)) {
      showFeed()
      return "signed-out"
   }
   if (!feed) return "missing"

   // MARK WHAT WE HIDE, SO ONLY THAT IS RESTORED LATER
   if (!feed.hasAttribute(HIDDEN_FEED_ATTR)) feed.setAttribute(HIDDEN_FEED_ATTR, "")
   if (feed.style.display !== "none") feed.style.display = "none"

   // COUNT ONE HIDDEN FEED PER VISIT TO A FEED PAGE (NOT EVERY TIME THE SITE RE-RENDERS IT)
   if (!isHidingFeed) {
      chrome.runtime.sendMessage({ type: FEED_HIDDEN_MESSAGE, platformId })?.catch?.(() => {})
   }
   isHidingFeed = true
   removeEarlyHideStyle()

   const link = getOrCreateExtensionLink(feed)
   if (link.style.display !== "") link.style.display = ""
   return "hidden"
}

function showFeed() {
   removeEarlyHideStyle()
   if (!isHidingFeed) return
   isHidingFeed = false

   document.querySelectorAll(`[${HIDDEN_FEED_ATTR}]`).forEach((el) => {
      el.style.display = ""
      el.removeAttribute(HIDDEN_FEED_ATTR)
   })

   const link = document.querySelector(`[${EXTENSION_LINK_ATTR}]`)
   if (link) link.style.display = "none"
}

// "ALSO HIDE SHORTS AND REELS": ONE CSS RULE PER SELECTOR (SO ONE UNSUPPORTED SELECTOR
// CAN'T INVALIDATE THE OTHERS), APPLIED ON EVERY PAGE OF THE SITE
function setShortVideosHidden(hidden) {
   const selectors = SHORT_VIDEO_SELECTORS[platformId]
   const existing = document.querySelector(`style[${SHORT_VIDEOS_STYLE_ATTR}]`)

   if (!hidden || !selectors) {
      existing?.remove()
      return
   }
   if (existing) return

   const root = document.head || document.documentElement
   if (!root) return
   const style = document.createElement("style")
   style.setAttribute(SHORT_VIDEOS_STYLE_ATTR, "")
   style.textContent = selectors.map((selector) => `${selector} { display: none !important; }`).join("\n")
   root.appendChild(style)
}

// HIDE OR SHOW THE FEED BASED ON THE CACHED SETTINGS AND THE CURRENT PAGE (NO STORAGE READS)
function applyBlocking() {
   if (!isExtensionAlive()) return stop()

   const active = isSiteActive()

   // WATCH THE PAGE ON EVERY PAGE OF AN ACTIVE SITE: THESE SITES CHANGE PAGES WITHOUT
   // RELOADING, AND THE DOM CHANGES ARE HOW WE NOTICE THE USER NAVIGATED TO OR FROM THE FEED
   if (active) startObserving()
   else stopObserving()

   const hideShorts = active && hideShortVideos
   setShortVideosHidden(hideShorts)

   // OPEN YOUTUBE SHORTS IN THE NORMAL PLAYER INSTEAD OF THE ENDLESS SHORTS SCROLLER
   const shortsRedirect = hideShorts ? getShortsRedirect(platformId, window.location.pathname) : null
   if (shortsRedirect) {
      if (!redirecting) {
         redirecting = true
         window.location.replace(shortsRedirect)
      }
      return
   }

   if (active && isFeedPage(platformId, window.location.pathname)) {
      if (hideFeed() === "missing") scheduleFeedNotFoundCheck()
      else clearFeedNotFound()
   } else {
      showFeed()
      clearFeedNotFound()
   }
}

// ---- "FEED NOT FOUND" NOTICE ----
// NOTHING IS SENT ANYWHERE: THE LINK OPENS A PRE-FILLED GITHUB ISSUE THAT THE USER CAN EDIT OR CLOSE

function scheduleFeedNotFoundCheck() {
   if (feedNotFoundTimer || feedNotFoundDismissed || document.getElementById(FEED_NOT_FOUND_ID)) return
   feedNotFoundTimer = setTimeout(() => {
      feedNotFoundTimer = null
      const stillMissing = isSiteActive()
         && isFeedPage(platformId, window.location.pathname)
         && !document.querySelector(feedSelector)
         && !isSignedOutPage(platformId, null)
      if (stillMissing && isExtensionAlive()) showFeedNotFound()
   }, FEED_NOT_FOUND_DELAY_MS)
}

function clearFeedNotFound() {
   clearTimeout(feedNotFoundTimer)
   feedNotFoundTimer = null
   document.getElementById(FEED_NOT_FOUND_ID)?.remove()
}

function buildReportUrl() {
   const version = chrome.runtime.getManifest?.().version ?? "unknown"
   const title = `Feed not found on ${window.location.hostname}`
   const body = [
      "Hushdoom couldn't find the feed on this page.",
      "",
      `- Site: ${window.location.hostname}`,
      `- Page: ${window.location.pathname}`,
      `- Feed selector: \`${feedSelector}\``,
      `- Hushdoom version: ${version}`,
      "",
      "Anything else you noticed (for example, are you signed in?):",
      "",
   ].join("\n")
   return `${EXTENSION_GITHUB_ISSUES_URL}/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`
}

function showFeedNotFound() {
   if (document.getElementById(FEED_NOT_FOUND_ID)) return
   const parent = document.body || document.documentElement
   if (!parent) return

   const dark = isPageDark(parent)
   const colors = dark
      ? { bg: "#18181b", text: "#fafafa", muted: "#a1a1aa", border: "#3f3f46", link: "#fb923c" }
      : { bg: "#ffffff", text: "#171717", muted: "#525252", border: "#d4d4d4", link: "#c2410c" }

   // A SHADOW ROOT KEEPS THE SITE'S CSS FROM RESTYLING THE NOTICE
   const host = document.createElement("div")
   host.id = FEED_NOT_FOUND_ID
   const shadow = host.attachShadow({ mode: "open" })
   // BUILT WITH DOM CALLS RATHER THAN innerHTML, WHICH FIREFOX ADD-ON REVIEW FLAGS
   const style = document.createElement("style")
   style.textContent = `
      .box { position: fixed; right: 16px; bottom: 16px; z-index: 2147483647; max-width: 300px;
         padding: 12px 36px 12px 14px; border-radius: 12px; border: 1px solid ${colors.border};
         background: ${colors.bg}; color: ${colors.text}; box-shadow: 0 4px 16px rgba(0,0,0,.2);
         font: 13px/1.45 system-ui, -apple-system, sans-serif; }
      .name { font-weight: 600; }
      .msg { color: ${colors.muted}; margin: 2px 0 6px; }
      a { color: ${colors.link}; font-weight: 600; text-decoration: none; }
      a:hover { text-decoration: underline; }
      button { position: absolute; top: 6px; right: 6px; width: 24px; height: 24px; border: 0;
         border-radius: 6px; background: transparent; color: ${colors.muted}; font-size: 16px; cursor: pointer; }
      button:hover { color: ${colors.text}; }`

   const element = (tag, props = {}) => Object.assign(document.createElement(tag), props)
   const box = element("div", { className: "box" })
   box.setAttribute("role", "status")
   const link = element("a", { target: "_blank", rel: "noopener noreferrer", href: buildReportUrl(), textContent: "Feed not found, report it" })
   const dismiss = element("button", { type: "button", textContent: "\u00d7" })
   dismiss.setAttribute("aria-label", "Dismiss")
   dismiss.addEventListener("click", () => {
      feedNotFoundDismissed = true // DON'T SHOW IT AGAIN UNTIL THE PAGE IS RELOADED
      host.remove()
   })
   box.append(
      element("div", { className: "name", textContent: "Hushdoom" }),
      element("div", { className: "msg", textContent: "Couldn't find the feed on this page. The site may have changed." }),
      link,
      dismiss,
   )
   shadow.append(style, box)

   parent.appendChild(host)
}

// BATCH MANY DOM CHANGES INTO AT MOST ONE CHECK PER FRAME, BEFORE THE PAGE PAINTS
function scheduleApply() {
   if (frameRequested) return
   frameRequested = true
   requestAnimationFrame(() => {
      frameRequested = false
      applyBlocking()
   })
}

// ONLY WATCH THE PAGE WHILE THE SITE IS ACTIVE, SO SWITCHED-OFF OR SNOOZED SITES COST NOTHING
function startObserving() {
   if (observer) return
   observer = new MutationObserver(scheduleApply)
   observer.observe(document.documentElement, { childList: true, subtree: true })
}

function stopObserving() {
   if (!observer) return
   observer.disconnect()
   observer = null
}

// ONE TIMER FOR WHEN THIS SITE'S SNOOZE ENDS (NOT A LOOP)
function scheduleSnoozeEnd() {
   clearTimeout(snoozeTimer)
   snoozeTimer = null

   const snoozeEnd = getSnoozeEnd()
   if (snoozeEnd === 0) return

   snoozeTimer = setTimeout(() => {
      snoozeTimer = null
      applyBlocking()
   }, snoozeEnd - Date.now() + 50)
}

// ONE TIMER FOR WHEN THE SCHEDULE NEXT STARTS OR ENDS. IT IS CAPPED AT A MINUTE SO A
// SLEEPING COMPUTER OR A CLOCK CHANGE CAN'T LEAVE THE PAGE IN THE WRONG STATE FOR LONG.
const MAX_SCHEDULE_TIMER_MS = 60 * 1000

function scheduleNextScheduleCheck() {
   clearTimeout(scheduleTimer)
   scheduleTimer = null

   const ms = msUntilScheduleChange(schedule)
   if (ms === null) return

   scheduleTimer = setTimeout(() => {
      scheduleTimer = null
      applyBlocking()
      scheduleNextScheduleCheck()
   }, Math.min(ms + 50, MAX_SCHEDULE_TIMER_MS))
}

function updateSettings(result) {
   if ("enabled" in result) {
      enabledPlatforms = Array.isArray(result.enabled) ? result.enabled : []
   }
   if ("snoozed" in result) {
      snoozedPlatforms = Array.isArray(result.snoozed) ? result.snoozed : []
   }
   if ("hideShortVideos" in result) {
      hideShortVideos = result.hideShortVideos === true
   }
   if ("schedule" in result) {
      schedule = result.schedule ?? null
      scheduleNextScheduleCheck()
   }
   scheduleSnoozeEnd()
   applyBlocking()
}

function handleStorageChange(changes, areaName) {
   if (areaName !== "local") return
   if (!isExtensionAlive()) return stop()

   const update = {}
   if (ENABLED_PLATFORMS_STORAGE_KEY in changes) {
      update.enabled = changes[ENABLED_PLATFORMS_STORAGE_KEY].newValue
   }
   if (SNOOZED_PLATFORMS_STORAGE_KEY in changes) {
      update.snoozed = changes[SNOOZED_PLATFORMS_STORAGE_KEY].newValue
   }
   if (SCHEDULE_STORAGE_KEY in changes) {
      update.schedule = changes[SCHEDULE_STORAGE_KEY].newValue
   }
   if (HIDE_SHORT_VIDEOS_STORAGE_KEY in changes) {
      update.hideShortVideos = changes[HIDE_SHORT_VIDEOS_STORAGE_KEY].newValue
   }
   if (Object.keys(update).length > 0) updateSettings(update)
}

// THE TOOLBAR POPUP ASKS WHICH PLATFORM THIS TAB IS ON (SO IT NEEDS NO "tabs" PERMISSION)
function handleRuntimeMessage(message, sender, sendResponse) {
   if (message?.type !== GET_PAGE_INFO_MESSAGE) return
   sendResponse({ platformId })
}

// BACKGROUND TABS DELAY TIMERS, SO RE-CHECK WHEN THE TAB IS SHOWN AGAIN
function handleVisibilityChange() {
   if (document.visibilityState === "visible") applyBlocking()
}

// AFTER AN EXTENSION UPDATE THIS SCRIPT IS ORPHANED: REMOVE EVERY LISTENER AND TIMER
function stop() {
   stopObserving()
   clearFeedNotFound()
   clearTimeout(snoozeTimer)
   snoozeTimer = null
   clearTimeout(scheduleTimer)
   scheduleTimer = null
   window.removeEventListener("popstate", applyBlocking)
   document.removeEventListener("visibilitychange", handleVisibilityChange)
   try {
      chrome.storage?.onChanged?.removeListener(handleStorageChange)
      chrome.runtime?.onMessage?.removeListener(handleRuntimeMessage)
   } catch {
      // THE EXTENSION CONTEXT IS ALREADY GONE
   }
}

function start() {
   if (!platformId || !feedSelector || !isExtensionAlive()) return

   // HIDE THE FEED BEFORE THE SETTINGS ARRIVE. IF THE SITE TURNS OUT TO BE OFF OR SNOOZED,
   // applyBlocking REMOVES THE RULE A FEW MILLISECONDS LATER, BEFORE THESE PAGES FIRST PAINT
   if (isFeedPage(platformId, window.location.pathname)) addEarlyHideStyle()

   chrome.storage.onChanged.addListener(handleStorageChange)
   chrome.runtime.onMessage.addListener(handleRuntimeMessage)
   window.addEventListener("popstate", applyBlocking)
   document.addEventListener("visibilitychange", handleVisibilityChange)

   chrome.storage.local.get([ENABLED_PLATFORMS_STORAGE_KEY, SNOOZED_PLATFORMS_STORAGE_KEY, SCHEDULE_STORAGE_KEY, HIDE_SHORT_VIDEOS_STORAGE_KEY], (result) => {
      if (!isExtensionAlive()) return stop()
      updateSettings({
         enabled: result[ENABLED_PLATFORMS_STORAGE_KEY],
         snoozed: result[SNOOZED_PLATFORMS_STORAGE_KEY],
         schedule: result[SCHEDULE_STORAGE_KEY],
         hideShortVideos: result[HIDE_SHORT_VIDEOS_STORAGE_KEY],
      })
   })
}

start()
