// FAKE COPIES OF THE SUPPORTED SITES. PLAYWRIGHT ANSWERS REQUESTS TO THE REAL ADDRESSES
// (https://www.youtube.com/ …) WITH SMALL PAGES, SO CHROME RUNS THE CONTENT SCRIPT EXACTLY AS
// ON THE REAL SITE, BUT NOTHING GOES OVER THE NETWORK AND EVERY RUN IS THE SAME.
import { FEED_SELECTORS, HOST_TO_ID, isFeedPage } from "../../src/constants/feeds.js"

// THE ADDRESS OF EACH PLATFORM'S MAIN FEED PAGE, AND A PAGE WITHOUT A FEED (A PROFILE)
export const SITES = {
   facebook: { feed: "https://www.facebook.com/", other: "https://www.facebook.com/zuck" },
   instagram: { feed: "https://www.instagram.com/", other: "https://www.instagram.com/someuser/" },
   youtube: { feed: "https://www.youtube.com/", other: "https://www.youtube.com/watch?v=abc123" },
   reddit: { feed: "https://www.reddit.com/", other: "https://www.reddit.com/r/javascript/" },
   twitter: { feed: "https://x.com/home", other: "https://x.com/someuser" },
   github: { feed: "https://github.com/", other: "https://github.com/someuser/somerepo" },
   linkedin: { feed: "https://www.linkedin.com/feed/", other: "https://www.linkedin.com/in/someone/" },
   threads: { feed: "https://www.threads.com/", other: "https://www.threads.com/@someone" },
   tiktok: { feed: "https://www.tiktok.com/foryou", other: "https://www.tiktok.com/@someone" },
   snapchat: { feed: "https://www.snapchat.com/spotlight", other: "https://www.snapchat.com/add/someone" },
   pinterest: { feed: "https://www.pinterest.com/", other: "https://www.pinterest.com/pin/123/" },
   tumblr: { feed: "https://www.tumblr.com/dashboard", other: "https://www.tumblr.com/someblog" },
   bluesky: { feed: "https://bsky.app/", other: "https://bsky.app/profile/someone.bsky.social" },
}

export const platformOf = (url) => HOST_TO_ID[new URL(url).hostname]
export const feedSelectorOf = (platformId) => FEED_SELECTORS[platformId].split(",")[0].trim()
export const isFeedUrl = (url) => isFeedPage(platformOf(url), new URL(url).pathname)

const escapeAttr = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;")

// BUILD AN ELEMENT THAT MATCHES A SIMPLE SELECTOR LIKE `div.a.b`, `#id`, `main` OR `[role='main']`
export function elementFor(selector, inner = "", extraAttrs = "") {
   const tag = /^[a-z][\w-]*/i.exec(selector)?.[0] ?? "div"
   const id = /#([\w-]+)/.exec(selector)?.[1]
   const classes = [...selector.matchAll(/\.([\w-]+)/g)].map((m) => m[1])
   const attrs = [...selector.matchAll(/\[([\w-]+)(?:=(["']?)([^"'\]]*)\2)?\]/g)].map(([, name, , value = ""]) => `${name}="${escapeAttr(value)}"`)
   if (id) attrs.push(`id="${id}"`)
   if (classes.length) attrs.push(`class="${classes.join(" ")}"`)
   return `<${tag} ${attrs.join(" ")} ${extraAttrs}>${inner}</${tag}>`
}

// A PAGE WITH THE PLATFORM'S FEED (IF withFeed) BETWEEN A HEADER AND A SIDEBAR
export function fakePage(platformId, { withFeed = true, body = "", background = "#ffffff" } = {}) {
   const posts = Array.from({ length: 5 }, (_, i) => `<article class="post">Post ${i + 1}</article>`).join("")
   const feed = withFeed ? elementFor(feedSelectorOf(platformId), posts, `data-test-feed=""`) : ""
   return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Fake ${platformId}</title></head>
<body style="margin:0;background:${background};font-family:sans-serif">
   <header id="test-header">Header</header>
   <div id="test-layout">${feed}${body}</div>
   <aside id="test-sidebar">Sidebar</aside>
</body></html>`
}

// SERVE FAKE PAGES FOR EVERY http(s) REQUEST IN THE CONTEXT. pages: { "https://x.com/home": html | (url) => html }
// ANYTHING ELSE GETS AN EMPTY 404, SO A TEST CAN NEVER REACH THE REAL SITE.
export async function serveFakeSites(context, pages = {}) {
   await context.route(/^https?:\/\//, async (route) => {
      const url = route.request().url()
      const match = pages[url] ?? pages[url.replace(/\?.*$/, "")]
      if (match === undefined) return route.fulfill({ status: 404, body: "" })
      const body = typeof match === "function" ? match(url) : match
      await route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body })
   })
}

// IN THE PAGE: IS THE FEED HIDDEN, AND IS THE QUOTE CARD THERE?
export const feedState = (page) => page.evaluate(() => {
   const feed = document.querySelector("[data-test-feed]")
   return {
      feedFound: !!feed,
      feedHidden: feed ? getComputedStyle(feed).display === "none" : null,
      card: !!document.querySelector("[data-hushdoom-extension-link]"),
      cardVisible: (() => {
         const card = document.querySelector("[data-hushdoom-extension-link]")
         return !!card && getComputedStyle(card).display !== "none"
      })(),
      notice: !!document.getElementById("hushdoom-feed-not-found"),
   }
})
