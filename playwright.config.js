// END-TO-END TESTS: THE BUILT EXTENSION (dist/<browser>) LOADED INTO REAL CHROMIUM, EDGE OR FIREFOX.
//
// - features + timing: EVERY FEATURE, ON FAKE COPIES OF THE SUPPORTED SITES SERVED BY
//   PLAYWRIGHT (NO NETWORK, SAME RESULT EVERY RUN). RUN ON EVERY PUSH.
// - live: VISITS THE REAL SITES AND CHECKS EACH FEED SELECTOR STILL MATCHES. RUNS WEEKLY,
//   BECAUSE SITES CHANGE THEIR PAGES WITHOUT WARNING. SEE "Testing" IN README.md.
// - edge, firefox: THE FEATURE TESTS AGAIN, ON THAT BROWSER'S BUILD (EDGE MUST BE INSTALLED;
//   FIREFOX IS PLAYWRIGHT'S OWN: npx playwright install firefox).
import { defineConfig } from "@playwright/test"

export default defineConfig({
   testDir: "./e2e",
   timeout: 60_000,
   expect: { timeout: 10_000 },
   fullyParallel: true,
   workers: process.env.CI ? 2 : undefined,
   forbidOnly: !!process.env.CI,
   reporter: process.env.CI
      ? [["list"], ["html", { open: "never" }], ["json", { outputFile: "test-results/results.json" }]]
      : [["list"]],
   use: {
      trace: "retain-on-failure",
      screenshot: "only-on-failure",
   },
   projects: [
      {
         name: "features",
         testMatch: "features/**/*.spec.js",
         retries: process.env.CI ? 1 : 0,
      },
      {
         // TIMING-SENSITIVE CHECKS RUN ALONE, AFTER THE OTHER FEATURES, SO OTHER BROWSERS
         // COMPETING FOR THE CPU DON'T MAKE THEM FAIL
         name: "timing",
         testMatch: "timing/**/*.spec.js",
         workers: 1,
         dependencies: ["features"],
         retries: process.env.CI ? 1 : 0,
      },
      {
         name: "edge",
         testMatch: "features/**/*.spec.js",
         use: { target: "edge", browserChannel: "msedge" },
      },
      {
         name: "firefox",
         testMatch: ["features/**/*.spec.js", "timing/**/*.spec.js"],
         use: { target: "firefox" },
      },
      {
         name: "live",
         testMatch: "live/**/*.spec.js",
         timeout: 120_000,
         retries: 2, // REAL SITES ARE SLOW AND FLAKY; A SELECTOR IS ONLY "BROKEN" IF IT FAILS 3 TIMES
      },
   ],
})
