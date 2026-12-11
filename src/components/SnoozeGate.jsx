import { useEffect, useState } from "react";
import { useSnoozeGateStore } from "../zustand/snoozeGate.store";

export const SNOOZE_WAIT_SECONDS = 10;

// THE ANSWER ISN'T SAVED ANYWHERE: THE QUESTION IS THERE TO MAKE THE SNOOZE A CHOICE, NOT A REFLEX
const REASONS = [
    "Looking for something specific",
    "Replying to someone",
    "Taking a planned break",
    "Just bored, honestly",
];

// "WHY ARE YOU HERE?" PROMPT SHOWN BEFORE A SNOOZE STARTS (WHEN "PAUSE BEFORE SNOOZING" IS ON)
export default function SnoozeGate() {
    const { pending, cancelSnooze, confirmSnooze } = useSnoozeGateStore();
    if (!pending) return null;
    // A NEW KEY PER REQUEST RESETS THE COUNTDOWN AND THE CHOSEN REASON
    return <SnoozeGatePrompt key={pending.id} label={pending.label} onCancel={cancelSnooze} onConfirm={confirmSnooze} />;
}

function SnoozeGatePrompt({ label, onCancel, onConfirm }) {

    const [secondsLeft, setSecondsLeft] = useState(SNOOZE_WAIT_SECONDS);
    const [reason, setReason] = useState(null);

    useEffect(() => {
        const id = setInterval(() => {
            setSecondsLeft((s) => {
                if (s <= 1) clearInterval(id);
                return Math.max(0, s - 1);
            });
        }, 1000);
        return () => clearInterval(id);
    }, []);

    const canContinue = secondsLeft === 0 && reason !== null;

    return (
        <div onClick={onCancel} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
            <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="snooze-gate-title"
                className="w-full max-w-sm rounded-2xl bg-neutral-800 border border-neutral-700 shadow-xl p-5 space-y-4 theme-animation">

                <div>
                    <h3 id="snooze-gate-title" className="text-lg font-semibold text-white">Why are you here?</h3>
                    <p className="text-xs text-neutral-400 mt-1">
                        You're about to show the feed for {label}. Take a breath first.
                    </p>
                </div>

                <div className="space-y-2">
                    {REASONS.map((r) => (
                        <button key={r} type="button" aria-pressed={reason === r} onClick={() => setReason(r)}
                            className={`w-full px-3 py-2 rounded-lg text-left text-sm transition-colors cursor-pointer ${reason === r
                                ? "bg-orange-500/20 border border-orange-500/60 text-orange-200"
                                : "bg-neutral-900/60 border border-neutral-700/50 text-neutral-300 hover:text-white"}`}>
                            {r}
                        </button>
                    ))}
                </div>

                {reason === REASONS[3] && (
                    <p className="text-xs text-orange-300">
                        That's what the feed is counting on. You can still go ahead, but closing the tab is also an option.
                    </p>
                )}

                <div className="flex gap-2 pt-1">
                    <button type="button" onClick={onCancel}
                        className="flex-1 py-2 rounded-lg bg-neutral-700 hover:bg-neutral-600 text-white text-sm font-medium transition-colors cursor-pointer">
                        Never mind
                    </button>
                    <button type="button" onClick={onConfirm} disabled={!canContinue}
                        className="flex-1 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-orange-500">
                        {secondsLeft > 0 ? `Wait ${secondsLeft}s` : reason === null ? "Pick a reason" : "Show the feed"}
                    </button>
                </div>
            </div>
        </div>
    );
}
