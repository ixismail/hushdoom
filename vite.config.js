import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { crx } from '@crxjs/vite-plugin'
import { build as esbuild } from 'esbuild'
import path from 'node:path'
import baseManifest from './manifest.json'

// WHICH BROWSER TO BUILD FOR: `TARGET=firefox vite build`. EACH TARGET GETS ITS OWN FOLDER
// UNDER dist/ (dist/chrome, dist/edge, dist/firefox, dist/safari).
const TARGETS = ['chrome', 'edge', 'firefox', 'safari']
const TARGET = process.env.TARGET ?? 'chrome'
if (!TARGETS.includes(TARGET)) throw new Error(`Unknown TARGET "${TARGET}". Use one of: ${TARGETS.join(', ')}`)

// FIREFOX'S PERMANENT ADD-ON ID. AMO TIES REVIEWS AND UPDATES TO IT, SO NEVER CHANGE IT ONCE PUBLISHED.
const FIREFOX_ADDON_ID = 'hushdoom@hushdoom'

// manifest.json IS WRITTEN FOR CHROME. EDGE AND SAFARI ACCEPT IT AS IT IS; FIREFOX DOESN'T
// RUN EXTENSION SERVICE WORKERS, SO ITS BACKGROUND SCRIPT RUNS AS AN EVENT PAGE INSTEAD.
function manifestFor(target) {
  const manifest = structuredClone(baseManifest)
  if (target === 'firefox') {
    manifest.background = { scripts: [baseManifest.background.service_worker], type: 'module' }
    manifest.browser_specific_settings = {
      gecko: {
        id: FIREFOX_ADDON_ID,
        // 140 (THE CURRENT ESR) IS THE FIRST TO READ data_collection_permissions BELOW
        strict_min_version: '140.0',
        // HUSHDOOM COLLECTS NOTHING; AMO REQUIRES NEW ADD-ONS TO SAY SO
        data_collection_permissions: { required: ['none'] },
      },
      gecko_android: { strict_min_version: '142.0' },
    }
  }
  if (target === 'safari') {
    // SAFARI 16.4 IS THE FIRST TO RUN A MODULE SERVICE WORKER
    manifest.browser_specific_settings = { safari: { strict_min_version: '16.4' } }
  }
  return manifest
}

// THE EARLY-HIDE SCRIPT AS A PLAIN (NON-MODULE) CONTENT SCRIPT, LISTED BEFORE @crxjs's LOADER.
// @crxjs TURNS EVERY MANIFEST SCRIPT INTO AN ES MODULE LOADED WITH `await import()`, WHICH
// LETS CHROME PAINT THE FEED BEFORE IT RUNS. A CLASSIC SCRIPT RUNS SYNCHRONOUSLY AT
// document_start INSTEAD, SO THE FEED IS HIDDEN BEFORE THE FIRST PAINT. (BUILD ONLY; IN DEV
// THE MAIN CONTENT SCRIPT ADDS THE SAME RULE ITSELF.)
function earlyHideContentScript() {
  const fileName = 'assets/early-hide.js'
  return {
    name: 'hushdoom-early-hide-content-script',
    apply: 'build',
    // AFTER @crxjs's OWN MANIFEST STEPS, WHICH WOULD REJECT A SCRIPT THEY DIDN'T BUILD
    enforce: 'post',
    // @crxjs CALLS THIS WITH THE FINAL MANIFEST (CONTENT SCRIPTS ALREADY POINT AT THEIR LOADERS)
    async renderCrxManifest(manifest) {
      this.emitFile({ type: 'asset', fileName, source: await bundleClassicScript('src/scripts/earlyHide.js') })
      for (const script of manifest.content_scripts ?? []) {
        if (script.run_at === 'document_start') script.js = [fileName, ...script.js]
      }
      return manifest
    },
  }
}

// SAFARI ONLY: EACH CONTENT SCRIPT AS ONE PLAIN SCRIPT INSTEAD OF @crxjs's LOADER, WHICH
// import()s MODULE CHUNKS FROM THE EXTENSION. CHROME AND FIREFOX SUPPORT THAT IN CONTENT
// SCRIPTS; SAFARI DOESN'T DOCUMENT IT, SO DON'T RELY ON IT THERE.
function safariClassicContentScripts() {
  return {
    name: 'hushdoom-safari-classic-content-scripts',
    apply: 'build',
    enforce: 'post',
    async renderCrxManifest(manifest) {
      for (const [index, script] of (manifest.content_scripts ?? []).entries()) {
        const sources = baseManifest.content_scripts[index].js
        script.js = await Promise.all(sources.map(async (source) => {
          const fileName = `assets/${path.basename(source, path.extname(source))}.content.js`
          this.emitFile({ type: 'asset', fileName, source: await bundleClassicScript(source) })
          return fileName
        }))
      }
      return manifest
    },
  }
}

// ONE SELF-CONTAINED, NON-MODULE SCRIPT (IIFE), FOR WHERE A CLASSIC CONTENT SCRIPT IS NEEDED
async function bundleClassicScript(entryPoint) {
  const result = await esbuild({
    entryPoints: [entryPoint],
    bundle: true,
    format: 'iife',
    minify: true,
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    target: ['chrome110', 'firefox140', 'safari16.4'],
    write: false,
  })
  return result.outputFiles[0].text
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    crx({ manifest: manifestFor(TARGET), browser: TARGET === 'firefox' ? 'firefox' : 'chrome' }),
    ...(TARGET === 'safari' ? [safariClassicContentScripts()] : []),
    earlyHideContentScript(), // LAST, SO IT GOES IN FRONT OF THE OTHER CONTENT SCRIPTS
  ],
  // LETS THE APP ASK WHICH BROWSER IT WAS BUILT FOR (src/constants/browser.js)
  define: {
    'import.meta.env.VITE_TARGET': JSON.stringify(TARGET),
  },
  build: {
    outDir: `dist/${TARGET}`,
    emptyOutDir: true,
    // VITE'S PRELOAD HELPER ADDS <link rel="modulepreload" href="/assets/..."> TO THE PAGE.
    // IN THE CONTENT SCRIPT THAT PAGE IS THE SOCIAL SITE, SO IT WOULD REQUEST FILES FROM
    // e.g. youtube.com. EXTENSION FILES LOAD FROM DISK, SO PRELOADING GAINS NOTHING.
    modulePreload: false,
  },
  optimizeDeps: {
    include: ['react-icons/ci', 'react-icons/md'],
  },
  server: {
    cors: {
      origin: '*',
    },
  },
  legacy: {
    skipWebSocketTokenCheck: true,
  },
})