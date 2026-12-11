import { OPEN_OPTIONS_PAGE_MESSAGE } from "./constants/constants";

// OPENS THE OPTIONS PAGE WHEN THE EXTENSION ICON IS CLICKED
chrome.action.onClicked.addListener(() => {
   chrome.runtime.openOptionsPage();
});

// OPENS THE OPTIONS PAGE WHEN THE "OPEN EXTENSION" LINK ON A BLOCKED PAGE IS CLICKED
// (WEB PAGES ARE NOT ALLOWED TO OPEN chrome-extension:// URLS DIRECTLY)
chrome.runtime.onMessage.addListener((message) => {
   if (message?.type === OPEN_OPTIONS_PAGE_MESSAGE) {
      chrome.runtime.openOptionsPage();
   }
});
