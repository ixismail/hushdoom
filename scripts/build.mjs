// BUILDS HUSHDOOM FOR ONE OR MORE BROWSERS, EACH INTO ITS OWN FOLDER UNDER dist/.
//
//   node scripts/build.mjs                    every browser
//   node scripts/build.mjs firefox safari     just these
//   node scripts/build.mjs --zip              also zip each build into packages/, ready to upload
//
// WITH --zip AND FIREFOX, A ZIP OF THE SOURCE CODE IS MADE TOO: addons.mozilla.org ASKS FOR IT
// BECAUSE THE BUILT CODE IS BUNDLED AND MINIFIED.
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const ALL = ["chrome", "edge", "firefox", "safari"]
const args = process.argv.slice(2)
const zip = args.includes("--zip")
const targets = args.filter((a) => !a.startsWith("--"))
const unknown = targets.filter((t) => !ALL.includes(t))
if (unknown.length) fail(`Unknown browser: ${unknown.join(", ")}. Use any of: ${ALL.join(", ")}`)

const { version } = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"))

function run(command, args, env = {}) {
   const result = spawnSync(command, args, { cwd: root, stdio: "inherit", env: { ...process.env, ...env } })
   if (result.status !== 0) fail(`Failed: ${command} ${args.join(" ")}`)
}

function fail(message) {
   console.error(message)
   process.exit(1)
}

for (const target of targets.length ? targets : ALL) {
   console.log(`\n=== ${target} ===`)
   run(process.execPath, ["node_modules/vite/bin/vite.js", "build"], { TARGET: target })
   if (!zip) continue
   run(process.execPath, [
      "node_modules/web-ext/bin/web-ext.js", "build",
      "--source-dir", `dist/${target}`,
      "--artifacts-dir", "packages",
      "--filename", `hushdoom-${target}-${version}.zip`,
      "--overwrite-dest",
   ])
   if (target === "firefox") {
      run("git", ["archive", "--format=zip", "-o", `packages/hushdoom-source-${version}.zip`, "HEAD"])
      console.log(`Source code for the AMO review: packages/hushdoom-source-${version}.zip (last commit only)`)
   }
}
