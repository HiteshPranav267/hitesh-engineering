"use client";

import { useMemo } from "react";
import { safeStorage, setStorage, useBrowserValue } from "@/lib/browser";
import { findEgg } from "@/lib/eggs";
import type { OfflineFile } from "@/lib/offline-files";
import { asset, NOTES_PDF_BASE } from "@/lib/site";

/*
 * Saving notes for offline use. PDFs go into the browser's cache storage along with the site's own files,
 * and public/sw.js serves them when there is no connection. Nothing is cached until a visitor asks for it.
 */

/** stem -> what was saved */
type Saved = Record<string, { slug: string; pdf: string; revised: string; bytes: number }>;

const KEY = "offline-notes";
const PDFS = "notes-pdf";
const META = "offline-meta";
const CURRENT = asset("current");
const REAL = { "x-offline-save": "1" }; // tells sw.js to stay out of the way

const pdfUrl = (pdf: string) => new URL(`${NOTES_PDF_BASE}/${pdf}`, location.href).href;
export const mb = (bytes: number) => `${bytes < 1e6 ? "under 1" : Math.round(bytes / 1e6)} MB`;
export const canSave = () => typeof caches !== "undefined" && "serviceWorker" in navigator;

/* ---------- what is saved ---------- */

const read = () => safeStorage("local", KEY) ?? "";
function parse(raw: string): Saved {
    try {
        const x = JSON.parse(raw);
        return x && typeof x === "object" && !Array.isArray(x) ? x : {};
    } catch {
        return {};
    }
}
const write = (s: Saved) => setStorage("local", KEY, JSON.stringify(s));

export function useSaved(): Saved {
    const raw = useBrowserValue(["storagechange", "storage"], read, "");
    return useMemo(() => parse(raw), [raw]);
}
/** Saved, and still the version on the site. */
export const isSaved = (s: Saved, f: OfflineFile) => s[f.stem]?.revised === f.revised;

/* ---------- the job that is running, shared by every button on the page ---------- */

export interface Job {
    waiting: string[]; // stems, the first is being fetched
    done: number;
    total: number;
    error: string | null;
}
const IDLE: Job = { waiting: [], done: 0, total: 0, error: null };
let job = IDLE;
let queue: OfflineFile[] = [];
let stop: AbortController | null = null;

function show(next: Partial<Job>) {
    job = { ...job, ...next };
    window.dispatchEvent(new Event("offlinejob"));
}
export const useJob = () => useBrowserValue(["offlinejob"], () => job, IDLE);

const leaving = (e: BeforeUnloadEvent) => e.preventDefault();

/* ---------- saving ---------- */

/** Copies one build's pages and scripts, then switches to it. Files that did not change come from the old copy. */
async function saveShell(slugs: string[], signal?: AbortSignal) {
    const res = await fetch(asset("offline.json"), { cache: "no-store", headers: REAL, signal });
    if (!res.ok) throw new Error("no offline.json");
    const { version, files } = (await res.json()) as { version: string; files: string[] };
    const name = `shell-${version}`;
    const shell = await caches.open(name);
    const want = [...files, ...slugs.map((s) => `notes/${s}/`)].map((f) => asset(f));
    const have = new Set((await shell.keys()).map((r) => r.url));
    const missing = want.filter((u) => !have.has(new URL(u, location.href).href));
    const get = async (url: string) => {
        const old = url.includes("/_next/static/") ? await caches.match(url) : undefined;
        const r = old ?? (await fetch(url, { cache: "no-store", headers: REAL, signal }));
        if (!r.ok) throw new Error(`${r.status} ${url}`);
        await shell.put(url, r);
    };
    while (missing.length) await Promise.all(missing.splice(0, 6).map(get));
    await (await caches.open(META)).put(CURRENT, new Response(version));
    for (const k of await caches.keys()) if (k.startsWith("shell-") && k !== name) await caches.delete(k);
}

async function savePdf(f: OfflineFile, signal: AbortSignal, onBytes: (n: number) => void) {
    const url = pdfUrl(f.pdf);
    const res = await fetch(url, { cache: "no-store", headers: REAL, signal });
    if (!res.ok || !res.body) throw new Error(`${res.status} ${url}`);
    const counted = res.body.pipeThrough(
        new TransformStream<Uint8Array, Uint8Array>({
            transform(chunk, out) {
                onBytes(chunk.length);
                out.enqueue(chunk);
            },
        }),
    );
    await (await caches.open(PDFS)).put(url, new Response(counted, { headers: { "Content-Type": "application/pdf" } }));
}

async function run() {
    stop = new AbortController();
    window.addEventListener("beforeunload", leaving);
    try {
        await navigator.serviceWorker.register(asset("sw.js"), { scope: asset("") });
        navigator.storage?.persist?.().catch(() => {}); // asks the browser not to clear these when space is low
        let ready = "";
        while (queue.length) {
            const slugs = [...new Set([...Object.values(parse(read())).map((s) => s.slug), ...queue.map((f) => f.slug)])];
            if (slugs.join() !== ready) await saveShell(slugs, stop.signal);
            ready = slugs.join();
            const f = queue[0];
            const before = job.done;
            let shown = 0;
            await savePdf(f, stop.signal, (n) => {
                const pc = Math.floor(((job.done + n) / job.total) * 200);
                job = { ...job, done: job.done + n };
                if (pc !== shown) show({});
                shown = pc;
            });
            write({ ...parse(read()), [f.stem]: { slug: f.slug, pdf: f.pdf, revised: f.revised, bytes: job.done - before } });
            queue = queue.slice(1);
            show({ waiting: queue.map((x) => x.stem) });
            findEgg("offline");
        }
        show(IDLE);
    } catch (e) {
        const cancelled = stop.signal.aborted;
        const full = (e as Error)?.name === "QuotaExceededError";
        queue = [];
        show({ ...IDLE, error: cancelled ? null : full ? "This browser is out of space. Remove a subject and try again." : "The download stopped. Check your connection and try again." });
        await tidy();
    } finally {
        stop = null;
        window.removeEventListener("beforeunload", leaving);
    }
}

/** Adds PDFs to the download, skipping any already saved. */
export function save(files: OfflineFile[]) {
    const have = parse(read());
    const more = files.filter((f) => !isSaved(have, f) && !queue.some((q) => q.stem === f.stem));
    if (!more.length) return;
    queue = [...queue, ...more];
    show({ waiting: queue.map((f) => f.stem), total: job.total + more.reduce((n, f) => n + f.bytes, 0), error: null });
    if (!stop) run();
}

export const cancel = () => stop?.abort();

/** With nothing saved, take every trace of this out of the browser. */
async function tidy() {
    if (stop && !stop.signal.aborted && queue.length) return;
    if (Object.keys(parse(read())).length) return;
    for (const k of await caches.keys()) if (k === PDFS || k === META || k.startsWith("shell-")) await caches.delete(k);
    await (await navigator.serviceWorker.getRegistration(asset("")))?.unregister();
}

export async function remove(stems: string[]) {
    const have = parse(read());
    const cache = await caches.open(PDFS);
    for (const s of stems) {
        if (have[s]) await cache.delete(pdfUrl(have[s].pdf));
        delete have[s];
    }
    write(have);
    await tidy();
}

/** On each visit: forget PDFs the browser has thrown away, and bring the saved pages up to the live build. */
export async function keepFresh() {
    const have = parse(read());
    if (!Object.keys(have).length || !canSave() || stop) return;
    const cache = await caches.open(PDFS);
    const there = new Set((await cache.keys()).map((r) => r.url));
    const kept = Object.fromEntries(Object.entries(have).filter(([, f]) => there.has(pdfUrl(f.pdf))));
    if (Object.keys(kept).length !== Object.keys(have).length) {
        write(kept);
        await tidy();
    }
    if (navigator.onLine && Object.keys(kept).length) {
        await navigator.serviceWorker.register(asset("sw.js"), { scope: asset("") });
        await saveShell([...new Set(Object.values(kept).map((f) => f.slug))]);
    }
}

/* ---------- installing as an app ---------- */

interface InstallEvent extends Event {
    prompt: () => Promise<unknown>;
}
let install: InstallEvent | null = null;

export function watchInstall() {
    const keep = (e: Event) => {
        install = e as InstallEvent;
        window.dispatchEvent(new Event("installready"));
    };
    const gone = () => {
        install = null;
        window.dispatchEvent(new Event("installready"));
    };
    window.addEventListener("beforeinstallprompt", keep);
    window.addEventListener("appinstalled", gone);
    return () => {
        window.removeEventListener("beforeinstallprompt", keep);
        window.removeEventListener("appinstalled", gone);
    };
}
export const useInstall = () => useBrowserValue(["installready"], () => install, null);
