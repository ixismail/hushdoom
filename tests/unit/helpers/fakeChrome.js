// A FAKE `chrome` API FOR UNIT TESTS. IT BEHAVES LIKE THE REAL ONE WHERE IT MATTERS:
// - storage.local / storage.sync support callbacks and promises and fire storage.onChanged
// - storage.sync enforces Chrome's quotas (8,192 bytes per item, 102,400 bytes in total)
// - listeners (onMessage, onChanged, onCommand) can be triggered from tests
import { vi } from "vitest"

const encoder = new TextEncoder()
const itemBytes = (key, value) => encoder.encode(key).length + encoder.encode(JSON.stringify(value)).length

function createStorageArea(areaName, { quota } = {}, emitChange) {
   let data = {}

   const pick = (keys) => {
      if (keys == null) return structuredClone(data)
      const list = typeof keys === "string" ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys)
      const out = {}
      for (const key of list) if (key in data) out[key] = structuredClone(data[key])
      if (!Array.isArray(keys) && typeof keys === "object") {
         for (const [key, fallback] of Object.entries(keys)) if (!(key in out)) out[key] = fallback
      }
      return out
   }

   const area = {
      get: vi.fn((keys, callback) => {
         const result = pick(keys)
         if (callback) {
            setTimeout(() => callback(result), 0)
            return undefined
         }
         return Promise.resolve(result)
      }),
      set: vi.fn(async (items) => {
         if (quota) {
            for (const [key, value] of Object.entries(items)) {
               if (itemBytes(key, value) > quota.perItem) throw new Error("QUOTA_BYTES_PER_ITEM quota exceeded")
            }
            const next = { ...data, ...items }
            const total = Object.entries(next).reduce((sum, [k, v]) => sum + itemBytes(k, v), 0)
            if (total > quota.total) throw new Error("QUOTA_BYTES quota exceeded")
         }
         const changes = {}
         for (const [key, value] of Object.entries(items)) {
            changes[key] = { oldValue: data[key], newValue: structuredClone(value) }
            data[key] = structuredClone(value)
         }
         emitChange(changes, areaName)
      }),
      remove: vi.fn(async (keys) => {
         const changes = {}
         for (const key of typeof keys === "string" ? [keys] : keys) {
            if (key in data) changes[key] = { oldValue: data[key], newValue: undefined }
            delete data[key]
         }
         if (Object.keys(changes).length) emitChange(changes, areaName)
      }),
      // TEST HELPERS (NOT PART OF THE CHROME API)
      _dump: () => structuredClone(data),
      _seed: (items) => { data = { ...data, ...structuredClone(items) } },
   }
   return area
}

function createEvent() {
   const listeners = new Set()
   return {
      addListener: vi.fn((fn) => listeners.add(fn)),
      removeListener: vi.fn((fn) => listeners.delete(fn)),
      hasListener: (fn) => listeners.has(fn),
      _listeners: listeners,
      _emit: (...args) => [...listeners].map((fn) => fn(...args)),
   }
}

export function createFakeChrome({ local = {}, sync = {}, extensionId = "test-extension-id", version = "1.0.2" } = {}) {
   const onChanged = createEvent()
   const emitChange = (changes, area) => onChanged._emit(changes, area)

   const chrome = {
      runtime: {
         id: extensionId,
         getManifest: vi.fn(() => ({ version })),
         openOptionsPage: vi.fn(),
         sendMessage: vi.fn(() => Promise.resolve()),
         onMessage: createEvent(),
      },
      storage: {
         local: createStorageArea("local", {}, emitChange),
         sync: createStorageArea("sync", { quota: { perItem: 8192, total: 102400 } }, emitChange),
         onChanged,
      },
      tabs: {
         query: vi.fn(async () => [{ id: 1 }]),
         sendMessage: vi.fn(async () => undefined),
         create: vi.fn(),
      },
      commands: {
         getAll: vi.fn(async () => []),
         onCommand: createEvent(),
      },
      action: {
         setBadgeText: vi.fn(),
         setBadgeBackgroundColor: vi.fn(),
      },
   }

   chrome.storage.local._seed(local)
   chrome.storage.sync._seed(sync)
   return chrome
}

// INSTALL A FRESH FAKE AS globalThis.chrome AND RETURN IT
export function installFakeChrome(options) {
   const chrome = createFakeChrome(options)
   globalThis.chrome = chrome
   return chrome
}

// SEND A MESSAGE TO onMessage LISTENERS THE WAY CHROME DOES, AND RETURN THE RESPONSE (IF ANY)
export function dispatchMessage(chrome, message, sender = {}) {
   let response
   chrome.runtime.onMessage._emit(message, sender, (r) => { response = r })
   return response
}

export const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms))
