// HIDES THE FEED BEFORE THE PAGE FIRST PAINTS.
//
// THE MAIN CONTENT SCRIPT (script.js) IS AN ES MODULE: @crxjs LOADS IT WITH `await import()`,
// AND IT IMPORTS MORE CHUNKS, SO CHROME CAN PAINT A FEW FRAMES OF THE FEED BEFORE IT RUNS.
// THIS FILE IS BUNDLED INTO A PLAIN SCRIPT (SEE earlyHideContentScript IN vite.config.js) AND
// LISTED FIRST IN THE MANIFEST, SO CHROME RUNS IT SYNCHRONOUSLY AT document_start.
//
// IT ONLY ADDS THE EARLY-HIDE CSS RULE ON FEED PAGES. script.js TAKES OVER WHEN ITS SETTINGS
// ARRIVE: IT REMOVES THE RULE IF THE SITE IS OFF, SNOOZED OR OUTSIDE THE SCHEDULE, AND
// OTHERWISE HIDES THE FEED DIRECTLY AND THEN REMOVES THE RULE.
import { EARLY_HIDE_STYLE_ATTR, HOST_TO_ID, getEarlyHideRule, isFeedPage } from "../constants/feeds"

export function addEarlyHideRule() {
   const platformId = HOST_TO_ID[window.location.hostname]
   if (!platformId || !isFeedPage(platformId, window.location.pathname)) return
   if (document.querySelector(`style[${EARLY_HIDE_STYLE_ATTR}]`)) return

   const style = document.createElement("style")
   style.setAttribute(EARLY_HIDE_STYLE_ATTR, "")
   style.textContent = getEarlyHideRule(platformId)

   const insert = () => (document.head || document.documentElement).appendChild(style)
   if (document.documentElement) return insert()

   // NO <html> ELEMENT YET: ADD THE RULE AS SOON AS IT EXISTS
   const observer = new MutationObserver(() => {
      if (!document.documentElement) return
      observer.disconnect()
      insert()
   })
   observer.observe(document, { childList: true })
}

addEarlyHideRule()
