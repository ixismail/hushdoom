// MAC ONLY: BUILDS HUSHDOOM FOR SAFARI AND WRAPS IT IN AN XCODE PROJECT (safari/), WHICH IS HOW
// SAFARI EXTENSIONS SHIP: INSIDE A SMALL macOS / iOS APP. NEEDS XCODE.
//
//   SAFARI_BUNDLE_ID=com.yourname.Hushdoom npm run package:safari
//
// THE PROJECT IS REBUILT FROM SCRATCH EACH TIME, WITH THE EXTENSION FILES COPIED IN: THE BUILT
// FILE NAMES CHANGE ON EVERY BUILD, SO A PROJECT THAT ONLY REFERENCED THEM WOULD GO STALE. DON'T
// EDIT THE PROJECT BY HAND; CHANGE THIS SCRIPT INSTEAD.
import { spawnSync } from "node:child_process"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const APP_NAME = "Hushdoom"

if (process.platform !== "darwin") fail("Safari extensions can only be packaged on a Mac with Xcode installed.")

// THE CONVERTER NAMES THE APP's BUNDLE ID AFTER THE APP NAME, SO KEEPING THE LAST PART EQUAL TO
// APP_NAME STOPS THE APP AND EXTENSION IDs FROM DISAGREEING (WHICH XCODE REJECTS)
const bundleId = process.env.SAFARI_BUNDLE_ID
if (!bundleId) fail(`Set SAFARI_BUNDLE_ID to your reverse-domain app ID, e.g. SAFARI_BUNDLE_ID=com.yourname.${APP_NAME}`)
if (!bundleId.endsWith(`.${APP_NAME}`)) fail(`SAFARI_BUNDLE_ID should end in ".${APP_NAME}" (got ${bundleId})`)

run(process.execPath, ["scripts/build.mjs", "safari"])
run("xcrun", [
   "safari-web-extension-converter", "dist/safari",
   "--project-location", "safari",
   "--app-name", APP_NAME,
   "--bundle-identifier", bundleId,
   "--swift",
   "--copy-resources",
   "--force",
   "--no-open",
   "--no-prompt",
])
console.log(`\nDone. Open safari/${APP_NAME}/${APP_NAME}.xcodeproj in Xcode, pick the macOS (or iOS) scheme and press Run.`)
console.log("Then in Safari: Settings > Advanced > Show features for web developers, Develop > Allow Unsigned Extensions,")
console.log(`and switch ${APP_NAME} on in Settings > Extensions.`)

function run(command, args) {
   const result = spawnSync(command, args, { cwd: root, stdio: "inherit" })
   if (result.status !== 0) fail(`Failed: ${command} ${args.join(" ")}`)
}

function fail(message) {
   console.error(message)
   process.exit(1)
}
