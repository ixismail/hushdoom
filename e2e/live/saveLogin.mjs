// SAVE A SIGNED-IN SESSION FOR THE WEEKLY LIVE CHECK.
// USAGE: npm run test:live:login -- tumblr
// OPENS A BROWSER ON THE SITE; SIGN IN (WITH A THROWAWAY ACCOUNT), THEN PRESS ENTER HERE.
// THE SESSION IS SAVED TO e2e/.auth/<id>.json (GIT-IGNORED). FOR GITHUB ACTIONS, STORE IT AS
// A REPOSITORY SECRET:  gh secret set E2E_AUTH_TUMBLR < e2e/.auth/tumblr.json
import fs from "node:fs"
import path from "node:path"
import readline from "node:readline/promises"
import { chromium } from "@playwright/test"
import { LIVE_SITES, AUTH_DIR } from "./sites.js"

const id = process.argv[2]
const site = LIVE_SITES.find((s) => s.id === id)
if (!site) {
   console.error(`Usage: npm run test:live:login -- <site>\nSites: ${LIVE_SITES.map((s) => s.id).join(", ")}`)
   process.exit(1)
}

const browser = await chromium.launch({ channel: "chromium", headless: false })
const context = await browser.newContext()
const page = await context.newPage()
await page.goto(site.url)

const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
await rl.question(`Sign in to ${site.name} in the browser window, open its feed, then press Enter here… `)
rl.close()

fs.mkdirSync(AUTH_DIR, { recursive: true })
const file = path.join(AUTH_DIR, `${site.id}.json`)
await context.storageState({ path: file })
await browser.close()

console.log(`\nSaved ${path.relative(process.cwd(), file)}. It is used automatically by npm run test:live.`)
console.log(`For the weekly GitHub Actions run:  gh secret set E2E_AUTH_${site.id.toUpperCase()} < ${path.relative(process.cwd(), file)}`)
console.log("Sessions expire; if a signed-in check starts failing with \"has the session expired?\", save a new one.")
