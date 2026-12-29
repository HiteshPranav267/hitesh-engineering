"use client";

import { useBrowserValue } from "@/lib/browser";
import { cancel, canSave, isSaved, mb, remove, save, useJob, useSaved } from "@/lib/offline";
import type { OfflineFile } from "@/lib/offline-files";

/**
 * Saves some PDFs for reading without internet. `what` names them for the button: "Save this unit offline".
 * `quiet` leaves errors to another button or line on the page, as the download is shared.
 */
export default function SaveOffline({ files, what = "", quiet = false }: { files: OfflineFile[]; what?: string; quiet?: boolean }) {
    const able = useBrowserValue([], canSave, true);
    const saved = useSaved();
    const job = useJob();
    if (!able) return null;
    const left = files.filter((f) => !isSaved(saved, f));
    const mine = files.some((f) => job.waiting.includes(f.stem));
    const old = left.some((f) => f.stem in saved);
    return (
        <span className="save-offline">
            {mine ? (
                <>
                    <progress max={job.total} value={job.done} aria-label="Saving for offline" />
                    <span className="meta">
                        {Math.min(100, Math.floor((job.done / job.total) * 100))}% of {mb(job.total)}
                    </span>
                    <button type="button" className="text-button" onClick={cancel}>
                        Cancel
                    </button>
                </>
            ) : left.length ? (
                <button type="button" className="tool-button" onClick={() => save(files)}>
                    {old ? "Get the new version" : `Save ${what ? `${what} ` : ""}offline`} ({mb(left.reduce((n, f) => n + f.bytes, 0))})
                </button>
            ) : (
                <>
                    <span className="saved-mark">Saved offline ✓</span>
                    <button type="button" className="text-button" onClick={() => remove(files.map((f) => f.stem))}>
                        Remove
                    </button>
                </>
            )}
            {job.error && !quiet && (
                <span className="meta" role="alert">
                    {job.error}
                </span>
            )}
        </span>
    );
}
