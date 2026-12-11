// CUSTOM QUOTES IN chrome.storage.sync: SPLIT ACROSS ITEMS SO THE LIST ISN'T CAPPED AT ONE
// 8 KB ITEM, MIGRATED FROM THE OLD SINGLE-ITEM FORMAT, AND CLEAR ERRORS WHEN CHROME REFUSES
import { beforeEach, describe, expect, test } from "vitest"
import { loadCustomQuotes, saveCustomQuotes } from "../../src/utils/customQuotesStorage"
import { installFakeChrome } from "./helpers/fakeChrome"

const quote = (i, length = 200) => ({ text: `Quote ${i} `.padEnd(length, "x"), author: `Author ${i}` })
const quotes = (n, length) => Array.from({ length: n }, (_, i) => quote(i, length))

let chrome
beforeEach(() => { chrome = installFakeChrome() })

describe("saving and loading", () => {
   test("an empty store has no quotes", async () => {
      expect(await loadCustomQuotes()).toEqual([])
   })

   test("a short list round-trips in one chunk", async () => {
      await saveCustomQuotes(quotes(3))
      expect(chrome.storage.sync._dump().hushdoom_custom_quotes_count).toBe(1)
      expect(await loadCustomQuotes()).toEqual(quotes(3))
   })

   test("a list bigger than one 8 KB item is split into chunks that each fit", async () => {
      const many = quotes(100, 500) // ~55 KB
      await saveCustomQuotes(many)
      const stored = chrome.storage.sync._dump()
      expect(stored.hushdoom_custom_quotes_count).toBeGreaterThan(5)
      expect(await loadCustomQuotes()).toEqual(many) // SAME QUOTES, SAME ORDER
   })

   test("unicode is measured in bytes, not characters", async () => {
      const emoji = Array.from({ length: 40 }, (_, i) => ({ text: `${i} ` + "🌿".repeat(240), author: "" })) // ~1 KB EACH
      await saveCustomQuotes(emoji)
      expect(await loadCustomQuotes()).toEqual(emoji)
   })

   test("removing quotes deletes the chunks that are no longer used", async () => {
      await saveCustomQuotes(quotes(100, 500))
      await saveCustomQuotes(quotes(2))
      const keys = Object.keys(chrome.storage.sync._dump()).sort()
      expect(keys).toEqual(["hushdoom_custom_quotes_0", "hushdoom_custom_quotes_count"])
      expect(await loadCustomQuotes()).toEqual(quotes(2))
   })

   test("an empty list clears everything", async () => {
      await saveCustomQuotes(quotes(3))
      await saveCustomQuotes([])
      expect(await loadCustomQuotes()).toEqual([])
      expect(Object.keys(chrome.storage.sync._dump())).toEqual(["hushdoom_custom_quotes_count"])
   })
})

describe("old single-item format", () => {
   test("is read as before", async () => {
      chrome.storage.sync._seed({ hushdoom_custom_quotes: quotes(2) })
      expect(await loadCustomQuotes()).toEqual(quotes(2))
   })

   test("is moved to the chunked format on the next save", async () => {
      chrome.storage.sync._seed({ hushdoom_custom_quotes: quotes(2) })
      await saveCustomQuotes([...(await loadCustomQuotes()), quote(9)])
      const stored = chrome.storage.sync._dump()
      expect(stored).not.toHaveProperty("hushdoom_custom_quotes")
      expect(await loadCustomQuotes()).toEqual([...quotes(2), quote(9)])
   })

   test("corrupt data is ignored", async () => {
      chrome.storage.sync._seed({ hushdoom_custom_quotes: "oops" })
      expect(await loadCustomQuotes()).toEqual([])
   })
})

describe("errors", () => {
   test("a single quote too big for one item is refused with a clear message", async () => {
      await expect(saveCustomQuotes([quote(0, 9000)])).rejects.toThrow("This quote is too long to save")
   })

   test("when sync storage is full, nothing is changed and the message says what to do", async () => {
      await saveCustomQuotes(quotes(3))
      await expect(saveCustomQuotes(quotes(250, 500))).rejects.toThrow( // ~140 KB, OVER THE 100 KB TOTAL
         "Chrome's sync storage for Hushdoom is full. Remove some custom quotes and try again.",
      )
      expect(await loadCustomQuotes()).toEqual(quotes(3))
   })

   test("other write failures are reported with Chrome's reason", async () => {
      chrome.storage.sync.set.mockRejectedValueOnce(new Error("MAX_WRITE_OPERATIONS_PER_MINUTE"))
      await expect(saveCustomQuotes(quotes(1))).rejects.toThrow("Couldn't save your quotes: MAX_WRITE_OPERATIONS_PER_MINUTE")
   })

   test("works (as a no-op) where sync storage isn't available", async () => {
      delete globalThis.chrome.storage.sync
      await expect(saveCustomQuotes(quotes(1))).resolves.toBeUndefined()
      expect(await loadCustomQuotes()).toEqual([])
   })
})
