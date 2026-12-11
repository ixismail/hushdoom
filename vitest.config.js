import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"

// UNIT AND COMPONENT TESTS (npm test). KEPT SEPARATE FROM vite.config.js SO THE
// CRXJS EXTENSION PLUGIN ISN'T LOADED FOR TESTS.
export default defineConfig({
   plugins: [react()],
   test: {
      environment: "happy-dom",
      include: ["tests/unit/**/*.test.{js,jsx}"],
   },
})
