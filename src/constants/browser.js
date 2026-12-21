import { EXTENSION_CHROME_WEB_STORE_URL, EXTENSION_EDGE_ADD_ONS_URL, EXTENSION_FIREFOX_ADD_ONS_URL } from "./constants"

// WHICH BROWSER THIS BUILD IS FOR: "chrome", "edge" OR "firefox". vite.config.js SETS IT
// FROM THE BUILD TARGET; TESTS AND `npm run dev` GET "chrome".
export const BROWSER = import.meta.env.VITE_TARGET ?? "chrome"

const SHORTCUT_PAGES = {
   chrome: "chrome://extensions/shortcuts",
   edge: "edge://extensions/shortcuts",
}

// A FUNCTION THAT OPENS THE BROWSER'S KEYBOARD SHORTCUT SETTINGS, OR null WHERE THERE ARE NONE
export function getShortcutSettingsOpener(browser = BROWSER) {
   if (SHORTCUT_PAGES[browser]) return () => chrome.tabs.create({ url: SHORTCUT_PAGES[browser] })
   // FIREFOX DOESN'T LET EXTENSIONS OPEN about:addons; IT HAS AN API FOR THIS INSTEAD
   if (browser === "firefox" && globalThis.browser?.commands?.openShortcutSettings) {
      return () => globalThis.browser.commands.openShortcutSettings()
   }
   return null
}

// WHERE PEOPLE CAN REVIEW HUSHDOOM, PER BROWSER
const STORES = {
   chrome: { name: "Chrome Web Store", url: EXTENSION_CHROME_WEB_STORE_URL },
   edge: { name: "Microsoft Edge Add-ons", url: EXTENSION_EDGE_ADD_ONS_URL },
   firefox: { name: "Firefox Add-ons", url: EXTENSION_FIREFOX_ADD_ONS_URL },
}

export function getStoreListing(browser = BROWSER) {
   return STORES[browser] ?? null
}
