// PLAYWRIGHT FIXTURES: CHROMIUM (OR EDGE) WITH THE BUILT EXTENSION LOADED, AND HELPERS TO READ
// AND CHANGE ITS SETTINGS THROUGH THE SERVICE WORKER (THE SAME chrome.storage THE EXTENSION USES)
import { test as base, chromium, expect } from "@playwright/test"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

export const test = base.extend({
   // WHICH BUILD TO LOAD (dist/<target>) AND WHICH BROWSER TO LOAD IT INTO; PROJECTS IN
   // playwright.config.js SET THESE. channel "chromium" ALLOWS EXTENSIONS IN HEADLESS MODE.
   target: ["chrome", { option: true }],
   browserChannel: ["chromium", { option: true }],

   // EXTENSIONS ONLY LOAD IN A PERSISTENT CONTEXT
   context: async ({ target, browserChannel }, use) => {
      const extensionPath = path.join(root, "dist", target)
      if (!fs.existsSync(path.join(extensionPath, "manifest.json"))) {
         throw new Error(`dist/${target} not found: run \`npm run build:${target}\` first (npm run test:e2e does this for you).`)
      }
      const context = await chromium.launchPersistentContext("", {
         channel: browserChannel,
         headless: !process.env.HEADED,
         args: [
            `--disable-extensions-except=${extensionPath}`,
            `--load-extension=${extensionPath}`,
         ],
      })
      await use(context)
      await context.close()
   },

   serviceWorker: async ({ context }, use) => {
      let [worker] = context.serviceWorkers()
      if (!worker) worker = await context.waitForEvent("serviceworker")
      await use(worker)
   },

   extensionId: async ({ serviceWorker }, use) => {
      await use(serviceWorker.url().split("/")[2])
   },

   // await storage.set({ hushdoom_enabled_platforms: ["youtube"] }); await storage.get("hushdoom_stats")
   storage: async ({ serviceWorker }, use) => {
      await use({
         set: (items) => serviceWorker.evaluate((i) => chrome.storage.local.set(i), items),
         get: (key) => serviceWorker.evaluate(async (k) => (await chrome.storage.local.get(k))[k], key),
         syncSet: (items) => serviceWorker.evaluate((i) => chrome.storage.sync.set(i), items),
      })
   },
})

export { expect }
