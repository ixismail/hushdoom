// LOAD THE CONTENT SCRIPT FRESH ON A FAKE PAGE, THE WAY CHROME RUNS IT ON A REAL ONE
import { vi } from "vitest"
import { installFakeChrome, wait } from "./fakeChrome"

// A FRAME FOR requestAnimationFrame-BATCHED WORK, PLUS A MARGIN
export const frame = () => wait(40)

export async function loadContentScript({ url = "https://www.youtube.com/", html = "", local = {}, sync = {}, beforeImport } = {}) {
   window.happyDOM.setURL(url)
   document.head.innerHTML = ""
   document.body.innerHTML = html
   const chrome = installFakeChrome({ local, sync })
   beforeImport?.(chrome)

   vi.resetModules()
   await import("../../../src/scripts/script.js")
   await wait(10) // LET THE INITIAL SETTINGS READ RESOLVE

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
