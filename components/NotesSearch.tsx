"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { asset } from "@/lib/site";
import { searchTopics, type TopicIndexSubject } from "@/lib/topics";

let request: Promise<TopicIndexSubject[]> | null = null;

function loadIndex() {
    request ??= fetch(asset("notes/topics.json")).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
    });
    request.catch(() => (request = null)); // so the next keystroke tries again
    return request;
}

/** Search over subject and topic names. A topic opens the notes at its page. */
export default function NotesSearch() {
    const [q, setQ] = useState("");
    const [index, setIndex] = useState<TopicIndexSubject[] | null>(null);
    const [failed, setFailed] = useState(false);
    const typed = q.trim() !== "";

    useEffect(() => {
        if (!typed || index) return;
        let stale = false;
        loadIndex().then(
            (x) => !stale && setIndex(x),
            () => !stale && setFailed(true),
        );
        return () => {
            stale = true;
        };
    }, [typed, index, q]);

    const hits = useMemo(() => (index ? searchTopics(index, q) : []), [index, q]);

    return (
        <div className="search" role="search">
            <label className="meta" htmlFor="notes-q">
                Search topics
            </label>
            <input id="notes-q" type="search" placeholder="Fourier series" value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => void loadIndex().catch(() => {})} autoComplete="off" />
            <div role="status" className="meta">
                {typed && index && (hits.length ? <span className="sr-only">{hits.length} results</span> : <p>Nothing found for “{q.trim()}”.</p>)}
                {typed && !index && failed && <p>Search could not be loaded.</p>}
            </div>
            {hits.length > 0 && (
                <ol className="search-hits">
                    {hits.map((h) => (
                        <li key={h.key}>
                            <Link href={h.href} prefetch={false}>
                                {h.title}
                            </Link>
                            <span className="meta">{h.detail}</span>
                        </li>
                    ))}
                </ol>
            )}
        </div>
    );
}
