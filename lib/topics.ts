/** The notes topic index: built by app/notes/topics.json, searched in the browser. */

export interface TopicIndexSubject {
    slug: string;
    subject: string;
    /** Full course name, when the subject is an abbreviation. */
    name?: string;
    year: number;
    pages: number;
    units: { stem: string; unit: string; topics: [page: number, name: string][] }[];
}

export interface TopicHit {
    key: string;
    href: string;
    title: string;
    detail: string;
}

// Short forms people type, and the words the notes use for them.
const SHORT: Record<string, string> = {
    kvl: "kirchhoff",
    kcl: "kirchhoff",
    kmap: "karnaugh",
    flipflop: "flip flop",
    ff: "flip flop",
    fsm: "finite state",
    cla: "carry lookahead",
    ifft: "inverse fft",
    psd: "power spectrum",
    sfg: "signal flow",
    rh: "routh",
    ilp: "dynamic scheduling",
    rob: "reorder buffer",
    vtc: "voltage transfer",
    emi: "faraday",
};

/** Lower case, no accents, British spelling, split into words. */
export function words(s: string): string[] {
    return s
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/['’]/g, "")
        .replace(/iz(e|es|ed|er|ers|ing|ation)\b/g, "is$1")
        .split(/[^a-z0-9]+/)
        .filter(Boolean);
}

const starts = (list: string[], w: string) => list.some((x) => x.startsWith(w));
const has = (list: string[], w: string) => starts(list, w) || (w in SHORT && SHORT[w].split(" ").every((x) => starts(list, x)));

/**
 * Every typed word must match. Words can match the topic or say where to look
 * ("dsp fft"), but at least one has to match the topic itself.
 */
export function searchTopics(index: TopicIndexSubject[], query: string, limit = 30): TopicHit[] {
    const q = words(query);
    if (!q.length) return [];
    const found: { score: number; hit: TopicHit }[] = [];
    for (const s of index) {
        const place = [...words(s.subject), ...words(s.name ?? ""), s.slug.replace(/-/g, ""), ...words(s.slug)];
        if (q.every((w) => has(place, w)))
            found.push({ score: 100, hit: { key: s.slug, href: `/notes/${s.slug}/`, title: s.name ?? s.subject, detail: `All notes · ${s.pages} pages` } });
        for (const u of s.units) {
            const near = [...place, ...words(u.unit)];
            for (const [page, name] of u.topics) {
                const own = words(name);
                const inTopic = q.filter((w) => has(own, w)).length;
                if (!inTopic || !q.every((w) => has(own, w) || has(near, w))) continue;
                const exact = q.every((w) => own.includes(w)) ? 5 : 0;
                const first = own[0].startsWith(q[0]) ? 3 : 0;
                found.push({
                    score: inTopic * 10 + exact + first,
                    hit: { key: `${u.stem}-${page}`, href: `/notes/${s.slug}/?u=${u.stem}#p${page}`, title: name, detail: `${s.subject} · ${u.unit}, page ${page}` },
                });
            }
        }
    }
    return found
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((f) => f.hit);
}
