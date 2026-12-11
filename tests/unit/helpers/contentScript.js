// LOAD THE CONTENT SCRIPT FRESH ON A FAKE PAGE, THE WAY CHROME RUNS IT ON A REAL ONE
import { vi } from "vitest"
import { installFakeChrome, wait } from "./fakeChrome"

let previousChrome = null

// THE PREVIOUS TEST'S SCRIPT IS STILL LISTENING ON THIS SHARED window/document. ORPHAN IT THE WAY
// CHROME DOES AFTER AN UPDATE, AND LET IT NOTICE (popstate RUNS ITS CHECK), SO IT REMOVES ITSELF.
// ONE MORE FRAME LETS AN ALREADY-REQUESTED requestAnimationFrame CHECK SEE THE ORPHANED STATE TOO,
// INSTEAD OF RUNNING LATER AGAINST THE NEXT TEST'S (ALIVE) FAKE chrome.
async function stopPreviousScript() {
   if (!previousChrome) return
   previousChrome.runtime.id = undefined
   window.dispatchEvent(new PopStateEvent("popstate"))
   await frame()
   previousChrome = null
}

// ADVANCE TIME: INSTANTLY WHILE TIMERS ARE FAKED, OTHERWISE A REAL WAIT
export const tick = (ms = 0) => (vi.isFakeTimers() ? vi.advanceTimersByTimeAsync(ms) : wait(ms))

// A FRAME FOR requestAnimationFrame-BATCHED WORK, PLUS A MARGIN
export const frame = () => tick(40)

// fakeTimers: true -> setTimeout, setInterval, requestAnimationFrame AND Date ARE FAKED, STARTING AT `now`
export async function loadContentScript({ url = "https://www.youtube.com/", html = "", local = {}, sync = {}, beforeImport, fakeTimers = false, now, settle = true } = {}) {
   await stopPreviousScript()
   vi.useRealTimers()
   if (fakeTimers) vi.useFakeTimers(now === undefined ? undefined : { now })

   window.happyDOM.setURL(url)
   document.head.innerHTML = ""
   document.body.innerHTML = html
   const chrome = installFakeChrome({ local, sync })
   previousChrome = chrome
   beforeImport?.(chrome)

   vi.resetModules()
   await import("../../../src/scripts/script.js")
   // settle: false STOPS BEFORE THE SETTINGS ARRIVE (WITH FAKE TIMERS), TO TEST WHAT HAPPENS AT document_start
   if (settle) await tick(10)

   return chrome
}

// THE ELEMENTS AND STATE TESTS LOOK AT
export const $ = (selector) => document.querySelector(selector)
export const card = () => $("[data-hushdoom-extension-link]")
export const earlyHideStyle = () => $("style[data-hushdoom-early-hide]")
export const shortVideosStyle = () => $("style[data-hushdoom-short-videos]")
export const feedNotFoundNotice = () => document.getElementById("hushdoom-feed-not-found")
export const isHidden = (el) => getComputedStyle(el).display === "none"

// CHANGE A SETTING THE WAY THE SETTINGS PAGE DOES (FIRES storage.onChanged)
export const setSetting = (chrome, key, value) => chrome.storage.local.set({ [key]: value })
