// PLAYWRIGHT FIXTURES: A BROWSER WITH THE BUILT EXTENSION LOADED, AND HELPERS TO READ AND CHANGE
// ITS SETTINGS (THE SAME chrome.storage THE EXTENSION USES).
//
// - CHROME AND EDGE: THE EXTENSION LOADS WITH --load-extension; SETTINGS GO THROUGH ITS SERVICE WORKER.
// - FIREFOX: PLAYWRIGHT CAN'T LOAD FIREFOX ADD-ONS, SO FIREFOX'S DEBUGGER INSTALLS IT AND RUNS
//   CODE IN ITS BACKGROUND PAGE (support/firefoxAddon.js). PLAYWRIGHT'S FIREFOX CAN'T OPEN
//   moz-extension:// PAGES EITHER, SO TESTS OF THE POPUP AND SETTINGS PAGE ARE SKIPPED THERE.
import { test as base, chromium, firefox, expect } from "@playwright/test"
import fs from "node:fs"
import net from "node:net"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { FirefoxDebugger } from "./support/firefoxAddon.js"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const FIREFOX_ADDON_ID = "hushdoom@hushdoom" // vite.config.js FIREFOX_ADDON_ID

export const test = base.extend({
   // WHICH BUILD TO LOAD (dist/<target>) AND, FOR CHROME AND EDGE, WHICH BROWSER TO LOAD IT INTO;
   // PROJECTS IN playwright.config.js SET THESE. channel "chromium" ALLOWS EXTENSIONS IN HEADLESS MODE.
   target: ["chrome", { option: true }],
   browserChannel: ["chromium", { option: true }],

   extensionPath: async ({ target }, use) => {
      const extensionPath = path.join(root, "dist", target)
      if (!fs.existsSync(path.join(extensionPath, "manifest.json"))) {
         throw new Error(`dist/${target} not found: run \`npm run build:${target}\` first (npm run test:e2e does this for you).`)
      }
      await use(extensionPath)
   },

   // FIREFOX ONLY: FIREFOX ITSELF AND A DEBUGGER CONNECTION WITH THE ADD-ON INSTALLED
   firefoxAddon: async ({ target, extensionPath }, use) => {
      if (target !== "firefox") return use(null)
      const port = await freePort()
      const browser = await firefox.launch({
         headless: !process.env.HEADED,
         args: ["-start-debugger-server", String(port)],
         firefoxUserPrefs: {
            "devtools.debugger.remote-enabled": true,
            "devtools.debugger.prompt-connection": false,
            "devtools.chrome.enabled": true,
         },
      })
      const debuggerClient = await FirefoxDebugger.connect(port)
      const id = await debuggerClient.installTemporaryAddon(extensionPath)
      await use({ browser, id, evaluate: (expression) => debuggerClient.evaluate(id, expression) })
      debuggerClient.close()
      await browser.close()
   },

   context: async ({ target, browserChannel, extensionPath, firefoxAddon }, use) => {
      if (target === "firefox") {
         const context = await firefoxAddon.browser.newContext()
         await use(context)
         await context.close()
         return
      }
      // CHROMIUM EXTENSIONS ONLY LOAD IN A PERSISTENT CONTEXT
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

   serviceWorker: async ({ target, context }, use) => {
      test.skip(target === "firefox", "Firefox runs the background script as an event page, not a service worker")
      let [worker] = context.serviceWorkers()
      if (!worker) worker = await context.waitForEvent("serviceworker")
      await use(worker)
   },

   extensionId: async ({ target, serviceWorker }, use) => {
      test.skip(target === "firefox", "Playwright's Firefox can't open moz-extension:// pages")
      await use(serviceWorker.url().split("/")[2])
   },

   // await storage.set({ hushdoom_enabled_platforms: ["youtube"] }); await storage.get("hushdoom_stats")
   storage: async ({ target, context, firefoxAddon }, use) => {
      if (target === "firefox") {
         const json = (value) => JSON.stringify(value)
         await use({
            set: (items) => firefoxAddon.evaluate(`chrome.storage.local.set(${json(items)})`),
            get: async (key) => (await firefoxAddon.evaluate(`chrome.storage.local.get(${json(key)}).then((r) => r[${json(key)}])`)) ?? undefined,
            syncSet: (items) => firefoxAddon.evaluate(`chrome.storage.sync.set(${json(items)})`),
         })
         return
      }
      let [serviceWorker] = context.serviceWorkers()
      if (!serviceWorker) serviceWorker = await context.waitForEvent("serviceworker")
      await use({
         set: (items) => serviceWorker.evaluate((i) => chrome.storage.local.set(i), items),
         get: (key) => serviceWorker.evaluate(async (k) => (await chrome.storage.local.get(k))[k], key),
         syncSet: (items) => serviceWorker.evaluate((i) => chrome.storage.sync.set(i), items),
      })
   },
})

// A PORT NOTHING ELSE IS LISTENING ON, FOR FIREFOX'S DEBUGGER SERVER
function freePort() {
   return new Promise((resolve, reject) => {
      const server = net.createServer()
      server.once("error", reject)
      server.listen(0, "127.0.0.1", () => {
         const { port } = server.address()
         server.close(() => resolve(port))
      })
   })
}

export { expect }
