// Draws the pictures shown when a page is shared (WhatsApp, LinkedIn, ...) into public/previews.
// One for the room, one for the notes page, one per subject and one per project with a picture.
// Usage: npm run build && npm run previews   (then rebuild). Run it after adding notes or a project.
// Uses Chrome or Edge; set CHROME_PATH to point at another Chromium browser.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import matter from "gray-matter";
import YAML from "yaml";

const PORT = 4191;
const SITE = `http://localhost:${PORT}/hitesh-engineering`;
const OUT = path.resolve("public/previews");
const NAME = "Hitesh Pranav Reddy";
const browser = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
].find((p) => p && fs.existsSync(p));
if (!browser) throw new Error("No Chrome or Edge found; set CHROME_PATH.");
if (!fs.existsSync("out/list/index.html")) throw new Error("Run `npm run build` first.");

// The site's own font, as the build emitted it. Cards are served from out/ so that it loads.
const fonts = (fs.readFileSync("out/list/index.html", "utf8").match(/@font-face\{[^}]*\}/g) ?? []).join("");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

const page = (body, css) => `<!doctype html><meta charset="utf-8"><style>${fonts}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden;background:#fbf8f1;color:#1f2023;font-family:"Shantell Sans",sans-serif;position:relative}
.text{position:absolute;left:72px;top:64px;bottom:60px;display:flex;flex-direction:column}
h1{font-weight:500;line-height:1.1;letter-spacing:-.01em}
.meta{color:#5d5a54;font-size:32px;margin-top:22px;line-height:1.35}
.name{margin-top:auto;font-size:28px;color:#b14d37}
img{position:absolute;border:1px solid #d9d2c4;background:#fff;object-fit:cover;object-position:top}
${css}</style>${body}`;

const text = (title, meta) => `<div class="text"><h1>${esc(title)}</h1><p class="meta">${esc(meta)}</p><p class="name">${NAME}</p></div>`;
const cover = (slug, style) => `<img src="${SITE}/notes-covers/${slug}.jpg" style="${style}">`;

const { subjects } = YAML.parse(fs.readFileSync("content/notes.yaml", "utf8"));
// The room follows the time in India, so set its clock to 10:30 on a Tuesday morning.
const day = `<script>{const D=Date,t=D.UTC(2027,0,5,5,0)-D.now();window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+t)}static now(){return D.now()+t}}}</script>`;
const cards = [{ name: "site", html: fs.readFileSync("out/index.html", "utf8").replace("<head>", `<head>${day}`) }];

const total = subjects.reduce((n, s) => n + s.pages, 0);
cards.push({
    name: "notes",
    html: page(
        text("Handwritten notes", `${subjects.length} subjects, ${total.toLocaleString("en")} pages`) +
            cover("cs", "left:690px;top:120px;transform:rotate(-7deg)") +
            cover("dvlsi", "left:800px;top:96px;transform:rotate(1deg)") +
            cover("emft", "left:905px;top:110px;transform:rotate(8deg)"),
        ".text{width:560px}h1{font-size:84px}img{width:300px;height:425px}",
    ),
});
for (const s of subjects) {
    const title = s.name ?? s.subject;
    const size = title.length > 34 ? 60 : title.length > 20 ? 70 : 84;
    cards.push({
        name: `notes-${s.slug}`,
        html: page(
            text(title, `${s.pages} pages of notes`) + cover(s.slug, ""),
            `.text{width:620px}h1{font-size:${size}px}img{right:90px;top:58px;width:365px;height:516px;transform:rotate(2deg)}`,
        ),
    });
}

for (const f of fs.readdirSync("content/projects").filter((x) => x.endsWith(".mdx"))) {
    const { data } = matter(fs.readFileSync(`content/projects/${f}`, "utf8"));
    if (data.group === "archive" || !data.images?.length) continue;
    cards.push({
        name: `project-${f.replace(/\.mdx$/, "")}`,
        html: page(
            text(data.title, (data.stack ?? []).slice(0, 3).join(" · ")) + `<img src="${SITE}/${data.images[0].src}">`,
            ".text{width:470px}h1{font-size:68px}.meta{font-size:28px}img{left:590px;top:64px;width:760px;height:502px;object-position:left top}",
        ),
    });
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "previews-"));
const draft = path.resolve("out/preview-card.html");
fs.mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ["scripts/serve-out.mjs", String(PORT)], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 800));
try {
    for (const c of cards) {
        fs.writeFileSync(draft, c.html);
        execFileSync(
            browser,
            ["--headless", "--disable-gpu", "--hide-scrollbars", "--window-size=1200,630", "--virtual-time-budget=8000", `--user-data-dir=${path.join(tmp, "profile")}`, `--screenshot=${path.join(OUT, `${c.name}.jpg`)}`, `${SITE}/preview-card.html`],
            { stdio: "ignore" },
        );
        console.log(c.name);
    }
} finally {
    server.kill();
    fs.rmSync(draft, { force: true });
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
