import {
   OPEN_OPTIONS_PAGE_MESSAGE,
   GET_PAGE_INFO_MESSAGE,
   TOGGLE_SITE_COMMAND,
   ENABLED_PLATFORMS_STORAGE_KEY,
   SNOOZED_PLATFORMS_STORAGE_KEY,
   FEED_HIDDEN_MESSAGE,
   STATS_STORAGE_KEY,
} from "./constants/constants";
import { addBlockedFeed } from "./utils/stats";

// THE TOOLBAR ICON OPENS THE POPUP (popup.html), WHICH LINKS TO THE OPTIONS PAGE

// OPENS THE OPTIONS PAGE WHEN THE "OPEN EXTENSION" LINK ON A BLOCKED PAGE IS CLICKED
// (WEB PAGES ARE NOT ALLOWED TO OPEN chrome-extension:// URLS DIRECTLY)
chrome.runtime.onMessage.addListener((message) => {
   if (message?.type === OPEN_OPTIONS_PAGE_MESSAGE) {
      chrome.runtime.openOptionsPage();
   }
   if (message?.type === FEED_HIDDEN_MESSAGE && typeof message.platformId === "string") {
      countHiddenFeed(message.platformId);
   }
});

// TIME-SAVED COUNTER: ONLY THE SERVICE WORKER WRITES IT, ONE UPDATE AT A TIME, SO TABS
// HIDING FEEDS AT THE SAME MOMENT CAN'T OVERWRITE EACH OTHER'S COUNTS. STORED ON THIS DEVICE ONLY.
let statsQueue = Promise.resolve();
function countHiddenFeed(platformId) {
   statsQueue = statsQueue
      .then(async () => {
         const result = await chrome.storage.local.get([STATS_STORAGE_KEY]);
         await chrome.storage.local.set({ [STATS_STORAGE_KEY]: addBlockedFeed(result[STATS_STORAGE_KEY], platformId) });
      })
      .catch(() => {});
}

// KEYBOARD SHORTCUT: HIDE OR SHOW THE FEED ON THE CURRENT SITE (SAME AS THE POPUP'S SWITCH).
// IF THE SITE IS SNOOZED, THE SHORTCUT ENDS THE SNOOZE AND HIDES THE FEED AGAIN.
chrome.commands.onCommand.addListener((command, tab) => {
   if (command === TOGGLE_SITE_COMMAND) toggleSiteInTab(tab);
});

async function toggleSiteInTab(tab) {
   if (tab?.id == null) return;

   // ASK THE TAB'S CONTENT SCRIPT WHICH PLATFORM IT IS ON (NO "tabs" PERMISSION NEEDED)
   let platformId = null;
   try {
      platformId = (await chrome.tabs.sendMessage(tab.id, { type: GET_PAGE_INFO_MESSAGE }))?.platformId ?? null;
   } catch {
      // NOT A SUPPORTED SITE, OR THE TAB WAS OPENED BEFORE HUSHDOOM WAS INSTALLED OR UPDATED
   }
   if (!platformId) return flashBadge(tab.id, "?");

   const result = await chrome.storage.local.get([ENABLED_PLATFORMS_STORAGE_KEY, SNOOZED_PLATFORMS_STORAGE_KEY]);
   const enabled = Array.isArray(result[ENABLED_PLATFORMS_STORAGE_KEY]) ? result[ENABLED_PLATFORMS_STORAGE_KEY] : [];
   const snoozed = Array.isArray(result[SNOOZED_PLATFORMS_STORAGE_KEY]) ? result[SNOOZED_PLATFORMS_STORAGE_KEY] : [];

   const isOn = enabled.includes(platformId);
   const isSnoozed = snoozed.some((p) => p.platformId === platformId && p.until > Date.now());
   const withoutSnooze = snoozed.filter((p) => p.platformId !== platformId);

   if (isOn && isSnoozed) {
      await chrome.storage.local.set({ [SNOOZED_PLATFORMS_STORAGE_KEY]: withoutSnooze });
      flashBadge(tab.id, "ON");
   } else if (isOn) {
      await chrome.storage.local.set({
         [ENABLED_PLATFORMS_STORAGE_KEY]: enabled.filter((id) => id !== platformId),
         [SNOOZED_PLATFORMS_STORAGE_KEY]: withoutSnooze,
      });
      flashBadge(tab.id, "OFF");
   } else {
      await chrome.storage.local.set({ [ENABLED_PLATFORMS_STORAGE_KEY]: [...enabled, platformId] });
      flashBadge(tab.id, "ON");
   }
}

// SHOW "ON" / "OFF" / "?" ON THE TOOLBAR ICON FOR A MOMENT SO THE SHORTCUT HAS VISIBLE FEEDBACK
function flashBadge(tabId, text) {
   chrome.action.setBadgeBackgroundColor({ tabId, color: text === "OFF" ? "#525252" : "#EA580C" });
   chrome.action.setBadgeText({ tabId, text });
   setTimeout(() => chrome.action.setBadgeText({ tabId, text: "" }), 1500);
}
