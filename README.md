# Hushdoom

**Silence the feeds. Reclaim your focus.**

Hushdoom is a Chrome extension that helps you reclaim your focus by hiding the main feeds on social and entertainment sites. Choose which platforms to block, show optional motivational quotes on blocked pages, and add your own quotes, all without sending any data outside your browser.

---

## Get the extension

- **[Chrome Web Store](https://chromewebstore.google.com/detail/hushdoom-feeds-blocker/mnpljnkeflkmmadgemagjlocjipefcii)** - Install Hushdoom in Chrome (or any Chromium-based browser).

---

## Features

- **Block feeds on 13+ platforms** - Turn blocking on or off per site. When blocking is on, the main feed is hidden and replaced with an optional quote and a link to manage the extension.

- **Motivational quotes on blocked pages** - Show a random quote (built-in or your own) where the feed would be. You can turn this on or off.
- **Custom quotes** - Add your own quotes, use the built-in ones, or mix them. Custom quotes sync across your signed-in Chrome browsers.
- **Back up and restore** - Export your settings and custom quotes to a JSON file from the About tab, and import them on another computer.
- **Snooze** - Temporarily disable blocking for all sites (e.g. 15 min, 1 hour, 3 hours) without changing your settings.
- **Privacy-first** - Uses only Chrome’s `storage` permission. No analytics, no external servers; everything stays in your browser.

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
├── manifest.json          # Chrome extension manifest (v3)
├── index.html             # Options page entry
├── src/
│   ├── main.jsx           # React entry
│   ├── App.jsx            # Options page layout & tabs
│   ├── background.js      # Extension background script
│   ├── components/        # React components
│   │   ├── About.jsx      # About tab
│   │   ├── Sites.jsx      # Platform toggles
│   │   ├── Quotes.jsx     # Quote settings & modals
│   │   ├── QuickSnooze.jsx # Quick snooze controls
│   │   ├── BlockedPageContent.jsx  # Quote + open extension on blocked pages
│   │   ├── PlatformCard.jsx
│   │   ├── ToogleButton.jsx
│   │   ├── SnoozeButton.jsx
│   │   ├── Header.jsx
│   │   ├── Navigation.jsx
│   │   ├── Footer.jsx
│   │   ├── AllQuotesModal.jsx
│   │   └── AddNewQuoteModal.jsx
│   ├── scripts/
│   │   └── script.js      # Content script (injected on matched sites)
│   ├── zustand/           # State stores (sites.store, quotes.store, snooze.store, hushdoom.store)
│   ├── constants/         # constants.js, plateforms.js, tabs.js, snoozeDurations.js, quotes.js
│   └── utils/             # pickRandomQuote.js, formatRemainingSnooze.js
└── package.json
```

### Development scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server and watch for changes |
| `npm run build` | Build for production (output in `dist`) |
| `npm run preview` | Preview production build (Vite) |
| `npm test` | Unit and component tests (Vitest) |
| `npm run test:e2e` | Build, then test every feature in Chromium on fake copies of the sites |
| `npm run test:live` | Build, then check the feed selectors on the real sites |

---

## Testing

- **Unit and component tests** (`tests/unit/`, Vitest + happy-dom) cover the snooze logic, the hostname-to-platform mapping, the content script, the schedule, stats, quote storage, backup, the popup and the settings page. Run `npm test`.
- **Feature tests** (`e2e/features/`, Playwright) load the built extension into Chromium. Playwright answers requests to the real addresses (`https://www.youtube.com/` …) with small fake pages, so nothing goes over the network and every run is the same. Install the browser once with `npx playwright install chromium`, then run `npm run test:e2e`.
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
- **@crxjs/vite-plugin** - Build Chrome extension from Vite
- **React Icons** - Icons

---

## Contributing

- **Bugs** - Open an [issue](https://github.com/Ismail-047/hushdoom/issues).
- **New site** - Suggest or upvote in [GitHub Discussions](https://github.com/Ismail-047/hushdoom/discussions).
- **Feature ideas** - Share or upvote in the [Ideas discussion board](https://github.com/Ismail-047/hushdoom/discussions).
- **Code** - PRs welcome for bug fixes and small improvements. Clone the [repo](https://github.com/Ismail-047/hushdoom), run `npm install` and `npm run build`, then load the `dist` folder in Chrome via **Developer mode** → **Load unpacked**.

---

## Support the project

- Leave a review on the [Chrome Web Store](https://chromewebstore.google.com/detail/hushdoom-feeds-blocker/mnpljnkeflkmmadgemagjlocjipefcii).
- Tell others who might benefit.

---

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
