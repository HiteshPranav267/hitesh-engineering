"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { findEgg } from "@/lib/eggs";
import { clearDone, dayOf, setDone, topicKey, useDone, type Done } from "@/lib/progress";
import type { TopicIndexSubject } from "@/lib/topics";

const YEARS: Record<number, string> = { 1: "First year", 2: "Second year", 3: "Third year", 4: "Fourth year" };
const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

type Unit = TopicIndexSubject["units"][number];
const doneIn = (u: Unit, done: Done) => u.topics.filter(([, name]) => topicKey(u.stem, name) in done).length;

function UnitTopics({ slug, unit, done }: { slug: string; unit: Unit; done: Done }) {
    const n = doneIn(unit, done);
    const all = n === unit.topics.length;
    return (
        <section className="log-unit">
            <div className="log-unit-head">
                <h3>{unit.unit}</h3>
                <span className="meta">
                    {n} of {unit.topics.length}
                </span>
                <button type="button" className="text-button" onClick={() => setDone(unit.topics.map(([, name]) => topicKey(unit.stem, name)), !all)}>
                    {all ? "Untick all" : "Tick all"}
                    <span className="sr-only"> in {unit.unit}</span>
                </button>
            </div>
            <ul className="topic-ticks">
                {unit.topics.map(([page, name]) => {
                    const key = topicKey(unit.stem, name);
                    return (
                        <li key={key}>
                            <input type="checkbox" checked={key in done} onChange={(e) => setDone([key], e.target.checked)} aria-label={`Done: ${name}`} />
                            <span>
                                <Link href={`/notes/${slug}/?u=${unit.stem}#p${page}`} prefetch={false}>
                                    {name}
                                </Link>{" "}
                                <span className="meta">p. {page}</span>
                            </span>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

function Subject({ s, done }: { s: TopicIndexSubject; done: Done }) {
    const [open, setOpen] = useState(false);
    const total = s.units.reduce((n, u) => n + u.topics.length, 0);
    const n = s.units.reduce((sum, u) => sum + doneIn(u, done), 0);
    const finished = total > 0 && n === total;
    useEffect(() => {
        if (finished) findEgg("subject");
    }, [finished]);
    return (
        <li>
            <details onToggle={(e) => setOpen(e.currentTarget.open)}>
                <summary>
                    <span className="log-name">{s.name ?? s.subject}</span>
                    <progress max={total} value={n} aria-hidden="true" />
                    <span className="meta">
                        {n} of {total}
                    </span>
                </summary>
                {open && s.units.map((u) => <UnitTopics key={u.stem} slug={s.slug} unit={u} done={done} />)}
            </details>
        </li>
    );
}

/** Every subject with how much of it the visitor has ticked off. */
export default function ProgressLog({ subjects }: { subjects: TopicIndexSubject[] }) {
    const done = useDone();
    const ticked = subjects
        .flatMap((s) => s.units.flatMap((u) => u.topics.map(([page, name]) => ({ s, page, name, stem: u.stem, day: done[topicKey(u.stem, name)] }))))
        .filter((t) => t.day)
        .sort((a, b) => b.day.localeCompare(a.day));
    const started = new Set(ticked.map((t) => t.s.slug)).size;
    const years = [...new Set(subjects.map((s) => s.year))].sort();

    return (
        <>
            {ticked.length > 0 && (
                <section className="section" aria-labelledby="h-recent">
                    <h2 id="h-recent">So far</h2>
                    <p className="log-count">
                        {ticked.length} {ticked.length === 1 ? "topic" : "topics"} done in {started} {started === 1 ? "subject" : "subjects"}, {ticked.filter((t) => t.day === dayOf(new Date())).length} of them today.
                    </p>
                    <ul className="log-recent">
                        {ticked.slice(0, 5).map((t) => (
                            <li key={topicKey(t.stem, t.name)}>
                                <Link href={`/notes/${t.s.slug}/?u=${t.stem}#p${t.page}`} prefetch={false}>
                                    {t.name}
                                </Link>{" "}
                                <span className="meta">
                                    {t.s.subject} · {DAY.format(new Date(`${t.day}T00:00`))}
                                </span>
                            </li>
                        ))}
                    </ul>
                    <button type="button" className="text-button" onClick={() => window.confirm("Clear every tick? This can't be undone.") && clearDone()}>
                        Clear my log
                    </button>
                </section>
            )}
            {years.map((y) => (
                <section key={y} className="section" aria-labelledby={`log-y${y}`}>
                    <h2 id={`log-y${y}`}>{YEARS[y]}</h2>
                    <ul className="log-subjects">
                        {subjects
                            .filter((s) => s.year === y)
                            .map((s) => (
                                <Subject key={s.slug} s={s} done={done} />
                            ))}
                    </ul>
                </section>
            ))}
        </>
    );
}
