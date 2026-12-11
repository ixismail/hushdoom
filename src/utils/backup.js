// EXPORT AND IMPORT SETTINGS AND CUSTOM QUOTES AS A JSON FILE.
// SNOOZES (TEMPORARY) AND USAGE STATS (KEPT ON THE DEVICE) ARE NOT INCLUDED.

import { FEED_SELECTORS } from "../constants/feeds"
import { normalizeSchedule } from "./schedule"
import { loadCustomQuotes, saveCustomQuotes } from "./customQuotesStorage"
import {
   ENABLED_PLATFORMS_STORAGE_KEY,
   HIDE_SHORT_VIDEOS_STORAGE_KEY,
   SCHEDULE_STORAGE_KEY,
   PAUSE_BEFORE_SNOOZE_STORAGE_KEY,
   SHOW_QUOTES_ON_BLOCKED_KEY,
   USE_BUILTIN_QUOTES_KEY,
} from "../constants/constants"

export const BACKUP_FORMAT = "hushdoom-backup"
export const BACKUP_VERSION = 1

const MAX_QUOTE_TEXT = 1000
const MAX_QUOTE_AUTHOR = 200
const KNOWN_PLATFORMS = Object.keys(FEED_SELECTORS)

// EVERYTHING IN THE BACKUP, AS { SETTINGS FIELD: STORAGE KEY }
const SETTING_KEYS = {
   enabledPlatforms: ENABLED_PLATFORMS_STORAGE_KEY,
   hideShortVideos: HIDE_SHORT_VIDEOS_STORAGE_KEY,
   schedule: SCHEDULE_STORAGE_KEY,
   pauseBeforeSnooze: PAUSE_BEFORE_SNOOZE_STORAGE_KEY,
   showQuotesOnBlockedPages: SHOW_QUOTES_ON_BLOCKED_KEY,
   useBuiltInQuotes: USE_BUILTIN_QUOTES_KEY,
}

// READ THE CURRENT SETTINGS AND QUOTES INTO A BACKUP OBJECT
export async function createBackup(version) {
   const stored = await chrome.storage.local.get(Object.values(SETTING_KEYS))
   const customQuotes = await loadCustomQuotes()

   return {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      extensionVersion: version,
      settings: cleanSettings({
         enabledPlatforms: stored[ENABLED_PLATFORMS_STORAGE_KEY] ?? [],
         hideShortVideos: stored[HIDE_SHORT_VIDEOS_STORAGE_KEY] === true,
         schedule: normalizeSchedule(stored[SCHEDULE_STORAGE_KEY]),
         pauseBeforeSnooze: stored[PAUSE_BEFORE_SNOOZE_STORAGE_KEY] !== false,
         showQuotesOnBlockedPages: stored[SHOW_QUOTES_ON_BLOCKED_KEY] !== false,
         useBuiltInQuotes: stored[USE_BUILTIN_QUOTES_KEY] !== false,
      }),
      customQuotes: cleanQuotes(customQuotes),
   }
}

// KEEP ONLY VALID FIELDS; MISSING ONES ARE LEFT OUT (SO IMPORT LEAVES THEM AS THEY ARE)
function cleanSettings(raw) {
   const s = raw && typeof raw === "object" ? raw : {}
   const out = {}
   if (Array.isArray(s.enabledPlatforms)) {
      out.enabledPlatforms = [...new Set(s.enabledPlatforms.filter((id) => KNOWN_PLATFORMS.includes(id)))]
   }
   for (const key of ["hideShortVideos", "pauseBeforeSnooze", "showQuotesOnBlockedPages", "useBuiltInQuotes"]) {
      if (typeof s[key] === "boolean") out[key] = s[key]
   }
   if (s.schedule && typeof s.schedule === "object") out.schedule = normalizeSchedule(s.schedule)
   return out
}

function cleanQuotes(raw) {
   if (!Array.isArray(raw)) return []
   return raw
      .filter((q) => q && typeof q.text === "string" && q.text.trim())
      .map((q) => ({
         text: q.text.trim().slice(0, MAX_QUOTE_TEXT),
         author: typeof q.author === "string" ? q.author.trim().slice(0, MAX_QUOTE_AUTHOR) : "",
      }))
}

// PARSE AND VALIDATE A BACKUP FILE'S TEXT. THROWS A USER-FRIENDLY ERROR IF IT ISN'T ONE.
export function parseBackup(text) {
   let data
   try {
      data = JSON.parse(text)
   } catch {
      throw new Error("This file isn't valid JSON.")
   }
   if (!data || data.format !== BACKUP_FORMAT) {
      throw new Error("This file isn't a Hushdoom backup.")
   }
   if (typeof data.version !== "number" || data.version > BACKUP_VERSION) {
      throw new Error("This backup was made by a newer version of Hushdoom. Update the extension and try again.")
   }
   return { settings: cleanSettings(data.settings), customQuotes: cleanQuotes(data.customQuotes) }
}

// WRITE A PARSED BACKUP: SETTINGS ARE REPLACED, QUOTES ARE ADDED TO THE EXISTING ONES (NO DUPLICATES)
export async function applyBackup({ settings, customQuotes }) {
   const items = {}
   for (const [field, value] of Object.entries(settings)) items[SETTING_KEYS[field]] = value

   const existing = await loadCustomQuotes()
   const seen = new Set(existing.map((q) => `${q.text}\u0000${q.author}`))
   const added = customQuotes.filter((q) => {
      const id = `${q.text}\u0000${q.author}`
      if (seen.has(id)) return false
      seen.add(id)
      return true
   })

   // QUOTES FIRST: IF SYNC STORAGE IS FULL, NOTHING IS CHANGED
   if (added.length > 0) await saveCustomQuotes([...existing, ...added])
   if (Object.keys(items).length > 0) await chrome.storage.local.set(items)

   return { settingsCount: Object.keys(items).length, quotesAdded: added.length, quotesSkipped: customQuotes.length - added.length }
}
