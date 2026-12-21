import { useEffect } from "react";

import About from "./components/About";
import Sites from "./components/Sites";
import Header from "./components/Header";
import Quotes from "./components/Quotes";
import Footer from "./components/Footer";
import Navigation from "./components/Navigation";
import QuickSnooze from "./components/QuickSnooze";
import Schedule from "./components/Schedule";
import AllQuotesModal from "./components/AllQuotesModal";
import AddNewQuoteModal from "./components/AddNewQuoteModal";
import SnoozeGate from "./components/SnoozeGate";

import { useSitesStore } from "./zustand/sites.store";
import {
    ENABLED_PLATFORMS_STORAGE_KEY,
    HIDE_SHORT_VIDEOS_STORAGE_KEY,
    SNOOZED_PLATFORMS_STORAGE_KEY,
    SCHEDULE_STORAGE_KEY,
    PAUSE_BEFORE_SNOOZE_STORAGE_KEY,
    STATS_STORAGE_KEY,
} from "./constants/constants";
import { useQuotesStore } from "./zustand/quotes.store";
import { useSnoozeStore } from "./zustand/snooze.store";
import { useScheduleStore } from "./zustand/schedule.store";
import { useSnoozeGateStore } from "./zustand/snoozeGate.store";
import { useStatsStore } from "./zustand/stats.store";
import { useHushdoomStore } from "./zustand/hushdoom.store";

export default function App() {

    const { loadSnoozedPlatforms } = useSnoozeStore();
    const { loadSchedule } = useScheduleStore();
    const { loadPauseBeforeSnooze } = useSnoozeGateStore();
    const { loadStats } = useStatsStore();
    const { loadCustomQuotesAndSettings } = useQuotesStore();
    const { activeTab, setTotalSitesEnabled } = useHushdoomStore();
    const { enabledPlatforms, loadEnabledPlatforms } = useSitesStore();

    // LOAD ENABLED PLATFORMS FROM THE BROWSER STORAGE ON APP LOAD
    useEffect(() => {
        loadEnabledPlatforms();
    }, [loadEnabledPlatforms]);

    // LOAD SNOOZED PLATFORMS FROM THE BROWSER STORAGE ON APP LOAD
    useEffect(() => {
        loadSnoozedPlatforms();
    }, [loadSnoozedPlatforms]);

    // LOAD THE BLOCKING SCHEDULE AND THE "PAUSE BEFORE SNOOZING" SETTING ON APP LOAD
    useEffect(() => {
        loadSchedule();
        loadPauseBeforeSnooze();
        loadStats();
    }, [loadSchedule, loadPauseBeforeSnooze, loadStats]);

    // LOAD CUSTOM QUOTES AND QUOTES RELATED SETTINGS FROM THE BROWSER STORAGE ON APP LOAD
    useEffect(() => {
        loadCustomQuotesAndSettings();
    }, [loadCustomQuotesAndSettings]);

    // STAY IN SYNC WITH CHANGES MADE ELSEWHERE (THE POPUP, THE KEYBOARD SHORTCUT, ANOTHER TAB)
    useEffect(() => {
        if (typeof chrome === "undefined" || !chrome.storage?.onChanged) return;
        const reload = (changes, areaName) => {
            if (areaName !== "local") return;
            const keys = Object.keys(changes);
            if (keys.some((k) => k === ENABLED_PLATFORMS_STORAGE_KEY || k === HIDE_SHORT_VIDEOS_STORAGE_KEY)) loadEnabledPlatforms();
            if (keys.includes(SNOOZED_PLATFORMS_STORAGE_KEY)) loadSnoozedPlatforms();
            if (keys.includes(SCHEDULE_STORAGE_KEY)) loadSchedule();
            if (keys.includes(PAUSE_BEFORE_SNOOZE_STORAGE_KEY)) loadPauseBeforeSnooze();
            if (keys.includes(STATS_STORAGE_KEY)) loadStats();
        };
        chrome.storage.onChanged.addListener(reload);
        return () => chrome.storage.onChanged.removeListener(reload);
    }, [loadEnabledPlatforms, loadSnoozedPlatforms, loadSchedule, loadPauseBeforeSnooze, loadStats]);

    // UPDATE THE TOTAL SITES ENABLED COUNT IN THE HEADER
    useEffect(() => {
        setTotalSitesEnabled(enabledPlatforms.length);
    }, [enabledPlatforms, setTotalSitesEnabled]);

    return (
        <>

            <Header />

            <Navigation />

            <AddNewQuoteModal />

            <AllQuotesModal />

            <SnoozeGate />

            <main className="relative max-w-3xl mx-auto">
                {activeTab === "sites" && <Sites />}

                {activeTab === "quick-snooze" && <QuickSnooze />}

                {activeTab === "schedule" && <Schedule />}

                {activeTab === "quotes" && <Quotes />}

                {activeTab === "about" && <About />}
            </main>

            <Footer />

        </>
    )
}