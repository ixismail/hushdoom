import { useRef, useState } from "react";
import { LuDownload, LuUpload } from "react-icons/lu";

import { applyBackup, createBackup, parseBackup } from "../utils/backup";
import { useQuotesStore } from "../zustand/quotes.store";

// "BACK UP AND RESTORE": DOWNLOAD SETTINGS AND CUSTOM QUOTES AS JSON, OR LOAD THEM FROM A FILE
export default function Backup() {

    const fileInput = useRef(null);
    const [message, setMessage] = useState(null); // { type: "ok" | "error", text }
    const { loadCustomQuotesAndSettings } = useQuotesStore();

    const handleExport = async () => {
        try {
            const backup = await createBackup(chrome.runtime.getManifest?.().version);
            const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `hushdoom-backup-${backup.exportedAt.slice(0, 10)}.json`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            setMessage({ type: "ok", text: `Saved ${backup.customQuotes.length} custom quotes and your settings.` });
        } catch (error) {
            setMessage({ type: "error", text: `Couldn't create the backup: ${error.message}` });
        }
    };

    const handleImport = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = ""; // ALLOW CHOOSING THE SAME FILE AGAIN
        if (!file) return;

        try {
            const parsed = parseBackup(await file.text());
            const ok = window.confirm(
                "Replace your current settings with the ones in this file?\n\nCustom quotes from the file will be added to yours."
            );
            if (!ok) return;

            const { settingsCount, quotesAdded, quotesSkipped } = await applyBackup(parsed);
            await loadCustomQuotesAndSettings(); // THE OTHER STORES RELOAD THROUGH storage.onChanged
            setMessage({
                type: "ok",
                text: `Restored ${settingsCount} settings and added ${quotesAdded} quotes`
                    + (quotesSkipped ? ` (${quotesSkipped} you already had were skipped).` : "."),
            });
        } catch (error) {
            setMessage({ type: "error", text: error.message });
        }
    };

    return (
        <section className="space-y-3">

            <h3 className="text-sm font-medium text-neutral-400">
                Back up and restore
            </h3>

            <p className="text-sm text-neutral-400">
                Save your sites, schedule, quote settings and custom quotes to a file, or load them on another computer.
            </p>

            <div className="flex flex-wrap gap-2">
                <button type="button" onClick={handleExport}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-neutral-700/50 text-neutral-200 hover:bg-orange-500/20 hover:text-orange-300 transition-colors cursor-pointer">
                    <LuDownload size={16} />
                    Export to file
                </button>
                <button type="button" onClick={() => fileInput.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-neutral-700/50 text-neutral-200 hover:bg-orange-500/20 hover:text-orange-300 transition-colors cursor-pointer">
                    <LuUpload size={16} />
                    Import from file
                </button>
                <input ref={fileInput} type="file" accept="application/json,.json" onChange={handleImport} className="hidden" aria-hidden="true" />
            </div>

            {message && (
                <p role="status" className={`text-sm ${message.type === "ok" ? "text-green-400" : "text-red-400"}`}>
                    {message.text}
                </p>
            )}

        </section>
    );
}
