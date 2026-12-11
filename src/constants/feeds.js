// CONTENT-SCRIPT DATA: WHICH SITE IS WHICH PLATFORM, WHERE ITS FEED IS, AND WHICH PAGES SHOW IT.
// KEPT FREE OF REACT AND ICON IMPORTS SO THE CONTENT SCRIPT CAN RUN AT document_start
// WITHOUT WAITING FOR THE REACT BUNDLE TO LOAD.

export const HOST_TO_ID = {
   // Facebook
   "www.facebook.com": "facebook",
   "facebook.com": "facebook",

   // Instagram
   "www.instagram.com": "instagram",
   "instagram.com": "instagram",

   // YouTube
   "www.youtube.com": "youtube",
   "youtube.com": "youtube",

   // Reddit
   "www.reddit.com": "reddit",
   "reddit.com": "reddit",

   // Twitter
   "x.com": "twitter",
   "www.x.com": "twitter",
   "www.twitter.com": "twitter",
   "twitter.com": "twitter",

   // GitHub
   "www.github.com": "github",
   "github.com": "github",

   // LinkedIn
   "www.linkedin.com": "linkedin",
   "linkedin.com": "linkedin",

   // Threads
   "www.threads.com": "threads",
   "threads.com": "threads",

   // TikTok
   "www.tiktok.com": "tiktok",
   "tiktok.com": "tiktok",

   // Snapchat
   "www.snapchat.com": "snapchat",
   "snapchat.com": "snapchat",

   // Pinterest
   "www.pinterest.com": "pinterest",
   "pinterest.com": "pinterest",

   // Tumblr
   "www.tumblr.com": "tumblr",
   "tumblr.com": "tumblr",

   // Bluesky
   "www.bsky.app": "bluesky",
   "bsky.app": "bluesky",
}

export const FEED_SELECTORS = {
   facebook: "[role='main']",
   instagram: "main",
   youtube: "#contents",
   reddit: "#subgrid-container, .ListingLayout-outerContainer", // CURRENT LAYOUT, OLDER REDESIGN LAYOUT
   twitter: "[data-testid='primaryColumn']",
   github: "#dashboard",
   linkedin: `[data-testid="mainFeed"]`,
   threads: "div.x1c1b4dv.x13dflua.x11xpdln",
   tiktok: "#main-content-homepage_hot",
   snapchat: "[data-testid='spotlight-page'], #root", // SPOTLIGHT (CURRENT LAYOUT), DISCOVER (OLDER APP)
   pinterest: "[role='main']",
   tumblr: "div._3xgk.Ril26",
   bluesky: "div.css-g5y9jx.r-sa2ff0",
}

// THE PAGES WHERE EACH PLATFORM SHOWS ITS FEED. THE FEED IS ONLY HIDDEN ON THESE PAGES,
// SO PROFILES, SEARCH, MESSAGES, VIDEOS AND SINGLE POSTS STAY VISIBLE.
// PATTERNS ARE MATCHED AGAINST THE PATH WITHOUT ITS TRAILING SLASH ("/" STAYS "/").
export const FEED_PAGES = {
   facebook: [/^\/$/, /^\/home\.php$/],
   instagram: [/^\/$/, /^\/explore$/, /^\/reels(\/.*)?$/],
   youtube: [/^\/$/],
   reddit: [/^\/(best|hot|new|top|rising)?$/i, /^\/r\/(popular|all)(\/(best|hot|new|top|rising))?$/i],
   twitter: [/^\/home$/],
   github: [/^\/$/, /^\/dashboard$/],
   linkedin: [/^\/feed$/],
   threads: [/^\/$/],
   tiktok: [/^\/$/, /^\/foryou$/],
   snapchat: [/^\/spotlight(\/.*)?$/, /^\/@[^/]+\/spotlight(\/.*)?$/, /^\/discover(\/.*)?$/], // "/" IS A SIGN-IN PAGE; /spotlight OPENS /@user/spotlight/<id>
   pinterest: [/^\/$/],
   tumblr: [/^\/dashboard(\/.*)?$/],
   bluesky: [/^\/$/],
}

// SIGNED-OUT PAGES AT A FEED ADDRESS. SOME SITES SHOW A SIGN-IN OR LANDING PAGE AT THE SAME
// ADDRESS AS THE FEED, INSIDE THE ELEMENT THE FEED SELECTOR MATCHES (e.g. facebook.com/ SIGNED
// OUT). HIDING IT WOULD STOP THE USER FROM SIGNING IN, SO THESE PAGES ARE NEVER HIDDEN:
// - ON EVERY PLATFORM, WHEN THE MATCHED ELEMENT CONTAINS A PASSWORD FIELD (A SIGN-IN FORM)
// - WHEN THE PAGE HAS ONE OF THE PLATFORM'S SIGNED-OUT MARKERS BELOW
const SIGN_IN_FIELD = "input[type='password']"
export const SIGNED_OUT_SELECTORS = {
   facebook: "#login_form",
   instagram: "#login_form",
   pinterest: "#mweb-unauth-container, [data-test-id='unauth-header']",
}

// TRUE IF THIS IS A SIGN-IN OR LANDING PAGE RATHER THAN THE FEED (feed: THE MATCHED ELEMENT, IF ANY)
export function isSignedOutPage(platformId, feed, doc = document) {
   if (feed?.querySelector(SIGN_IN_FIELD)) return true
   const marker = SIGNED_OUT_SELECTORS[platformId]
   return !!marker && !!doc.querySelector(marker)
}

// THE <style> HOLDING THE EARLY-HIDE RULE (ADDED BY earlyHide.js, REMOVED BY script.js)
export const EARLY_HIDE_STYLE_ATTR = "data-hushdoom-early-hide"

// THE CSS RULE THAT HIDES THE FEED BEFORE THE CONTENT SCRIPT HAS ITS SETTINGS (SEE earlyHide.js).
// :has() KEEPS IT OFF SIGNED-OUT PAGES, AND RE-CHECKS AS THE PAGE LOADS.
export function getEarlyHideRule(platformId) {
   const marker = SIGNED_OUT_SELECTORS[platformId]
   const prefix = marker ? `html:not(:has(${marker})) ` : ""
   const selectors = FEED_SELECTORS[platformId].split(",").map((s) => `${prefix}${s.trim()}:not(:has(${SIGN_IN_FIELD}))`)
   return `${selectors.join(",\n")} { display: none !important; }`
}

// TRUE IF THIS PATH IS ONE OF THE PLATFORM'S FEED PAGES
export function isFeedPage(platformId, pathname) {
   const patterns = FEED_PAGES[platformId]
   if (!patterns) return false
   const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") || "/" : pathname
   return patterns.some((pattern) => pattern.test(path))
}

// SHORT-FORM VIDEO SECTIONS (YOUTUBE SHORTS, INSTAGRAM AND FACEBOOK REELS), HIDDEN ON EVERY PAGE
// OF THE SITE WHEN "ALSO HIDE SHORTS AND REELS" IS ON. MOST RULES MATCH LINK ADDRESSES
// (e.g. /shorts/), WHICH DON'T CHANGE WITH THE INTERFACE LANGUAGE.
export const SHORT_VIDEO_SELECTORS = {
   youtube: [
      "ytd-reel-shelf-renderer", // SHORTS SHELF IN SEARCH, VIDEO SIDEBAR, CHANNEL HOME
      "ytd-rich-shelf-renderer[is-shorts]", // SHORTS SHELF ON HOME AND SUBSCRIPTIONS
      "ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts])",
      "grid-shelf-view-model:has(a[href^='/shorts/'])",
      "ytd-video-renderer:has(a[href^='/shorts/'])", // SINGLE SHORTS IN SEARCH RESULTS
      "ytd-rich-item-renderer:has(a[href^='/shorts/'])", // SHORTS IN GRIDS
      "ytd-grid-video-renderer:has(a[href^='/shorts/'])",
      "ytd-compact-video-renderer:has(a[href^='/shorts/'])", // SHORTS IN THE VIDEO SIDEBAR
      "ytd-guide-entry-renderer:has(a[href^='/shorts'])", // "SHORTS" IN THE LEFT MENU
      "ytd-guide-entry-renderer:has(a[title='Shorts'])",
      "ytd-mini-guide-entry-renderer:has(a[href^='/shorts'])",
      "ytd-mini-guide-entry-renderer[aria-label='Shorts']",
      "yt-tab-shape[tab-title='Shorts']", // "SHORTS" TAB ON CHANNEL PAGES
   ],
   instagram: [
      "a[href='/reels/']", // "REELS" IN THE MAIN MENU
   ],
   facebook: [
      "a[href='/reel/']", // "REELS" IN THE MENUS
      "a[href='https://www.facebook.com/reel/']",
   ],
}

// YOUTUBE SHORTS PLAYER (AN ENDLESS SCROLL) -> THE SAME VIDEO IN THE NORMAL PLAYER
export function getShortsRedirect(platformId, pathname) {
   if (platformId !== "youtube") return null
   const match = /^\/shorts\/([\w-]+)/.exec(pathname)
   return match ? `/watch?v=${match[1]}` : null
}
