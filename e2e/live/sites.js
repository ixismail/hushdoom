import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

// THE REAL SITES THE WEEKLY CHECK VISITS.
// - critical: MOST LIKELY TO BREAK (THEIR CLASS NAMES ARE GENERATED AND CHANGE WITH EACH
//   DEPLOY). LISTED FIRST AND TAGGED @critical.
// - publicFeed: THE FEED PAGE SHOWS A REAL FEED WHEN SIGNED OUT. FOR THE OTHERS, THE SIGNED-OUT
//   PAGE IS A LOGIN OR LANDING PAGE, SO A MATCH THERE PROVES NOTHING: THEY ARE ONLY CHECKED
//   WITH A SIGNED-IN SESSION (E2E_AUTH_<ID>) AND SKIPPED OTHERWISE.
export const LIVE_SITES = [
   { id: "threads", name: "Threads", url: "https://www.threads.com/", critical: true, publicFeed: true },
   { id: "tumblr", name: "Tumblr", url: "https://www.tumblr.com/dashboard", critical: true, publicFeed: false },
   { id: "bluesky", name: "Bluesky", url: "https://bsky.app/", critical: true, publicFeed: true },
   { id: "youtube", name: "YouTube", url: "https://www.youtube.com/", publicFeed: true },
   { id: "reddit", name: "Reddit", url: "https://www.reddit.com/", publicFeed: true },
   { id: "tiktok", name: "TikTok", url: "https://www.tiktok.com/foryou", publicFeed: true },
   { id: "snapchat", name: "Snapchat", url: "https://www.snapchat.com/spotlight", publicFeed: true },
   { id: "twitter", name: "X", url: "https://x.com/home", publicFeed: false },
   { id: "instagram", name: "Instagram", url: "https://www.instagram.com/", publicFeed: false },
   { id: "facebook", name: "Facebook", url: "https://www.facebook.com/", publicFeed: false },
   { id: "linkedin", name: "LinkedIn", url: "https://www.linkedin.com/feed/", publicFeed: false },
   { id: "github", name: "GitHub", url: "https://github.com/dashboard", publicFeed: false },
   { id: "pinterest", name: "Pinterest", url: "https://www.pinterest.com/", publicFeed: false },
]

// OPTIONAL SIGNED-IN SESSION FOR A SITE: A PLAYWRIGHT STORAGE STATE (COOKIES + localStorage),
// FROM THE ENVIRONMENT VARIABLE E2E_AUTH_<ID> (e.g. E2E_AUTH_TUMBLR, USED IN CI) OR THE FILE
// e2e/.auth/<id>.json (LOCAL, GIT-IGNORED). CREATE ONE WITH `npm run test:live:login -- tumblr`.
// USE A THROWAWAY ACCOUNT, NEVER A PERSONAL ONE.

export const AUTH_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ".auth")

export function authStateFor(id) {
   const name = `E2E_AUTH_${id.toUpperCase()}`
   const file = path.join(AUTH_DIR, `${id}.json`)
   const raw = process.env[name] || (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "")
   if (!raw) return null
   try {
      return JSON.parse(raw)
   } catch {
      throw new Error(`${name} (or e2e/.auth/${id}.json) isn't valid JSON; expected a Playwright storage state.`)
   }
}
