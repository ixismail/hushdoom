import { useEffect, useState } from "react";

import { useScheduleStore } from "../zustand/schedule.store";
import { DAY_LABELS, describeDays, isWithinSchedule } from "../utils/schedule";

// MONDAY FIRST
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export default function Schedule() {

    const { schedule, updateSchedule, toggleDay } = useScheduleStore();

    // KEEP "RIGHT NOW" UP TO DATE WHILE THE TAB IS OPEN
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 30 * 1000);
        return () => clearInterval(id);
    }, []);

    const hidingNow = isWithinSchedule(schedule, new Date(now));
    const overnight = schedule.start > schedule.end;

    return (
        <div className="theme-animation space-y-6">

            <div>
                <h2 className="text-sm font-medium text-neutral-400 mb-2">
                    Schedule.
                </h2>
                <p className="text-xs text-neutral-500 mb-4">
                    Only hide feeds at certain times, such as during work hours. Applies to every site you've switched on.
                </p>
            </div>

            <div className="max-w-md mx-auto space-y-5 p-5 rounded-2xl bg-neutral-800/60 border border-neutral-700/50">

                {/* ON/OFF */}
                <div className="flex items-center justify-between gap-4">
                    <div>
                        <div className="font-semibold text-white">Only hide feeds on a schedule</div>
                        <div className="text-xs text-neutral-400">
                            {schedule.enabled ? "Feeds are visible outside these hours." : "Off: feeds are hidden at all times."}
                        </div>
                    </div>
                    <button type="button" role="switch" aria-checked={schedule.enabled} aria-label="Only hide feeds on a schedule"
                        onClick={() => updateSchedule({ enabled: !schedule.enabled })}
                        className={`relative shrink-0 w-11 h-6 rounded-full transition-all duration-300 cursor-pointer ${schedule.enabled ? "bg-green-500" : "bg-neutral-700/50"}`}>
                        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-md transition-all duration-300 ${schedule.enabled ? "left-6" : "left-1"}`} />
                    </button>
                </div>

                {schedule.enabled && (
                    <>
                        {/* DAYS */}
                        <div>
                            <div className="text-xs text-neutral-400 mb-2">Days</div>
                            <div className="grid grid-cols-7 gap-1.5">
                                {DAY_ORDER.map((day) => {
                                    const selected = schedule.days.includes(day);
                                    return (
                                        <button key={day} type="button" aria-pressed={selected}
                                            onClick={() => toggleDay(day)}
                                            className={`py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${selected
                                                ? "bg-orange-500 text-white"
                                                : "bg-neutral-900/60 text-neutral-400 border border-neutral-700/50 hover:text-white"}`}>
                                            {DAY_LABELS[day]}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* HOURS */}
                        <div className="grid grid-cols-2 gap-3">
                            <label className="text-xs text-neutral-400">
                                From
                                <input type="time" value={schedule.start} required
                                    onChange={(e) => e.target.value && updateSchedule({ start: e.target.value })}
                                    className="mt-1 w-full px-3 py-2 rounded-lg bg-neutral-900 border border-neutral-600 text-white text-sm scheme-dark focus:outline-none focus:ring-1 focus:ring-orange-500" />
                            </label>
                            <label className="text-xs text-neutral-400">
                                To
                                <input type="time" value={schedule.end} required
                                    onChange={(e) => e.target.value && updateSchedule({ end: e.target.value })}
                                    className="mt-1 w-full px-3 py-2 rounded-lg bg-neutral-900 border border-neutral-600 text-white text-sm scheme-dark focus:outline-none focus:ring-1 focus:ring-orange-500" />
                            </label>
                        </div>

                        {/* SUMMARY */}
                        <div className="text-xs text-neutral-400 space-y-1">
                            <p>
                                Feeds are hidden <span className="text-white">{describeDays(schedule.days)}</span>,{" "}
                                <span className="text-white">
                                    {schedule.start === schedule.end ? "all day" : `${schedule.start}–${schedule.end}`}
                                </span>
                                {overnight && " (continues past midnight)"}.
                            </p>
                            <p className={hidingNow ? "text-green-400" : "text-orange-400"}>
                                Right now: feeds are {hidingNow ? "hidden" : "visible"}.
                            </p>
                        </div>
                    </>
                )}
            </div>

        </div>
    );
}
