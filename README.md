# Hushdoom

**Silence the feeds. Reclaim your focus.**

Hushdoom is a browser extension for Chrome, Edge, Firefox and Safari that helps you reclaim your focus by hiding the main feeds on social and entertainment sites. Choose which platforms to block, show optional motivational quotes on blocked pages, and add your own quotes, all without sending any data outside your browser.

---

## Get the extension

- **[Chrome Web Store](https://chromewebstore.google.com/detail/hushdoom-feeds-blocker/mnpljnkeflkmmadgemagjlocjipefcii)** - Install Hushdoom in Chrome (or any Chromium-based browser).
- **Edge, Firefox and Safari** - Not in their stores yet. Build it yourself and load it unpacked; see [Building for each browser](#building-for-each-browser).

---

## Features

- **Block feeds on 13+ platforms** - Turn blocking on or off per site. When blocking is on, the main feed is hidden and replaced with an optional quote and a link to manage the extension.

- **Motivational quotes on blocked pages** - Show a random quote (built-in or your own) where the feed would be. You can turn this on or off.
- **Custom quotes** - Add your own quotes, use the built-in ones, or mix them. Custom quotes sync across your devices through your browser account (Chrome, Edge and Firefox).
- **Back up and restore** - Export your settings and custom quotes to a JSON file from the About tab, and import them on another computer.
- **Snooze** - Temporarily disable blocking for all sites (e.g. 15 min, 1 hour, 3 hours) without changing your settings.
- **Privacy-first** - Uses only the `storage` permission. No analytics, no external servers; everything stays in your browser.

---

## Supported platforms

| Platform   | Domain         |
|-----------|----------------|
| YouTube   | youtube.com    |
| Instagram | instagram.com  |
| X / Twitter | x.com, twitter.com |
| Facebook  | facebook.com   |
| LinkedIn  | linkedin.com   |
| Threads   | threads.com    |
| GitHub    | github.com     |
| TikTok    | tiktok.com     |
| Snapchat  | snapchat.com   |
| Pinterest | pinterest.com  |
| Reddit    | reddit.com     |
| Tumblr    | tumblr.com     |
| Bluesky   | bsky.app       |

---

## Usage

1. **Open the options page** - Click the extension icon and choose *Options*, or right‑click the icon → *Options*.
2. **Sites** - Enable blocking for the platforms you want. The feed on those sites will be hidden when you visit them.
3. **Quotes** - Toggle “Show quotes on blocked pages,” choose built-in or custom quotes, and add quotes as needed.
4. **Snooze** - Use “Snooze All” to temporarily show feeds again for a set duration.
5. On a **blocked page**, you’ll see the quote (if enabled) and a “Managed by Hushdoom - open extension” link.

---

## Project structure

```
hushdoom/
├── manifest.json  # Extension manifest
├── index.html  # Options page entry
├── scripts/  # Build and packaging scripts
├── tests/  # Unit and component tests
├── e2e/  # Browser and live-selector tests
├── src/
│   ├── App.jsx  # Options page layout and tabs
│   ├── background.js  # Extension background script
│   ├── index.css  # Global styles
│   ├── main.jsx  # Options page entry
│   ├── components/
│   │   ├── About.jsx  # About tab
│   │   ├── AddNewQuoteModal.jsx  # Add custom quotes
│   │   ├── AllQuotesModal.jsx  # Browse quotes
│   │   ├── Backup.jsx  # Settings backup and restore
│   │   ├── BlockedPageContent.jsx  # Blocked page content
│   │   ├── Footer.jsx  # Options footer
│   │   ├── Header.jsx  # Options header
│   │   ├── Navigation.jsx  # Options navigation
│   │   ├── PlatformCard.jsx  # Platform controls
│   │   ├── QuickSnooze.jsx  # Quick snooze controls
│   │   ├── Quotes.jsx  # Quote settings
│   │   ├── Schedule.jsx  # Blocking schedule controls
│   │   ├── Sites.jsx  # Platform toggles
│   │   ├── SnoozeButton.jsx  # Snooze action
│   │   ├── SnoozeGate.jsx  # Snooze confirmation
│   │   ├── Stats.jsx  # Time saved display
│   │   └── ToogleButton.jsx  # Toggle control
│   ├── constants/
│   │   ├── browser.js  # Browser-specific helpers
│   │   ├── constants.js  # Shared constants
│   │   ├── feeds.js  # Feed selectors
│   │   ├── plateforms.js  # Supported platforms
│   │   ├── quotes.js  # Built-in quotes
│   │   ├── snoozeDurations.js  # Snooze durations
│   │   └── tabs.js  # Options tabs
│   ├── popup/
│   │   ├── Popup.jsx  # Toolbar popup
│   │   └── main.jsx  # Popup entry
│   ├── scripts/
│   │   ├── earlyHide.js  # Hide feeds before paint
│   │   └── script.js  # Content script
│   ├── utils/
│   │   ├── backup.js  # Backup and restore helpers
│   │   ├── customQuotesStorage.js  # Custom quote storage
│   │   ├── formatRemainingSnooze.js  # Format snooze time
│   │   ├── pageTheme.js  # Page theme helper
│   │   ├── pickRandomQuote.js  # Random quote helper
│   │   ├── schedule.js  # Schedule helpers
│   │   └── stats.js  # Statistics helpers
│   └── zustand/
│       ├── hushdoom.store.js  # General settings store
│       ├── quotes.store.js  # Quote settings store
│       ├── schedule.store.js  # Schedule store
│       ├── sites.store.js  # Platform settings store
│       ├── snooze.store.js  # Snooze store
│       ├── snoozeGate.store.js  # Snooze gate store
│       └── stats.store.js  # Statistics store
└── package.json  # Dependencies and scripts
```

### Development scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server and watch for changes |
| `npm run build` | Build for every browser (output in `dist/chrome`, `dist/edge`, `dist/firefox`, `dist/safari`) |
| `npm run build:chrome` | Build for one browser (also `build:edge`, `build:firefox`, `build:safari`) |
| `npm run package` | Build every browser and zip each into `packages/`, ready to upload |
| `npm run package:safari` | Mac only: build for Safari and create its Xcode project in `safari/` |
| `npm run lint:firefox` | Build for Firefox and run Mozilla's add-on checks (`web-ext lint`) |
| `npm run preview` | Preview production build (Vite) |
| `npm test` | Unit and component tests (Vitest) |
| `npm run test:e2e` | Build, then test every feature in Chromium on fake copies of the sites |
| `npm run test:edge` | The same feature tests in Microsoft Edge (Edge must be installed) |
| `npm run test:firefox` | The same feature tests in Firefox |
| `npm run test:live` | Build, then check the feed selectors on the real sites |

### Building for each browser

One codebase builds all four versions. `manifest.json` is written for Chrome, and `vite.config.js` adjusts it per browser:

| Browser | Folder | Differences |
|---------|--------|-------------|
| Chrome | `dist/chrome` | None. |
| Edge | `dist/edge` | Same as Chrome. The popup's shortcut link opens `edge://extensions/shortcuts`. |
| Firefox (140+) | `dist/firefox` | The background script runs as an event page (Firefox doesn't run extension service workers), with the add-on ID `hushdoom@hushdoom`. **Never change that ID once the add-on is published**; Firefox ties updates and reviews to it. |
| Safari (16.4+) | `dist/safari` | The content script is one plain script instead of module chunks. Safari has no page for changing shortcuts, so the popup hides that link. |

**Try it unpacked:**

- **Chrome:** `chrome://extensions` → turn on **Developer mode** → **Load unpacked** → pick `dist/chrome`.
- **Edge:** `edge://extensions` → turn on **Developer mode** → **Load unpacked** → pick `dist/edge`.
- **Firefox:** `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** → pick `dist/firefox/manifest.json`. It stays until Firefox closes. Or run `npx web-ext run --source-dir dist/firefox`.
- **Safari (Mac with Xcode):**
  1. Run `SAFARI_BUNDLE_ID=com.yourname.Hushdoom npm run package:safari`.
  2. Open `safari/Hushdoom/Hushdoom.xcodeproj` in Xcode and press **Run**.
  3. In Safari, turn on **Settings → Advanced → Show features for web developers**.
  4. Turn on **Develop → Allow Unsigned Extensions**.
  5. Switch Hushdoom on in **Settings → Extensions**.

**Publish:** run `npm run package`, then upload each zip from `packages/`:

- **Chrome Web Store:** `hushdoom-chrome-<version>.zip`.
- **[Microsoft Edge Add-ons](https://partner.microsoft.com/dashboard/microsoftedge/overview):** `hushdoom-edge-<version>.zip`.
- **[addons.mozilla.org](https://addons.mozilla.org/developers/):** upload two files.
  - `hushdoom-firefox-<version>.zip`.
  - `hushdoom-source-<version>.zip`, when AMO asks for source code. It's needed because the built code is bundled and minified. It holds the last commit, so commit first.
  - Reviewers can rebuild with `npm ci && npm run build:firefox`.
- **Safari:** in Xcode, choose **Product → Archive** and upload to App Store Connect. That needs an Apple Developer account.

Once a store listing is live, add it to `STORES` in `src/constants/browser.js` so the About page links to it.

---

## Testing

- **Unit and component tests** (`tests/unit/`, Vitest + happy-dom) cover the snooze logic, the hostname-to-platform mapping, the content script, the schedule, stats, quote storage, backup, the popup and the settings page. Run `npm test`.
- **Feature tests** (`e2e/features/`, Playwright) load the built extension into Chromium, and with `npm run test:edge` / `npm run test:firefox` into Edge and Firefox. Playwright can't load Firefox add-ons itself, so the tests install it through Firefox's remote debugging protocol (`e2e/support/firefoxAddon.js`). Playwright's Firefox can't open the popup or settings page, so those three tests are skipped there. CI runs all three browsers. Playwright answers requests to the real addresses (`https://www.youtube.com/` …) with small fake pages, so nothing goes over the network and every run is the same. Install the browsers once with `npx playwright install chromium firefox`, then run `npm run test:e2e`.
- **Weekly live check** (`e2e/live/`) visits each real site and checks that its feed selector still finds the feed and that the feed gets hidden. Sites change their pages without warning, and this catches it before users notice. It runs every Monday on GitHub Actions (`.github/workflows/weekly-selectors.yml`), and opens or updates an issue labelled `broken-selector` when a check fails. Threads, Tumblr and Bluesky are tagged `@critical` because their class names change most often.

  Each site ends up **passed**, **failed** (the page loaded but the selector matched nothing, so update `FEED_SELECTORS` in `src/constants/feeds.js`) or **skipped** (it needs a signed-in session, or it blocked the automated browser). The run summary lists the reason for every skip.

  Sites whose feed is only shown to signed-in users (Tumblr, X, Instagram, Facebook, LinkedIn, GitHub, Pinterest) are skipped unless you give them a session. **Use throwaway accounts, never personal ones**:

  ```bash
  npm run test:live:login -- tumblr               # sign in in the window, then press Enter
  gh secret set E2E_AUTH_TUMBLR < e2e/.auth/tumblr.json
  ```

  Locally, sessions in `e2e/.auth/` (git-ignored) are picked up automatically. Sessions expire; when a signed-in check fails with "has the session expired?", save a new one.

---

## Tech stack

- **React 19** - UI for the options page
- **Vite 7** - Build tooling
- **Tailwind CSS 4** - Styling
- **Zustand** - State management (sites, quotes, snooze)
- **@crxjs/vite-plugin** - Build the extension from Vite
- **web-ext** - Lint and package the Firefox add-on
- **React Icons** - Icons

---

## Contributing

- **Bugs** - Open an [issue](https://github.com/ixismail/hushdoom/issues/new/choose). If a feed is showing again on a site, pick **Feed is showing again**.
- **New site or feature** - Suggest or upvote in the [Ideas discussion board](https://github.com/ixismail/hushdoom/discussions/categories/ideas).
- **Security problems** - Report them privately, as [SECURITY.md](SECURITY.md) explains.
- **Code** - Pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) covers setup, tests and how pull requests are reviewed. Look for issues labelled [`good first issue`](https://github.com/ixismail/hushdoom/labels/good%20first%20issue) to get started.

Everyone taking part agrees to the [Code of Conduct](CODE_OF_CONDUCT.md).

---

## Support the project

- Leave a review on the [Chrome Web Store](https://chromewebstore.google.com/detail/hushdoom-feeds-blocker/mnpljnkeflkmmadgemagjlocjipefcii).
- Tell others who might benefit.

---

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
