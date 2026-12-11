// BLOCKING SCHEDULE, e.g. "HIDE FEEDS 09:00–17:00 ON WEEKDAYS".
// SHARED BY THE CONTENT SCRIPT, THE SETTINGS PAGE AND THE POPUP, SO IT HAS NO IMPORTS.
//
// SHAPE: { enabled: boolean, days: number[] (0 = SUNDAY … 6 = SATURDAY), start: "HH:MM", end: "HH:MM" }
// - WHEN enabled IS FALSE, FEEDS ARE HIDDEN AT ALL TIMES (THE ORIGINAL BEHAVIOUR)
// - IF end IS EARLIER THAN start, THE WINDOW RUNS PAST MIDNIGHT (e.g. 22:00–06:00), AND THE
//   DAY IS THE DAY THE WINDOW STARTS
// - IF start EQUALS end, THE WHOLE DAY IS INCLUDED

export const DEFAULT_SCHEDULE = { enabled: false, days: [1, 2, 3, 4, 5], start: "09:00", end: "17:00" }

export const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/

const toMinutes = (time) => {
   const [h, m] = time.split(":").map(Number)
   return h * 60 + m
}

// FILL IN MISSING OR INVALID FIELDS WITH THE DEFAULTS
export function normalizeSchedule(raw) {
   const s = raw && typeof raw === "object" ? raw : {}
   return {
      enabled: s.enabled === true,
      days: Array.isArray(s.days)
         ? [...new Set(s.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
         : DEFAULT_SCHEDULE.days,
      start: TIME_PATTERN.test(s.start) ? s.start : DEFAULT_SCHEDULE.start,
      end: TIME_PATTERN.test(s.end) ? s.end : DEFAULT_SCHEDULE.end,
   }
}

// TRUE IF FEEDS SHOULD BE HIDDEN AT THIS MOMENT ACCORDING TO THE SCHEDULE
export function isWithinSchedule(rawSchedule, date = new Date()) {
   const schedule = normalizeSchedule(rawSchedule)
   if (!schedule.enabled) return true

   const day = date.getDay()
   const previousDay = (day + 6) % 7
   const minutes = date.getHours() * 60 + date.getMinutes()
   const start = toMinutes(schedule.start)
   const end = toMinutes(schedule.end)
   const has = (d) => schedule.days.includes(d)

   if (start === end) return has(day)
   if (start < end) return has(day) && minutes >= start && minutes < end
   return (has(day) && minutes >= start) || (has(previousDay) && minutes < end)
}

// MILLISECONDS UNTIL isWithinSchedule NEXT CHANGES, OR null IF IT NEVER WILL
export function msUntilScheduleChange(rawSchedule, date = new Date()) {
   const schedule = normalizeSchedule(rawSchedule)
   if (!schedule.enabled) return null

   const current = isWithinSchedule(schedule, date)
   const boundaries = []

   // EVERY START AND END TIME FROM TODAY UNTIL A WEEK FROM NOW, IN LOCAL TIME (HANDLES DST)
   for (let offset = 0; offset <= 8; offset++) {
      for (const time of [schedule.start, schedule.end]) {
         const [h, m] = time.split(":").map(Number)
         const t = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset, h, m, 0, 0)
         if (t > date) boundaries.push(t)
      }
   }
   boundaries.sort((a, b) => a - b)

   const next = boundaries.find((t) => isWithinSchedule(schedule, t) !== current)
   return next ? next - date : null
}

// "Mon–Fri", "Sat, Sun", "Every day" …
export function describeDays(days) {
   const set = new Set(days)
   if (set.size === 7) return "Every day"
   if (set.size === 0) return "No days"
   const weekdays = [1, 2, 3, 4, 5]
   if (set.size === 5 && weekdays.every((d) => set.has(d))) return "Mon–Fri"
   if (set.size === 2 && set.has(0) && set.has(6)) return "Weekends"
   return [1, 2, 3, 4, 5, 6, 0].filter((d) => set.has(d)).map((d) => DAY_LABELS[d]).join(", ")
}
