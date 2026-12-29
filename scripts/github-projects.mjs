// Reads the public repos tagged with a portfolio-* topic and writes content/github.json,
// which the /github/ page and `git log` in the terminal are built from. The deploy workflow runs it on every push and nightly;
// the committed copy is what local builds use, and the fallback when GitHub can't be reached.
// Usage: npm run github:sync   (GITHUB_TOKEN is optional and only raises the rate limit)
import fs from "node:fs";

const USER = "HiteshPranav267";
const OUT = "content/github.json";
const GROUPS = { "portfolio-rtl": "rtl", "portfolio-tools": "tools", "portfolio-software": "software" };
const LOG = 10; // commits kept per repo, for `git log` in the site's terminal
const HDL = ["SystemVerilog", "Verilog", "VHDL"];
const SKIP = ["HTML", "CSS", "Shell", "Batchfile", "Makefile", "Dockerfile", "Starlark"];

async function api(path, { optional = false } = {}) {
    const res = await fetch(`https://api.github.com${path}`, {
        headers: {
            Accept: "application/vnd.github+json",
            "User-Agent": "portfolio-sync",
            ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
        },
        signal: AbortSignal.timeout(20_000),
    });
    if (optional && res.status === 404) return null;
    if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
    return res.json();
}

/** Hardware languages first, then by size; anything under 5% of the repo is left out. */
function topLanguages(bytes) {
    const all = Object.entries(bytes).filter(([name]) => !SKIP.includes(name));
    const total = all.reduce((n, [, b]) => n + b, 0);
    return all
        .filter(([name, b]) => HDL.includes(name) || b / total >= 0.05)
        .sort(([a, x], [b, y]) => HDL.includes(b) - HDL.includes(a) || y - x)
        .map(([name]) => name);
}

/** "Metro_Interlock_Manual.pdf" in metro-interlock becomes "Manual". */
function docLabel(file, repo) {
    const own = repo.toLowerCase().split(/[-_]/);
    const words = file.replace(/\.\w+$/, "").split(/[-_\s]+/);
    const left = words.filter((w) => !own.includes(w.toLowerCase()));
    const label = (left.length ? left : words).join(" ").toLowerCase();
    if (label === "notes") return "Design notes";
    return label[0].toUpperCase() + label.slice(1);
}

async function describe(r, group) {
    const [languages, commits, docs] = await Promise.all([
        api(`/repos/${r.full_name}/languages`),
        api(`/repos/${r.full_name}/commits?per_page=${LOG}`),
        api(`/repos/${r.full_name}/contents/docs`, { optional: true }),
    ]);
    return {
        name: r.name,
        group,
        description: r.description ?? "",
        url: r.html_url,
        homepage: r.homepage || null,
        languages: topLanguages(languages),
        updated: commits[0].commit.committer.date,
        commits: commits.map((c) => ({ sha: c.sha.slice(0, 7), date: c.commit.committer.date, message: c.commit.message.split("\n")[0] })),
        docs: (Array.isArray(docs) ? docs : [])
            .filter((d) => d.type === "file" && /\.(md|pdf)$/i.test(d.name))
            .map((d) => ({ label: docLabel(d.name, r.name), url: d.html_url })),
    };
}

const tagged = [];
for (let page = 1; ; page++) {
    const batch = await api(`/users/${USER}/repos?per_page=100&page=${page}`);
    for (const r of batch) {
        const topic = r.topics.find((t) => t in GROUPS);
        if (topic && !r.private) tagged.push(describe(r, GROUPS[topic]));
    }
    if (batch.length < 100) break;
}
const repos = (await Promise.all(tagged)).sort((a, b) => b.updated.localeCompare(a.updated));
if (!repos.length) throw new Error("no repo has a portfolio-* topic; keeping the old file");

fs.writeFileSync(OUT, JSON.stringify({ repos }, null, 2) + "\n");
console.log(`${OUT}: ${repos.map((r) => r.name).join(", ")}`);
