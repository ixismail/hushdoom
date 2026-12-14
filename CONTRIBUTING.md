# Contributing to Hushdoom

Thanks for helping. This page explains how to report problems, suggest ideas and send code.

## Before you start

- **Found a bug?** Open a [bug report](https://github.com/ixismail/hushdoom/issues/new/choose).
- **A feed is showing again on a site?** Open a "Feed is showing again" issue. Sites change their pages often, and this is the most common kind of bug.
- **Want a new site or feature?** Post it in [Ideas](https://github.com/ixismail/hushdoom/discussions/categories/ideas) first, so we can agree on it before anyone writes code.
- **Found a security problem?** Don't open a public issue. Follow [SECURITY.md](SECURITY.md).

Small fixes (typos, a broken selector, a clear bug) can go straight to a pull request.

## Set up the project

You need Node.js 22 and npm.

```bash
# 1. Fork the repo on GitHub, then clone your fork
git clone https://github.com/<your-username>/hushdoom.git
cd hushdoom

# 2. Install exactly the versions in package-lock.json
npm ci

# 3. Build for Chrome
npm run build:chrome
```

Load `dist/chrome` in Chrome: open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the folder. `npm run dev` rebuilds as you edit.

The README has the builds for Edge, Firefox and Safari.

## Make your change

1. Create a branch from `main`:
   ```bash
   git checkout -b fix/reddit-feed-selector
   ```
   Start the name with `fix/`, `feat/`, `docs/` or `chore/`.
2. Keep each pull request to **one** fix or feature. Small pull requests get reviewed quickly.
3. Add or update tests for anything you change:
   - logic and components: `tests/unit/` (Vitest)
   - behaviour in a real browser: `e2e/features/` (Playwright)
4. If a site's feed is showing again, the fix is usually in `FEED_SELECTORS` in `src/constants/feeds.js`.

## Check it before you push

```bash
npm test                 # unit and component tests
npx playwright install chromium firefox   # once
npm run test:e2e         # feature tests in Chromium
npm run lint:firefox     # only if you touched the manifest or build
```

CI runs the unit tests and the feature tests in Chrome, Edge and Firefox on every pull request. A pull request can only be merged when all four checks are green.

## Open the pull request

1. Push your branch to your fork and open a pull request against `main`.
2. Fill in the template: what changed, why, and how you tested it. Add screenshots if the UI changes.
3. If this is your first pull request, a maintainer approves the CI run before it starts. This is normal and keeps the repo safe.
4. A maintainer reviews it. Please reply to comments or push fixes. Every review thread has to be resolved before merging.
5. Pull requests are **squash-merged**, so your branch becomes one commit on `main`. You don't need to tidy your commit history.

## Style

- Follow the code around you: plain JavaScript, React function components, Zustand stores, Tailwind classes.
- Use flat colours and the existing orange accent. Don't add gradients or new fonts.
- Hushdoom keeps everything on the user's device. Don't add analytics, tracking, remote code or new network requests.
- Don't add permissions to `manifest.json` without discussing it first. Every permission has to be justified to the browser stores.

## Code of Conduct

Everyone taking part agrees to the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
