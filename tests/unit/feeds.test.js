// HOSTNAME-TO-PLATFORM MAPPING, FEED SELECTORS AND FEED PAGES
import { describe, expect, test } from "vitest"
import manifest from "../../manifest.json"
import { PLATFORMS } from "../../src/constants/plateforms"
import { FEED_PAGES, FEED_SELECTORS, HOST_TO_ID, SHORT_VIDEO_SELECTORS, getShortsRedirect, isFeedPage } from "../../src/constants/feeds"

const platformIds = PLATFORMS.map((p) => p.id)

// "*://*.youtube.com/*" -> MATCHES "youtube.com" AND ANY SUBDOMAIN
function matchesPattern(hostname, pattern) {
   const host = /^\*:\/\/(.+?)\/\*$/.exec(pattern)?.[1]
   if (!host) return false
   if (host.startsWith("*.")) {
      const base = host.slice(2)
      return hostname === base || hostname.endsWith(`.${base}`)
   }
   return hostname === host
}

describe("hostname to platform mapping", () => {
   test.each([
      ["www.youtube.com", "youtube"],
      ["youtube.com", "youtube"],
      ["www.instagram.com", "instagram"],
      ["x.com", "twitter"],
      ["www.x.com", "twitter"],
      ["twitter.com", "twitter"],
      ["www.twitter.com", "twitter"],
      ["www.facebook.com", "facebook"],
      ["www.linkedin.com", "linkedin"],
      ["github.com", "github"],
      ["www.threads.com", "threads"],
      ["www.tiktok.com", "tiktok"],
      ["www.snapchat.com", "snapchat"],
      ["www.pinterest.com", "pinterest"],
      ["www.reddit.com", "reddit"],
      ["www.tumblr.com", "tumblr"],
      ["bsky.app", "bluesky"],
   ])("%s -> %s", (hostname, platformId) => {
      expect(HOST_TO_ID[hostname]).toBe(platformId)
   })

   test("unknown and look-alike hostnames are not mapped", () => {
      for (const host of ["example.com", "notyoutube.com", "youtube.com.evil.test", "m.youtube.com", "old.reddit.com", ""]) {
         expect(HOST_TO_ID[host]).toBeUndefined()
      }
   })

   test("every hostname maps to a platform shown in the settings", () => {
      for (const platformId of Object.values(HOST_TO_ID)) expect(platformIds).toContain(platformId)
   })

   test("every platform has at least one hostname, a feed selector and feed pages", () => {
      for (const id of platformIds) {
         expect(Object.values(HOST_TO_ID), id).toContain(id)
         expect(typeof FEED_SELECTORS[id], id).toBe("string")
         expect(FEED_PAGES[id]?.length, id).toBeGreaterThan(0)
      }
      expect(Object.keys(FEED_SELECTORS).sort()).toEqual([...platformIds].sort())
   })

   test("the manifest injects the content script on every mapped hostname", () => {
      const patterns = manifest.content_scripts[0].matches
      for (const hostname of Object.keys(HOST_TO_ID)) {
         expect(patterns.some((p) => matchesPattern(hostname, p)), hostname).toBe(true)
      }
   })

   test("the extension still asks for a single permission", () => {
      expect(manifest.permissions).toEqual(["storage"])
      expect(manifest.host_permissions).toBeUndefined()
   })
})

describe("feed selectors", () => {
   test("every feed selector and short-video selector is valid CSS", () => {
      const all = [...Object.values(FEED_SELECTORS), ...Object.values(SHORT_VIDEO_SELECTORS).flat()]
      for (const selector of all) expect(() => document.querySelector(selector), selector).not.toThrow()
   })

   test("there is one selector per platform (no duplicate keys silently overriding)", () => {
      // A DUPLICATE KEY IN THE OBJECT LITERAL WOULD LEAVE FEWER ENTRIES THAN PLATFORMS
      expect(Object.keys(FEED_SELECTORS)).toHaveLength(PLATFORMS.length)
   })
})

describe("feed pages", () => {
   const feed = {
      facebook: ["/", "/home.php"],
      instagram: ["/", "/explore/", "/reels/", "/reels/ABC123/"],
      youtube: ["/"],
      reddit: ["/", "/best/", "/hot", "/new/", "/r/popular/", "/r/all/top/", "/r/Popular"],
      twitter: ["/home"],
      github: ["/", "/dashboard"],
      linkedin: ["/feed/", "/feed"],
      threads: ["/"],
      tiktok: ["/", "/foryou"],
      snapchat: ["/", "/spotlight", "/spotlight/xyz", "/discover"],
      pinterest: ["/"],
      tumblr: ["/dashboard", "/dashboard/following"],
      bluesky: ["/"],
   }
   const notFeed = {
      facebook: ["/messages/t/123", "/someuser", "/groups/abc", "/marketplace/"],
      instagram: ["/someuser/", "/p/ABC/", "/direct/inbox/", "/explore/tags/cats/", "/accounts/edit/"],
      youtube: ["/watch", "/results", "/@channel", "/feed/subscriptions", "/shorts/abc", "/playlist"],
      reddit: ["/r/javascript/", "/r/javascript/comments/x/y/", "/user/foo/", "/search/", "/message/inbox"],
      twitter: ["/", "/explore", "/search", "/someone", "/messages", "/i/bookmarks", "/user/status/1"],
      github: ["/Ismail-047/hushdoom", "/notifications", "/settings/profile", "/search"],
      linkedin: ["/in/someone/", "/feed/update/urn:li:activity:1/", "/messaging/", "/jobs/", "/search/results/all/"],
      threads: ["/@user", "/search", "/@user/post/abc"],
      tiktok: ["/@user", "/@user/video/1", "/search", "/messages"],
      snapchat: ["/web", "/web/abc", "/add/user"],
      pinterest: ["/pin/123/", "/search/pins/", "/someuser/"],
      tumblr: ["/someblog", "/search/cats", "/inbox", "/settings/account"],
      bluesky: ["/profile/a.bsky.social", "/search", "/messages", "/notifications"],
   }

   for (const [id, paths] of Object.entries(feed)) {
      test(`${id}: feed pages`, () => {
         for (const path of paths) expect(isFeedPage(id, path), path).toBe(true)
      })
   }
   for (const [id, paths] of Object.entries(notFeed)) {
      test(`${id}: profiles, posts, search and messages are not feed pages`, () => {
         for (const path of paths) expect(isFeedPage(id, path), path).toBe(false)
      })
   }

   test("unknown platforms have no feed pages", () => {
      expect(isFeedPage("myspace", "/")).toBe(false)
   })
})

describe("YouTube Shorts redirect", () => {
   test("a Shorts page opens in the normal player", () => {
      expect(getShortsRedirect("youtube", "/shorts/abc_D-1")).toBe("/watch?v=abc_D-1")
   })
   test("other pages and platforms are not redirected", () => {
      expect(getShortsRedirect("youtube", "/watch")).toBeNull()
      expect(getShortsRedirect("youtube", "/shorts/")).toBeNull()
      expect(getShortsRedirect("instagram", "/shorts/abc")).toBeNull()
   })
})
