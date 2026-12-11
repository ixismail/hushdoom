import {
   CUSTOM_QUOTES_STORAGE_KEY,
   CUSTOM_QUOTES_CHUNK_COUNT_KEY,
   CUSTOM_QUOTES_CHUNK_KEY_PREFIX,
} from "../constants/constants";

// CHROME LIMITS EACH SYNC ITEM TO 8192 BYTES (KEY LENGTH + JSON OF THE VALUE).
// CUSTOM QUOTES ARE SPLIT ACROSS SEVERAL ITEMS SO THE LIST IS NOT CAPPED BY ONE ITEM.
const MAX_ITEM_BYTES = 8192
const SAFETY_MARGIN_BYTES = 64

const encoder = new TextEncoder()
const byteLength = (str) => encoder.encode(str).length

const chunkKey = (index) => `${CUSTOM_QUOTES_CHUNK_KEY_PREFIX}${index}`

const isSyncAvailable = () => typeof chrome !== "undefined" && !!chrome.storage?.sync

// SPLIT THE QUOTES INTO CHUNKS THAT EACH FIT IN ONE SYNC ITEM
function splitIntoChunks(quotes) {
   const chunks = []
   let current = []

   for (const quote of quotes) {
      const candidate = [...current, quote]
      // THE LONGEST KEY IS USED SO THE ESTIMATE IS NEVER TOO SMALL
      const size = byteLength(chunkKey(quotes.length)) + byteLength(JSON.stringify(candidate))

      if (size <= MAX_ITEM_BYTES - SAFETY_MARGIN_BYTES) {
         current = candidate
         continue
      }

      if (current.length === 0) {
         throw new Error("This quote is too long to save. Please shorten it and try again.")
      }

      chunks.push(current)
      current = [quote]

      const singleSize = byteLength(chunkKey(quotes.length)) + byteLength(JSON.stringify(current))
      if (singleSize > MAX_ITEM_BYTES - SAFETY_MARGIN_BYTES) {
         throw new Error("This quote is too long to save. Please shorten it and try again.")
      }
   }

   if (current.length > 0) chunks.push(current)
   return chunks
}

// READ CUSTOM QUOTES FROM SYNC STORAGE (CHUNKED FORMAT, OR THE OLD SINGLE-ITEM FORMAT)
export async function loadCustomQuotes() {
   if (!isSyncAvailable()) return []

   const meta = await chrome.storage.sync.get([CUSTOM_QUOTES_CHUNK_COUNT_KEY, CUSTOM_QUOTES_STORAGE_KEY])
   const count = meta[CUSTOM_QUOTES_CHUNK_COUNT_KEY]

   // OLD FORMAT: ALL QUOTES IN ONE ITEM (MOVED TO THE CHUNKED FORMAT ON THE NEXT SAVE)
   if (typeof count !== "number") {
      const legacy = meta[CUSTOM_QUOTES_STORAGE_KEY]
      return Array.isArray(legacy) ? legacy : []
   }

   const keys = Array.from({ length: count }, (_, i) => chunkKey(i))
   const result = await chrome.storage.sync.get(keys)

   return keys.flatMap((key) => (Array.isArray(result[key]) ? result[key] : []))
}

// SAVE CUSTOM QUOTES TO SYNC STORAGE. THROWS A USER-FRIENDLY ERROR IF CHROME REFUSES THE WRITE.
export async function saveCustomQuotes(quotes) {
   if (!isSyncAvailable()) return

   const chunks = splitIntoChunks(quotes)

   const previous = await chrome.storage.sync.get(CUSTOM_QUOTES_CHUNK_COUNT_KEY)
   const previousCount = typeof previous[CUSTOM_QUOTES_CHUNK_COUNT_KEY] === "number"
      ? previous[CUSTOM_QUOTES_CHUNK_COUNT_KEY]
      : 0

   const items = { [CUSTOM_QUOTES_CHUNK_COUNT_KEY]: chunks.length }
   chunks.forEach((chunk, i) => { items[chunkKey(i)] = chunk })

   try {
      // ONE CALL, SO EITHER ALL CHUNKS AND THE COUNT ARE WRITTEN OR NOTHING IS
      await chrome.storage.sync.set(items)
   } catch (error) {
      const reason = String(error?.message || error)
      if (reason.includes("QUOTA")) {
         throw new Error("Chrome's sync storage for Hushdoom is full. Remove some custom quotes and try again.")
      }
      throw new Error(`Couldn't save your quotes: ${reason}`)
   }

   // CLEAN UP CHUNKS THAT ARE NO LONGER USED AND THE OLD SINGLE-ITEM KEY
   const staleKeys = [CUSTOM_QUOTES_STORAGE_KEY]
   for (let i = chunks.length; i < previousCount; i++) staleKeys.push(chunkKey(i))
   await chrome.storage.sync.remove(staleKeys)
}
