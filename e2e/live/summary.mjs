// TURN THE LIVE RUN'S JSON REPORT INTO A MARKDOWN TABLE (FOR THE GITHUB JOB SUMMARY AND ISSUE).
// USAGE: node e2e/live/summary.mjs [test-results/results.json]  ->  PRINTS MARKDOWN
import fs from "node:fs"

const file = process.argv[2] ?? "test-results/results.json"
const report = JSON.parse(fs.readFileSync(file, "utf8"))

const rows = []
const walk = (suite) => {
   suite.suites?.forEach(walk)
   for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
         if (t.projectName !== "live") continue
         const last = t.results.at(-1) ?? {}
         const note = (type) => [...(t.annotations ?? []), ...(last.annotations ?? [])].find((a) => a.type === type)?.description
         const outcome = t.status === "skipped" ? "skipped" : last.status === "passed" ? (t.results.length > 1 ? "flaky" : "passed") : "failed"
         const firstLine = (s) => (s ?? "").replace(/\u001b\[[0-9;]*m/g, "").split("\n")[0].trim()
         rows.push({
            site: spec.title.split(":")[0],
            critical: spec.tags?.includes("critical") || spec.tags?.includes("@critical"),
            outcome,
            session: note("session") ?? "",
            selector: note("selector") ?? "",
            detail: outcome === "skipped" ? note("skip") ?? "" : outcome === "failed" ? firstLine(last.error?.message) : "",
         })
      }
   }
}
report.suites.forEach(walk)

const icon = { passed: "✅", flaky: "⚠️", skipped: "⏭️", failed: "❌" }
const failed = rows.filter((r) => r.outcome === "failed")
const lines = [
   failed.length ? `**${failed.length} feed selector(s) look broken${failed.some((r) => r.critical) ? " (including critical sites)" : ""}.**` : "**All checked feed selectors still work.**",
   "",
   "| Site | Result | Session | Selector | Details |",
   "| --- | --- | --- | --- | --- |",
   ...rows.map((r) => `| ${r.site}${r.critical ? " (critical)" : ""} | ${icon[r.outcome]} ${r.outcome} | ${r.session} | \`${r.selector}\` | ${r.detail.replace(/\|/g, "\\|")} |`),
   "",
   "Skipped sites weren't checked (login needed or the site blocked the automated browser). See the README's Testing section to add signed-in sessions.",
]
console.log(lines.join("\n"))
