import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { crx } from '@crxjs/vite-plugin'
import { build as esbuild } from 'esbuild'
import manifest from './manifest.json'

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
      const result = await esbuild({
        entryPoints: ['src/scripts/earlyHide.js'],
        bundle: true,
        format: 'iife',
        minify: true,
        target: 'chrome110',
        write: false,
      })
      this.emitFile({ type: 'asset', fileName, source: result.outputFiles[0].text })
      for (const script of manifest.content_scripts ?? []) {
        if (script.run_at === 'document_start') script.js = [fileName, ...script.js]
      }
      return manifest
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), crx({ manifest }), earlyHideContentScript()],
  build: {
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