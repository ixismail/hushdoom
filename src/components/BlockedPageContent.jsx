import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { BUILT_IN_QUOTES } from "../constants/quotes";
import { loadCustomQuotes } from "../utils/customQuotesStorage";
import {
   SHOW_QUOTES_ON_BLOCKED_KEY,
   USE_BUILTIN_QUOTES_KEY,
   OPEN_OPTIONS_PAGE_MESSAGE,
} from "../constants/constants";
import { pickRandomQuote } from "../utils/pickRandomQuote";
import { RiDoubleQuotesL } from "react-icons/ri";
import { isPageDark } from "../utils/pageTheme";

// CARD COLOURS FOR DARK AND LIGHT PAGES (THE DARK SET IS THE ORIGINAL DESIGN)
const THEMES = {
   dark: { text: "#fafafa", border: "#333", accent: "orange", link: "#2563eb", muted: "#666" },
   light: { text: "#171717", border: "#d4d4d4", accent: "#c2410c", link: "#1d4ed8", muted: "#525252" },
};

// FOLLOW THE PAGE'S THEME: CHECK ON MOUNT, WHEN THE SYSTEM THEME CHANGES, AND WHEN THE SITE
// SWITCHES THEME (SITES DO THIS BY CHANGING ATTRIBUTES ON <html> OR <body>)
function usePageTheme(ref) {
   const [theme, setTheme] = useState("dark");

   useLayoutEffect(() => {
      const update = () => {
         if (ref.current) setTheme(isPageDark(ref.current.parentElement) ? "dark" : "light");
      };
      update();

      const media = window.matchMedia?.("(prefers-color-scheme: dark)");
      media?.addEventListener?.("change", update);

      const observer = new MutationObserver(update);
      observer.observe(document.documentElement, { attributes: true });
      if (document.body) observer.observe(document.body, { attributes: true });

      return () => {
         media?.removeEventListener?.("change", update);
         observer.disconnect();
      };
   }, [ref]);

   return THEMES[theme];
}


export default function BlockedPageContent() {

   const [quote, setQuote] = useState(null);
   const containerRef = useRef(null);
   const colors = usePageTheme(containerRef);

   useEffect(() => {

      async function getCustomQuotes() {
         if (!chrome.storage?.local) return // IF THE BROWSER STORAGE IS NOT AVAILABLE, RETURN

         const customQuotes = await loadCustomQuotes();

         chrome.storage.local.get( // GET THE QUOTES RELATED SETTINGS FROM THE BROWSER STORAGE
            [
               SHOW_QUOTES_ON_BLOCKED_KEY,
               USE_BUILTIN_QUOTES_KEY,
            ],
            (result) => {

               const showQuotesOnBlockedPages = result[SHOW_QUOTES_ON_BLOCKED_KEY] !== false;
               if (!showQuotesOnBlockedPages) return; // DON'T SHOW QUOTES IF THE USER HAS DISABLED THEM

               const useBuiltInQuotes = result[USE_BUILTIN_QUOTES_KEY] !== false;

               const quotes = useBuiltInQuotes // IF ENABLED USE BOTH BUILT-IN AND CUSTOM QUOTES
                  ? [...BUILT_IN_QUOTES, ...customQuotes]
                  : [...customQuotes]; // USE CUSTOM QUOTES ONLY

               setQuote(pickRandomQuote(quotes)); // PICK A RANDOM QUOTE FROM THE QUOTES ARRAY
            }
         )
      }

      getCustomQuotes();
   }, [])

   return (
      <div ref={containerRef} style={{ width: "100%" }}>
         {quote && <BlockedPageQuote quote={quote} colors={colors} />}
         <ExtensionLink colors={colors} />
      </div>
   )
}

function ExtensionLink({ colors }) {

   // WEB PAGES CAN'T OPEN chrome-extension:// URLS, SO ASK THE SERVICE WORKER TO OPEN THE OPTIONS PAGE
   const openOptionsPage = (e) => {
      e.preventDefault()
      if (!chrome.runtime?.id) return // EXTENSION WAS UPDATED OR REMOVED; THIS TAB IS NO LONGER CONNECTED
      chrome.runtime.sendMessage({ type: OPEN_OPTIONS_PAGE_MESSAGE })
   }

   return (
      <div
         style={{
            textAlign: "center",
            color: colors.muted,
            fontFamily: "system-ui, sans-serif",
         }}
      >
         <a
            href="#"
            onClick={openOptionsPage}
            style={{
               color: colors.link,
               textDecoration: "none",
               fontSize: "12px",
            }}
         >
            Hushdoom | Feeds Blocker - Open extension
         </a>

      </div>
   )
}

function BlockedPageQuote({ quote, colors }) {
   if (!quote?.text) return null

   return (
      <div
         style={{
            maxWidth: "500px",
            minWidth: "400px",
            padding: "20px 24px",
            margin: "40px auto 10px auto",
            fontFamily: "system-ui, -apple-system, sans-serif",
            background: "inherit",
            borderRadius: "15px",
            border: `1px solid ${colors.border}`,
         }}
      >
         <RiDoubleQuotesL size={35}
            style={{
               color: colors.accent,
               marginBottom: "3px",
            }} />
         <p
            style={{
               margin: 0,
               fontSize: "18px",
               lineHeight: 1.5,
               color: colors.text,
               fontWeight: 500,
            }}
         >
            "{quote.text}"
         </p>
         {quote.author && (
            <p
               style={{
                  margin: "8px 0 0",
                  fontSize: "14px",
                  color: colors.accent,
                  width: "100%",
                  textAlign: "right",
               }}
            >
               ~ {quote.author}
            </p>
         )}
      </div>
   )
}
