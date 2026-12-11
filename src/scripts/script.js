import { FEED_SELECTORS, HOST_TO_ID, isFeedPage } from "../constants/feeds"

// REACT AND THE QUOTE CARD ARE IMPORTED LAZILY (SEE mountCard) SO THIS SCRIPT CAN START
// AT document_start WITHOUT WAITING FOR THE REACT BUNDLE TO LOAD
import {
   EXTENSION_LINK_ATTR,
   ENABLED_PLATFORMS_STORAGE_KEY,
   SNOOZED_PLATFORMS_STORAGE_KEY,
} from "../constants/constants"

// THE CONTENT SCRIPT IS EVENT-DRIVEN INSTEAD OF POLLING:
// - SETTINGS ARE READ ONCE, THEN KEPT UP TO DATE WITH chrome.storage.onChanged
// - WHILE THE SITE IS ACTIVE, A MutationObserver RE-HIDES THE FEED WHEN THE PAGE RE-RENDERS IT
// - A SINGLE TIMER RE-CHECKS WHEN THIS SITE'S SNOOZE ENDS
// THE FEED IS ONLY HIDDEN ON FEED PAGES (FEED_PAGES), NEVER ON PROFILES, SEARCH OR MESSAGES.
// ON A FEED PAGE, A CSS RULE HIDES THE FEED FROM THE VERY START OF THE PAGE LOAD, SO IT NEVER FLASHES.

const HIDDEN_FEED_ATTR = "data-hushdoom-hidden-feed"
const EARLY_HIDE_STYLE_ATTR = "data-hushdoom-early-hide"

const platformId = HOST_TO_ID[window.location.hostname]
const feedSelector = platformId ? FEED_SELECTORS[platformId] : null

let enabledPlatforms = []
let snoozedPlatforms = []
let isHidingFeed = false

let observer = null
let snoozeTimer = null
let frameRequested = false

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
   style.textContent = `${feedSelector} { display: none !important; }`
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

// THE SITE IS SWITCHED ON AND NOT SNOOZED (THE FEED IS HIDDEN WHEN ON A FEED PAGE)
function isSiteActive() {
   return enabledPlatforms.includes(platformId) && getSnoozeEnd() === 0
}

function hideFeed() {
   const feed = document.querySelector(feedSelector)
   if (!feed) return

   // MARK WHAT WE HIDE, SO ONLY THAT IS RESTORED LATER
   if (!feed.hasAttribute(HIDDEN_FEED_ATTR)) feed.setAttribute(HIDDEN_FEED_ATTR, "")
   if (feed.style.display !== "none") feed.style.display = "none"
   isHidingFeed = true
   removeEarlyHideStyle()

   const link = getOrCreateExtensionLink(feed)
   if (link.style.display !== "") link.style.display = ""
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

// HIDE OR SHOW THE FEED BASED ON THE CACHED SETTINGS AND THE CURRENT PAGE (NO STORAGE READS)
function applyBlocking() {
   if (!isExtensionAlive()) return stop()

   const active = isSiteActive()

   // WATCH THE PAGE ON EVERY PAGE OF AN ACTIVE SITE: THESE SITES CHANGE PAGES WITHOUT
   // RELOADING, AND THE DOM CHANGES ARE HOW WE NOTICE THE USER NAVIGATED TO OR FROM THE FEED
   if (active) startObserving()
   else stopObserving()

   if (active && isFeedPage(platformId, window.location.pathname)) hideFeed()
   else showFeed()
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

function updateSettings(result) {
   if ("enabled" in result) {
      enabledPlatforms = Array.isArray(result.enabled) ? result.enabled : []
   }
   if ("snoozed" in result) {
      snoozedPlatforms = Array.isArray(result.snoozed) ? result.snoozed : []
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
   if (Object.keys(update).length > 0) updateSettings(update)
}

// BACKGROUND TABS DELAY TIMERS, SO RE-CHECK WHEN THE TAB IS SHOWN AGAIN
function handleVisibilityChange() {
   if (document.visibilityState === "visible") applyBlocking()
}

// AFTER AN EXTENSION UPDATE THIS SCRIPT IS ORPHANED: REMOVE EVERY LISTENER AND TIMER
function stop() {
   stopObserving()
   clearTimeout(snoozeTimer)
   snoozeTimer = null
   window.removeEventListener("popstate", applyBlocking)
   document.removeEventListener("visibilitychange", handleVisibilityChange)
   try {
      chrome.storage?.onChanged?.removeListener(handleStorageChange)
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
   window.addEventListener("popstate", applyBlocking)
   document.addEventListener("visibilitychange", handleVisibilityChange)

   chrome.storage.local.get([ENABLED_PLATFORMS_STORAGE_KEY, SNOOZED_PLATFORMS_STORAGE_KEY], (result) => {
      if (!isExtensionAlive()) return stop()
      updateSettings({
         enabled: result[ENABLED_PLATFORMS_STORAGE_KEY],
         snoozed: result[SNOOZED_PLATFORMS_STORAGE_KEY],
      })
   })
}

start()
