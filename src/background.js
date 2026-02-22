// OPENS THE OPTIONS PAGE WHEN THE EXTENSION ICON IS CLICKED
chrome.action.onClicked.addListener(() => {
   chrome.runtime.openOptionsPage();
});