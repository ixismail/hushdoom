export const author = {
    name: "Muhammad Ismail",
    url: "https://themuhammadismail.com",
    email: "hi@themuhammadismail.com",
}


// EXTENSION LINK ATTRIBUTE AND THE MESSAGE THAT ASKS THE SERVICE WORKER TO OPEN THE OPTIONS PAGE
export const EXTENSION_LINK_ATTR = "data-hushdoom-extension-link"
export const OPEN_OPTIONS_PAGE_MESSAGE = "hushdoom_open_options_page"
export const TOGGLE_SITE_COMMAND = "toggle-current-site" // KEYBOARD SHORTCUT NAME (manifest.json "commands")
export const FEED_HIDDEN_MESSAGE = "hushdoom_feed_hidden" // CONTENT SCRIPT -> SERVICE WORKER: COUNT ONE HIDDEN FEED
export const GET_PAGE_INFO_MESSAGE = "hushdoom_get_page_info" // POPUP -> CONTENT SCRIPT: WHICH PLATFORM IS THIS TAB ON?
export const EXTENSION_GITHUB_URL = "https://github.com/Ismail-047/hushdoom"
export const EXTENSION_GITHUB_DISCUSSIONS_URL = "https://github.com/Ismail-047/hushdoom/discussions"
export const EXTENSION_GITHUB_ISSUES_URL = "https://github.com/Ismail-047/hushdoom/issues"
export const EXTENSION_CHROME_WEB_STORE_URL = "https://chromewebstore.google.com/detail/hushdoom-feeds-blocker/mnpljnkeflkmmadgemagjlocjipefcii"
export const EXTENSION_EDGE_ADD_ONS_URL = "https://microsoftedge.microsoft.com/addons/detail/ppkagoonjlhbkdfanahghmgjfabjkgki"
export const EXTENSION_FIREFOX_ADD_ONS_URL = "https://addons.mozilla.org/firefox/addon/hushdoom-feeds-blocker/"

// ENABLED PLATFORMS STORAGE KEY
export const ENABLED_PLATFORMS_STORAGE_KEY = "hushdoom_enabled_platforms" // ARRAY OF STRINGS
export const SNOOZED_PLATFORMS_STORAGE_KEY = "hushdoom_snoozed_platforms" // ARRAY OF OBJECTS: { platformId: string, until: number }
export const HIDE_SHORT_VIDEOS_STORAGE_KEY = "hushdoom_hide_short_videos" // BOOLEAN: ALSO HIDE SHORTS AND REELS
export const PAUSE_BEFORE_SNOOZE_STORAGE_KEY = "hushdoom_pause_before_snooze" // BOOLEAN, DEFAULT TRUE
export const STATS_STORAGE_KEY = "hushdoom_stats" // OBJECT: { days: { "YYYY-MM-DD": { platformId: count } } } (LOCAL ONLY)
export const SCHEDULE_STORAGE_KEY = "hushdoom_schedule" // OBJECT: { enabled, days, start, end } (SEE utils/schedule.js)

// QUOTES STORAGE KEYS
export const CUSTOM_QUOTES_STORAGE_KEY = "hushdoom_custom_quotes" // OLD FORMAT, ONLY READ FOR MIGRATION: ARRAY OF OBJECTS: { text: string, author: string }
export const CUSTOM_QUOTES_CHUNK_COUNT_KEY = "hushdoom_custom_quotes_count" // NUMBER OF CHUNKS
export const CUSTOM_QUOTES_CHUNK_KEY_PREFIX = "hushdoom_custom_quotes_" // + INDEX, EACH AN ARRAY OF { text, author }
export const USE_BUILTIN_QUOTES_KEY = "hushdoom_use_builtin_quotes" // BOOLEAN
export const SHOW_QUOTES_ON_BLOCKED_KEY = "hushdoom_show_quotes_on_blocked" // BOOLEAN