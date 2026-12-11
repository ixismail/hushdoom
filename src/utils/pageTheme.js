// WORK OUT WHETHER THE PAGE BEHIND AN ELEMENT IS DARK OR LIGHT, SO THE QUOTE CARD CAN MATCH IT.

// "rgb(15, 15, 15)" OR "rgba(0, 0, 0, 0.5)" -> { r, g, b, a }, OR null IF IT CAN'T BE READ
export function parseColor(value) {
   const match = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/i.exec(value || "")
   if (!match) return null
   let a = match[4] === undefined ? 1 : parseFloat(match[4])
   if (match[4]?.endsWith("%")) a /= 100
   return { r: +match[1], g: +match[2], b: +match[3], a }
}

// WCAG RELATIVE LUMINANCE, 0 (BLACK) TO 1 (WHITE)
function luminance({ r, g, b }) {
   const channel = (c) => {
      const s = c / 255
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
   }
   return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

// BELOW ABOUT 0.18, WHITE TEXT HAS MORE CONTRAST THAN BLACK TEXT
export function isDarkColor(color) {
   return luminance(color) < 0.179
}

// THE FIRST MOSTLY-OPAQUE BACKGROUND BEHIND THE ELEMENT DECIDES. IF EVERY ANCESTOR IS
// TRANSPARENT, FALL BACK TO THE PAGE'S color-scheme AND THEN THE SYSTEM THEME.
export function isPageDark(element) {
   for (let el = element; el && el.nodeType === 1; el = el.parentElement) {
      const color = parseColor(getComputedStyle(el).backgroundColor)
      if (color && color.a >= 0.5) return isDarkColor(color)
   }

   const scheme = getComputedStyle(document.documentElement).colorScheme || ""
   if (scheme.trim() === "dark") return true
   if (!scheme.includes("dark")) return false // NO DARK SCHEME: THE BROWSER PAINTS A WHITE PAGE
   return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false
}
