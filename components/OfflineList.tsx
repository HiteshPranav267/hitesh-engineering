"use client";

import Link from "next/link";
import SaveOffline from "@/components/SaveOffline";
import { useBrowserValue } from "@/lib/browser";
import { cancel, canSave, isSaved, mb, remove, useInstall, useJob, useSaved } from "@/lib/offline";
import type { OfflineFile } from "@/lib/offline-files";

interface Subject {
    slug: string;
    title: string;
    year: number;
    files: OfflineFile[];
}

const YEARS: Record<number, string> = { 1: "First year", 2: "Second year", 3: "Third year", 4: "Fourth year" };

/** Every subject with a button to save it, and what is already on this device. */
export default function OfflineList({ subjects }: { subjects: Subject[] }) {
    const able = useBrowserValue([], canSave, true);
    const online = useBrowserValue(["online", "offline"], () => navigator.onLine, true);
    const missing = useBrowserValue([], () => new URLSearchParams(location.search).has("missing"), false);
    const saved = useSaved();
    const job = useJob();
    const install = useInstall();
    const all = subjects.flatMap((s) => s.files);
    const here = subjects.filter((s) => s.files.some((f) => f.stem in saved));
    const size = Object.values(saved).reduce((n, f) => n + f.bytes, 0);
    const years = [...new Set(subjects.map((s) => s.year))].sort();

    if (!able) return <p>This browser can&apos;t save pages. If you opened this inside another app, open it in Chrome or Safari instead.</p>;
    return (
        <>
            {missing && <p className="offline-note">You&apos;re offline, and that page isn&apos;t saved on this device.{here.length ? " These are:" : ""}</p>}
            {job.error && (
                <p className="offline-note" role="alert">
                    {job.error}
                </p>
            )}
            {here.length > 0 && (
                <section className="section" aria-labelledby="h-here">
                    <h2 id="h-here">On this device</h2>
                    <ul className="offline-list">
                        {here.map((s) => {
                            const n = s.files.filter((f) => f.stem in saved).length;
                            return (
                                <li key={s.slug}>
                                    <Link href={`/notes/${s.slug}/?u=${s.files.find((f) => f.stem in saved)!.stem}`} prefetch={false}>
                                        {s.title}
                                    </Link>
                                    <span className="meta">{n === s.files.length ? "everything" : `${n} of ${s.files.length} PDFs`}</span>
                                </li>
                            );
                        })}
                    </ul>
                    <p className="meta">
                        {mb(size)} in all.{" "}
                        <button type="button" className="text-button" onClick={() => window.confirm("Remove every saved subject from this device?") && remove(Object.keys(saved))}>
                            Remove all
                        </button>
                    </p>
                </section>
            )}
            {install && (
                <p>
                    <button type="button" className="tool-button" onClick={() => install.prompt()}>
                        Install as an app
                    </button>
                </p>
            )}
            {job.waiting.length > 0 && (
                <p className="offline-note" role="status">
                    Saving. Keep this site open until it&apos;s done.{" "}
                    <button type="button" className="text-button" onClick={cancel}>
                        Cancel
                    </button>
                </p>
            )}
            {online &&
                years.map((y) => (
                    <section key={y} className="section" aria-labelledby={`o-${y}`}>
                        <h2 id={`o-${y}`}>{YEARS[y]}</h2>
                        <ul className="offline-list">
                            {subjects
                                .filter((s) => s.year === y)
                                .map((s) => (
                                    <li key={s.slug}>
                                        <Link href={`/notes/${s.slug}/`} prefetch={false}>
                                            {s.title}
                                        </Link>
                                        <SaveOffline files={s.files} quiet />
                                    </li>
                                ))}
                        </ul>
                    </section>
                ))}
            {online && <p className="meta">All of it is {mb(all.filter((f) => !isSaved(saved, f)).reduce((n, f) => n + f.bytes, 0))}, so use Wi-Fi and take what you need.</p>}
        </>
    );
}
