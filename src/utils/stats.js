// "TIME SAVED" COUNTER, KEPT ONLY ON THIS DEVICE (chrome.storage.local). IT IS NEVER SYNCED,
// EXPORTED OR SENT ANYWHERE. NO IMPORTS, SO THE SERVICE WORKER AND THE PAGES CAN SHARE IT.
//
// SHAPE: { days: { "2026-12-11": { youtube: 3, reddit: 1 }, ... } }
// ONE COUNT = ONE VISIT WHERE HUSHDOOM HID A FEED.

// THE ESTIMATE SHOWN TO THE USER: MINUTES OF SCROLLING AVOIDED PER HIDDEN FEED (STATED IN THE UI)
export const MINUTES_PER_BLOCKED_FEED = 2
export const KEEP_DAYS = 90

// LOCAL CALENDAR DAY, e.g. "2026-12-11"
export function dayKey(date = new Date()) {
   const y = date.getFullYear()
   const m = String(date.getMonth() + 1).padStart(2, "0")
   const d = String(date.getDate()).padStart(2, "0")
   return `${y}-${m}-${d}`
}

function cleanStats(raw) {
   const days = raw && typeof raw.days === "object" && raw.days ? raw.days : {}
   return { days }
}

// RETURN NEW STATS WITH ONE MORE HIDDEN FEED FOR platformId TODAY, DROPPING DAYS OLDER THAN KEEP_DAYS
export function addBlockedFeed(rawStats, platformId, date = new Date()) {
   const { days } = cleanStats(rawStats)
   const today = dayKey(date)
   const oldest = dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - (KEEP_DAYS - 1)))

   const next = {}
   for (const [key, counts] of Object.entries(days)) {
      if (key >= oldest) next[key] = { ...counts }
   }
   next[today] = { ...(next[today] || {}) }
   next[today][platformId] = (next[today][platformId] || 0) + 1
   return { days: next }
}

// TOTALS FOR TODAY, THE LAST 7 DAYS (INCLUDING TODAY) AND EVERYTHING KEPT
export function summarizeStats(rawStats, date = new Date()) {
   const { days } = cleanStats(rawStats)
   const today = dayKey(date)
   const weekStart = dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 6))
   const sum = (counts) => Object.values(counts || {}).reduce((a, n) => a + (Number(n) || 0), 0)

   let week = 0
   let total = 0
   for (const [key, counts] of Object.entries(days)) {
      const n = sum(counts)
      total += n
      if (key >= weekStart && key <= today) week += n
   }
   return { today: sum(days[today]), week, total }
}

// "12 min", "1 h 5 min"
export function formatMinutes(minutes) {
   if (minutes < 60) return `${minutes} min`
   const h = Math.floor(minutes / 60)
   const m = minutes % 60
   return m ? `${h} h ${m} min` : `${h} h`
}
