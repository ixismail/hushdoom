// EXPORT AND IMPORT OF SETTINGS AND CUSTOM QUOTES AS JSON
import { beforeEach, describe, expect, test } from "vitest"
import { applyBackup, createBackup, parseBackup } from "../../src/utils/backup"
import { loadCustomQuotes, saveCustomQuotes } from "../../src/utils/customQuotesStorage"
import { installFakeChrome } from "./helpers/fakeChrome"

const schedule = { enabled: true, days: [1, 2, 3, 4, 5], start: "09:00", end: "17:00" }
const backupOf = (fields) => JSON.stringify({ format: "hushdoom-backup", version: 1, ...fields })

let chrome
beforeEach(() => { chrome = installFakeChrome() })

describe("export", () => {
   test("includes every setting and the custom quotes, but not snoozes or stats", async () => {
      chrome.storage.local._seed({
         hushdoom_enabled_platforms: ["youtube", "reddit"],
         hushdoom_snoozed_platforms: [{ platformId: "youtube", until: 1 }],
         hushdoom_stats: { days: { "2026-12-11": { youtube: 3 } } },
         hushdoom_hide_short_videos: true,
         hushdoom_schedule: schedule,
         hushdoom_show_quotes_on_blocked: false,
      })
      await saveCustomQuotes([{ text: "Stay hungry", author: "Jobs" }, { text: "Less, but better", author: "Rams" }])

      const backup = await createBackup("1.0.2")
      expect(backup).toMatchObject({ format: "hushdoom-backup", version: 1, extensionVersion: "1.0.2" })
      expect(new Date(backup.exportedAt).toString()).not.toBe("Invalid Date")
      expect(backup.settings).toEqual({
         enabledPlatforms: ["youtube", "reddit"],
         hideShortVideos: true,
         pauseBeforeSnooze: true,
         showQuotesOnBlockedPages: false,
         useBuiltInQuotes: true,
         schedule,
      })
      expect(backup.customQuotes).toHaveLength(2)
      const text = JSON.stringify(backup)
      expect(text).not.toContain("snooze")
      expect(text).not.toContain("stats")
   })

   test("a fresh install exports the defaults", async () => {
      const backup = await createBackup("1.0.2")
      expect(backup.settings).toEqual({
         enabledPlatforms: [],
         hideShortVideos: false,
         pauseBeforeSnooze: true,
         showQuotesOnBlockedPages: true,
         useBuiltInQuotes: true,
         schedule: { enabled: false, days: [1, 2, 3, 4, 5], start: "09:00", end: "17:00" },
      })
      expect(backup.customQuotes).toEqual([])
   })
})

describe("import", () => {
   test("round trip into another browser: settings replaced, quotes merged without duplicates", async () => {
      chrome.storage.local._seed({ hushdoom_enabled_platforms: ["youtube", "reddit"], hushdoom_hide_short_videos: true, hushdoom_show_quotes_on_blocked: false })
      await saveCustomQuotes([{ text: "Stay hungry", author: "Jobs" }, { text: "Less, but better", author: "Rams" }])
      const file = JSON.stringify(await createBackup("1.0.2"))

      chrome = installFakeChrome({ local: { hushdoom_enabled_platforms: ["x"] } })
      await saveCustomQuotes([{ text: "Less, but better", author: "Rams" }, { text: "Mine", author: "Me" }])

      const result = await applyBackup(parseBackup(file))
      expect(result).toEqual({ settingsCount: 6, quotesAdded: 1, quotesSkipped: 1 })
      const local = chrome.storage.local._dump()
      expect(local.hushdoom_enabled_platforms).toEqual(["youtube", "reddit"])
      expect(local.hushdoom_hide_short_videos).toBe(true)
      expect(local.hushdoom_show_quotes_on_blocked).toBe(false)
      expect((await loadCustomQuotes()).map((q) => q.text)).toEqual(["Less, but better", "Mine", "Stay hungry"])
   })

   test("settings missing from the file are left as they are", async () => {
      chrome.storage.local._seed({ hushdoom_enabled_platforms: ["x"], hushdoom_hide_short_videos: true })
      const result = await applyBackup(parseBackup(backupOf({ settings: { enabledPlatforms: ["github"] } })))
      expect(result.settingsCount).toBe(1)
      expect(chrome.storage.local._dump()).toEqual({ hushdoom_enabled_platforms: ["github"], hushdoom_hide_short_videos: true })
   })

   test("if the quotes can't be saved (sync storage full), the settings aren't changed either", async () => {
      chrome.storage.local._seed({ hushdoom_enabled_platforms: ["github"] })
      chrome.storage.sync.set.mockRejectedValueOnce(new Error("QUOTA_BYTES quota exceeded"))
      const file = backupOf({ settings: { enabledPlatforms: ["youtube"] }, customQuotes: [{ text: "new", author: "x" }] })
      await expect(applyBackup(parseBackup(file))).rejects.toThrow("sync storage for Hushdoom is full")
      expect(chrome.storage.local._dump().hushdoom_enabled_platforms).toEqual(["github"])
   })
})

describe("validation", () => {
   test("files that aren't backups are rejected with a clear message", () => {
      expect(() => parseBackup("not json")).toThrow("This file isn't valid JSON.")
      expect(() => parseBackup("null")).toThrow("This file isn't a Hushdoom backup.")
      expect(() => parseBackup(JSON.stringify({ hello: 1 }))).toThrow("This file isn't a Hushdoom backup.")
      expect(() => parseBackup(backupOf({ version: 99 }))).toThrow("made by a newer version of Hushdoom")
      expect(() => parseBackup(backupOf({ version: "1" }))).toThrow("made by a newer version of Hushdoom")
   })

   test("bad fields are dropped, long quotes trimmed, nothing unknown passes through", () => {
      const parsed = parseBackup(backupOf({
         settings: {
            enabledPlatforms: ["youtube", "myspace", "youtube", 5],
            hideShortVideos: "yes",
            schedule: { enabled: true, days: [9], start: "99:99" },
            extra: "ignored",
         },
         customQuotes: [{ text: "  ok  ", author: " A " }, { text: "" }, { author: "no text" }, "string", null, { text: "x".repeat(5000), author: 7 }],
      }))
      expect(parsed.settings).toEqual({
         enabledPlatforms: ["youtube"],
         schedule: { enabled: true, days: [], start: "09:00", end: "17:00" },
      })
      expect(parsed.customQuotes).toEqual([{ text: "ok", author: "A" }, { text: "x".repeat(1000), author: "" }])
   })

   test("an empty but valid backup changes nothing", async () => {
      const result = await applyBackup(parseBackup(backupOf({})))
      expect(result).toEqual({ settingsCount: 0, quotesAdded: 0, quotesSkipped: 0 })
      expect(chrome.storage.local.set).not.toHaveBeenCalled()
      expect(chrome.storage.sync.set).not.toHaveBeenCalled()
   })
})
