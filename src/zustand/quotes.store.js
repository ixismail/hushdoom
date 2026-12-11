import { create } from "zustand";
import {
   SHOW_QUOTES_ON_BLOCKED_KEY,
   USE_BUILTIN_QUOTES_KEY,
} from "../constants/constants";
import { BUILT_IN_QUOTES } from "../constants/quotes";
import { loadCustomQuotes, saveCustomQuotes } from "../utils/customQuotesStorage";

export const useQuotesStore = create((set, get) => ({

   builtInQuotes: BUILT_IN_QUOTES,
   customQuotes: [],

   // CUSTOM QUOTES ARE ONLY UPDATED IN THE UI ONCE THEY ARE SAVED.
   // IF CHROME REFUSES THE WRITE, THE ERROR IS THROWN SO THE CALLER CAN SHOW IT.
   addCustomQuote: async (quote) => {
      const newQuotes = [...get().customQuotes, quote]
      await saveCustomQuotes(newQuotes)
      set({ customQuotes: newQuotes })
   },
   removeCustomQuote: async (quote) => {
      const filteredQuotes = get().customQuotes.filter(
         (q) => !(q.text === quote.text && q.author === quote.author)
      )
      await saveCustomQuotes(filteredQuotes)
      set({ customQuotes: filteredQuotes })
   },

   // SHOW QUOTES ON BLOCKED PAGES OR NOT
   showQuotesOnBlockedPages: true,
   setShowQuotesOnBlockedPages: (showQuotesOnBlockedPages) => {
      set({ showQuotesOnBlockedPages })

      // PERSIST THE CHOICE IN THE BROWSER SYNC STORAGE
      if (typeof chrome !== "undefined" && chrome.storage?.local) {
         chrome.storage.local.set({ [SHOW_QUOTES_ON_BLOCKED_KEY]: showQuotesOnBlockedPages })
      }
   },

   // USE BUILT-IN QUOTES OR NOT (CUSTOM QUOTES ONLY)
   useBuiltInQuotes: true,
   setUseBuiltInQuotes: (useBuiltInQuotes) => {
      set({ useBuiltInQuotes })

      // PERSIST THE CHOICE IN THE BROWSER SYNC STORAGE
      if (typeof chrome !== "undefined" && chrome.storage?.local) {
         chrome.storage.local.set({ [USE_BUILTIN_QUOTES_KEY]: useBuiltInQuotes })
      }
   },

   // MODALS STATES
   showAddNewQuoteModal: false,
   setShowAddNewQuoteModal: (showAddNewQuoteModal) => set({ showAddNewQuoteModal }),
   showAllQuotesModal: false,
   setShowAllQuotesModal: (showAllQuotesModal) => set({ showAllQuotesModal }),

   // WHILE SHOWING ALL QUOTES MODAL, SHOW CUSTOM QUOTES OR BUILT-IN QUOTES
   showCustomQuotesInModal: false,
   setShowCustomQuotesInModal: (showCustomQuotesInModal) => set({ showCustomQuotesInModal }),

   // LOAD CUSTOM QUOTES AND SETTINGS FROM THE BROWSER LOCAL AND SYNC STORAGE
   loadCustomQuotesAndSettings: async () => {
      if (typeof chrome !== "undefined" && chrome.storage?.local) {

         const result = await chrome.storage.local.get([
            SHOW_QUOTES_ON_BLOCKED_KEY,
            USE_BUILTIN_QUOTES_KEY,
         ])
         const customQuotes = await loadCustomQuotes()

         set({
            customQuotes,
            showQuotesOnBlockedPages: result[SHOW_QUOTES_ON_BLOCKED_KEY] !== false,
            useBuiltInQuotes: result[USE_BUILTIN_QUOTES_KEY] !== false,
         })

      }
   },

}))