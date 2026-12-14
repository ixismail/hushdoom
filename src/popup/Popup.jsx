import { useEffect, useState } from "react";
import { LuSettings } from "react-icons/lu";

import ToogleButton from "../components/ToogleButton";
import SnoozeGate from "../components/SnoozeGate";

import { useSitesStore } from "../zustand/sites.store";
import { useSnoozeStore } from "../zustand/snooze.store";
import { useScheduleStore } from "../zustand/schedule.store";
import { useSnoozeGateStore } from "../zustand/snoozeGate.store";
import { useStatsStore } from "../zustand/stats.store";

import { PLATFORMS } from "../constants/plateforms";
import { GET_PAGE_INFO_MESSAGE, TOGGLE_SITE_COMMAND } from "../constants/constants";
import { getShortcutSettingsOpener } from "../constants/browser";
import { SNOOZE_DURATIONS } from "../constants/snoozeDurations";
import { formatRemainingSnooze } from "../utils/formatRemainingSnooze";
import { isWithinSchedule } from "../utils/schedule";
import { MINUTES_PER_BLOCKED_FEED, formatMinutes, summarizeStats } from "../utils/stats";

// ASK THE CONTENT SCRIPT IN THE ACTIVE TAB WHICH PLATFORM IT IS ON. THIS NEEDS NO EXTRA
// PERMISSIONS: CONTENT SCRIPTS ONLY RUN ON SUPPORTED SITES, SO NO ANSWER MEANS "NOT SUPPORTED"
// (OR A TAB OPENED BEFORE HUSHDOOM WAS INSTALLED OR UPDATED).
async function getCurrentPlatformId() {
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab?.id == null) return null;
        const response = await chrome.tabs.sendMessage(tab.id, { type: GET_PAGE_INFO_MESSAGE });
        return response?.platformId ?? null;
    } catch {
        return null;
    }
}

export default function Popup() {

    const { loadEnabledPlatforms, enabledPlatforms } = useSitesStore();
    const { loadSnoozedPlatforms, snoozedPlatforms, setPlatformSnooze, clearPlatformSnooze } = useSnoozeStore();
    const { loadSchedule, schedule } = useScheduleStore();
    const { loadPauseBeforeSnooze, requestSnooze } = useSnoozeGateStore();
    const { loadStats, stats } = useStatsStore();

    const [platformId, setPlatformId] = useState(undefined); // undefined = STILL CHECKING
    const [now, setNow] = useState(() => Date.now());
    const [shortcut, setShortcut] = useState("");
    const openShortcutSettings = getShortcutSettingsOpener(); // null WHERE THE BROWSER CAN'T OPEN ITS SHORTCUT SETTINGS

    // SHOW THE CURRENT KEYBOARD SHORTCUT (USERS CAN CHANGE IT IN THE BROWSER'S SHORTCUT SETTINGS)
    useEffect(() => {
        chrome.commands?.getAll?.().then((commands) => {
            setShortcut(commands.find((c) => c.name === TOGGLE_SITE_COMMAND)?.shortcut || "");
        }).catch(() => {});
    }, []);

    useEffect(() => {
        loadEnabledPlatforms();
        loadSnoozedPlatforms();
        loadSchedule();
        loadPauseBeforeSnooze();
        loadStats();
        getCurrentPlatformId().then(setPlatformId);
    }, [loadEnabledPlatforms, loadSnoozedPlatforms, loadSchedule, loadPauseBeforeSnooze, loadStats]);

    const platform = PLATFORMS.find((p) => p.id === platformId);
    const isEnabled = platform ? enabledPlatforms.includes(platform.id) : false;
    const snoozedUntil = snoozedPlatforms.find((p) => p.platformId === platformId)?.until;
    const isSnoozed = snoozedUntil != null && snoozedUntil > now;
    const outsideSchedule = !isWithinSchedule(schedule, new Date(now));
    const hiddenToday = summarizeStats(stats, new Date(now)).today;

    // UPDATE THE CLOCK EVERY SECOND WHILE SNOOZED SO THE COUNTDOWN (AND ITS END) SHOWS
    useEffect(() => {
        if (!isSnoozed) return;
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, [isSnoozed]);

    const openSettings = () => {
        chrome.runtime.openOptionsPage();
        window.close();
    };

    return (
        <div className="space-y-4">

            <SnoozeGate />

            {/* HEADER */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <img src="/logo.svg" alt="" className="w-8 h-8" />
                    <span className="text-lg font-bold">Hushdoom</span>
                </div>
                <button type="button" onClick={openSettings} title="Open settings" aria-label="Open settings"
                    className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors cursor-pointer">
                    <LuSettings size={18} />
                </button>
            </div>

            {platformId === undefined && (
                <p className="text-sm text-neutral-400">Checking this page…</p>
            )}

            {/* NOT A SUPPORTED SITE (OR THE TAB NEEDS A RELOAD) */}
            {platformId === null && (
                <div className="rounded-2xl border border-neutral-700/50 bg-neutral-800/40 p-4 text-sm text-neutral-300 space-y-2">
                    <p className="font-medium text-white">Hushdoom isn't active on this page.</p>
                    <p className="text-neutral-400">
                        It works on YouTube, Instagram, X and 10 more sites. If this is one of them, reload the page.
                    </p>
                </div>
            )}

            {/* CURRENT SITE: ON/OFF AND SNOOZE */}
            {platform && (
                <div className={`rounded-2xl p-4 space-y-4 border ${isEnabled ? "bg-neutral-800/80 border-neutral-500" : "bg-neutral-800/40 border-neutral-700/50"}`}>

                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-neutral-700/50">
                                <platform.icon size={20} className={isEnabled ? "text-white" : "text-neutral-400"} />
                            </div>
                            <div>
                                <div className="font-semibold">{platform.name}</div>
                                <div className="text-xs text-neutral-400">
                                    {!isEnabled && "Feed visible"}
                                    {isEnabled && !isSnoozed && !outsideSchedule && "Feed hidden"}
                                    {isEnabled && !isSnoozed && outsideSchedule && "Feed visible · outside your schedule"}
                                    {isEnabled && isSnoozed && (
                                        <span className="text-orange-400">Snoozed · {formatRemainingSnooze(snoozedUntil)} left</span>
                                    )}
                                </div>
                            </div>
                        </div>
                        <ToogleButton id={platform.id} />
                    </div>

                    {isEnabled && !(outsideSchedule && !isSnoozed) && (
                        <div className="space-y-2">
                            {isSnoozed ? (
                                <button type="button" onClick={() => clearPlatformSnooze(platform.id)}
                                    className="w-full py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-medium transition-colors cursor-pointer">
                                    Hide the feed again now
                                </button>
                            ) : (
                                <>
                                    <p className="text-xs text-neutral-400">Show the feed for</p>
                                    <div className="grid grid-cols-4 gap-2">
                                        {SNOOZE_DURATIONS.map(({ label, minutes }) => (
                                            <button key={label} type="button"
                                                onClick={() => requestSnooze({
                                                    label: `${platform.name}, ${label}`,
                                                    onConfirm: () => { setPlatformSnooze(platform.id, minutes); setNow(Date.now()); },
                                                })}
                                                className="py-2 rounded-lg bg-neutral-900/60 border border-neutral-700/50 text-xs text-neutral-300 hover:border-orange-500/40 hover:text-orange-300 transition-colors cursor-pointer">
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* TIME SAVED TODAY (ESTIMATE, KEPT ON THIS DEVICE) */}
            <p className="text-xs text-neutral-400">
                Today: {hiddenToday} {hiddenToday === 1 ? "feed" : "feeds"} hidden · about{" "}
                <span className="text-white">{formatMinutes(hiddenToday * MINUTES_PER_BLOCKED_FEED)}</span> saved
            </p>

            {/* KEYBOARD SHORTCUT */}
            <div className="flex items-center justify-between text-xs text-neutral-500">
                <span>
                    {shortcut
                        ? <>Shortcut: <kbd className="px-1.5 py-0.5 rounded bg-neutral-800 border border-neutral-700 text-neutral-300">{shortcut}</kbd> hides or shows this feed</>
                        : "No keyboard shortcut set"}
                </span>
                {openShortcutSettings && (
                    <button type="button" onClick={() => { openShortcutSettings(); window.close(); }}
                        className="text-neutral-400 hover:text-orange-400 transition-colors cursor-pointer">
                        {shortcut ? "Change" : "Set one"}
                    </button>
                )}
            </div>

        </div>
    );
}
