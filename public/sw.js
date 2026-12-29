/*
 * Offline notes. Registered only after a visitor saves a PDF (lib/offline.ts), and removed with the last one.
 * The page fills the caches; this file only reads them:
 *   notes-pdf        saved PDFs
 *   shell-<version>  the pages, scripts and fonts of one build
 *   offline-meta     which shell is complete ("current")
 */
const BASE = "/hitesh-engineering/";
const SLOW_MS = 5000; // with a saved copy at hand, don't wait longer than this for a bad connection

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

async function shell() {
    const now = await (await caches.open("offline-meta")).match(BASE + "current");
    return now ? caches.open(`shell-${await now.text()}`) : null;
}

const saved = async (path) => (await shell())?.match(path, { ignoreSearch: true });

async function page(request) {
    const url = new URL(request.url);
    const copy = await saved(url.pathname.endsWith("/") ? url.pathname : url.pathname + "/");
    try {
        const live = fetch(request);
        if (!copy) return await live;
        live.catch(() => {});
        const slow = new Promise((_, no) => setTimeout(() => no(new Error("slow")), SLOW_MS));
        return await Promise.race([live, slow]);
    } catch {
        return copy ?? Response.redirect(`${BASE}offline/?missing=1`);
    }
}

/** A saved PDF, or the part of it that was asked for. */
async function pdf(request) {
    const hit = await (await caches.open("notes-pdf")).match(request.url, { ignoreSearch: true });
    if (!hit) return fetch(request);
    const file = await hit.blob();
    const headers = { "Content-Type": "application/pdf", "Accept-Ranges": "bytes" };
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("range") ?? "");
    if (!range) return new Response(file, { headers: { ...headers, "Content-Length": file.size } });
    const from = Number(range[1]);
    const to = Math.min(range[2] ? Number(range[2]) : Infinity, file.size - 1);
    if (from > to) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${file.size}` } });
    return new Response(file.slice(from, to + 1), { status: 206, headers: { ...headers, "Content-Length": to - from + 1, "Content-Range": `bytes ${from}-${to}/${file.size}` } });
}

self.addEventListener("fetch", (e) => {
    const { request } = e;
    const url = new URL(request.url);
    if (request.method !== "GET" || url.origin !== location.origin || !url.pathname.startsWith(BASE)) return;
    if (request.headers.has("x-offline-save")) return; // the page is filling a cache and needs the real thing
    if (url.pathname.endsWith(".pdf")) return e.respondWith(pdf(request)); // before pages: "Open in new tab" is a navigation too
    if (request.mode === "navigate") return e.respondWith(page(request));
    // File names in here change with their contents, so a saved copy is always right.
    if (url.pathname.startsWith(`${BASE}_next/static/`)) return e.respondWith(saved(url.pathname).then((hit) => hit ?? fetch(request)));
    if (/\/(vendor|notes-covers)\/|\/(topics\.json|favicon\.png)$/.test(url.pathname))
        return e.respondWith(fetch(request).catch(async () => (await saved(url.pathname)) ?? Response.error()));
});
