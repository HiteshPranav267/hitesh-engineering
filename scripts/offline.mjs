// Runs after `next build`. Writes out/offline.json: the files that make the notes work without internet,
// and a version that changes when any of them does. lib/offline.ts reads it when a visitor saves a PDF.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const OUT = "out";
const PAGES = ["", "notes/", "log/", "offline/", "list/", "about/", "play/", "play/logic/", "badges/"];

const under = (dir) => fs.readdirSync(path.join(OUT, dir), { withFileTypes: true, recursive: true }).filter((f) => f.isFile()).map((f) => path.relative(OUT, path.join(f.parentPath ?? f.path, f.name)).replaceAll("\\", "/"));
const files = [...PAGES, "notes/topics.json", "favicon.png", ...under("_next/static"), ...under("vendor"), ...under("notes-covers")];
const subjects = fs.readdirSync(`${OUT}/notes`, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(`${OUT}/notes/${d.name}/index.html`)).map((d) => `notes/${d.name}/`);

const hash = crypto.createHash("sha256");
let size = 0;
for (const f of [...files, ...subjects].sort()) {
    const data = fs.readFileSync(path.join(OUT, f, f.endsWith("/") || !f ? "index.html" : ""));
    hash.update(f).update(data);
    size += data.length;
}
fs.writeFileSync(`${OUT}/offline.json`, JSON.stringify({ version: hash.digest("hex").slice(0, 12), files }));
console.log(`offline.json: ${files.length} files, ${(size / 1e6).toFixed(1)} MB with ${subjects.length} subject pages`);
