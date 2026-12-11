import { useStatsStore } from "../zustand/stats.store";
import { MINUTES_PER_BLOCKED_FEED, KEEP_DAYS, formatMinutes, summarizeStats } from "../utils/stats";

// "TIME SAVED" CARD ON THE SITES TAB
export default function Stats() {

    const { stats, resetStats } = useStatsStore();
    const { today, week, total } = summarizeStats(stats);

    const columns = [
        { label: "Today", count: today },
        { label: "Last 7 days", count: week },
        { label: `Last ${KEEP_DAYS} days`, count: total },
    ];

    return (
        <div className="p-4 rounded-2xl bg-neutral-800/60 border border-neutral-700/50 space-y-3">

            <div className="grid grid-cols-3 gap-3 text-center">
                {columns.map(({ label, count }) => (
                    <div key={label}>
                        <div className="text-xl font-bold text-white">{formatMinutes(count * MINUTES_PER_BLOCKED_FEED)}</div>
                        <div className="text-xs text-neutral-400">{label}</div>
                        <div className="text-[11px] text-neutral-500">{count} {count === 1 ? "feed" : "feeds"} hidden</div>
                    </div>
                ))}
            </div>

            <div className="flex items-start justify-between gap-3 text-[11px] text-neutral-500">
                <p>
                    Estimated time saved, counting {MINUTES_PER_BLOCKED_FEED} minutes each time Hushdoom hid a feed.
                    Kept only on this device and never sent anywhere.
                </p>
                {total > 0 && (
                    <button type="button" onClick={() => { if (window.confirm("Reset the time-saved counter?")) resetStats(); }}
                        className="shrink-0 text-neutral-400 hover:text-orange-400 transition-colors cursor-pointer">
                        Reset
                    </button>
                )}
            </div>

        </div>
    );
}
