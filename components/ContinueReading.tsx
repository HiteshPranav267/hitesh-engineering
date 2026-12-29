"use client";

import Link from "next/link";
import { forgetPlace, usePlaces } from "@/lib/resume";

interface Subject {
    slug: string;
    subject: string;
    units: { stem: string; unit: string; pages: number }[];
}

/** The last few places a visitor stopped reading. Shows nothing on a first visit. */
export default function ContinueReading({ subjects }: { subjects: Subject[] }) {
    const places = usePlaces();
    const recent = subjects
        .flatMap((s) => {
            const at = places[s.slug];
            const unit = s.units.find((u) => u.stem === at?.stem);
            return at && unit ? [{ s, unit, ...at }] : [];
        })
        .sort((a, b) => b.at - a.at)
        .slice(0, 3);
    if (!recent.length) return null;
    return (
        <section className="continue" aria-labelledby="h-continue">
            <h2 id="h-continue">Continue reading</h2>
            <ul>
                {recent.map(({ s, unit, page }) => (
                    <li key={s.slug}>
                        <Link href={`/notes/${s.slug}/?u=${unit.stem}#p${page}`} prefetch={false}>
                            {s.subject}
                        </Link>{" "}
                        <span className="meta">
                            {unit.unit}, page {page} of {unit.pages}
                        </span>{" "}
                        <button type="button" className="text-button" onClick={() => forgetPlace(s.slug)} aria-label={`Remove ${s.subject} from this list`}>
                            ×
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}
