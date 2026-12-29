// Copies approved guestbook notes from GitHub issues to content/guestbook.json for /guestbook/.
// A note is approved by adding the label guestbook-ok, which only people with write access can do.
// A note edited after it was approved is left out until the label is removed and added again.
// The deploy workflow runs it before each build. Needs GITHUB_TOKEN; without one it keeps the last copy.
// Usage: npm run guestbook:sync
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const OUT = "content/guestbook.json";
const OK = "guestbook-ok";
const MAX = 200;
const QUERY = `query($after: String) {
  repository(owner: "HiteshPranav267", name: "hitesh-engineering") {
    issues(first: 100, after: $after, labels: ["${OK}"], orderBy: { field: CREATED_AT, direction: DESC }) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number body createdAt lastEditedAt author { login }
        timelineItems(last: 50, itemTypes: [LABELED_EVENT]) { nodes { ... on LabeledEvent { createdAt label { name } } } }
      }
    }
  }
}`;

/** The answer under one heading of the issue form. */
function field(body, heading) {
    const part = body.replace(/\r/g, "").split(/^### /m).find((p) => p.startsWith(`${heading}\n`));
    const text = part?.slice(heading.length).replace(/\s+/g, " ").trim() ?? "";
    return text === "_No response_" ? "" : text;
}

/** An issue as a note for the wall, or null if it should not be shown. */
export function toNote(issue) {
    const approved = issue.timelineItems.nodes.filter((e) => e.label?.name === OK).map((e) => e.createdAt).sort().at(-1);
    if (!approved || (issue.lastEditedAt && issue.lastEditedAt > approved)) return null;
    const text = field(issue.body, "Your note");
    if (!text || text.length > MAX) return null;
    const login = issue.author?.login ?? null;
    return { id: issue.number, text, name: field(issue.body, "Name to show").slice(0, 40) || login || "Someone", login, date: issue.createdAt.slice(0, 10) };
}

async function main() {
    if (!process.env.GITHUB_TOKEN) return console.log("guestbook: no GITHUB_TOKEN, keeping the last copy");
    const notes = [];
    let after = null;
    do {
        const res = await fetch("https://api.github.com/graphql", {
            method: "POST",
            headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, "User-Agent": "portfolio-sync" },
            body: JSON.stringify({ query: QUERY, variables: { after } }),
            signal: AbortSignal.timeout(20_000),
        });
        const { data, errors } = await res.json();
        if (!res.ok || errors) throw new Error(`guestbook: HTTP ${res.status} ${errors?.[0]?.message ?? ""}`);
        const { nodes, pageInfo } = data.repository.issues;
        for (const issue of nodes) {
            const note = toNote(issue);
            if (note) notes.push(note);
            else console.log(`guestbook: #${issue.number} left out (edited after approval, empty, or over ${MAX} characters)`);
        }
        after = pageInfo.hasNextPage ? pageInfo.endCursor : null;
    } while (after);
    fs.writeFileSync(OUT, JSON.stringify(notes, null, 2) + "\n");
    console.log(`guestbook: ${notes.length} notes`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
