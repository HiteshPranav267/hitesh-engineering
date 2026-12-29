"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useBrowserValue } from "@/lib/browser";
import { findEgg } from "@/lib/eggs";
import { inDays, planFor, removeExam, saveExam, useExams, type Exam } from "@/lib/exams";
import { dayOf, setDone, topicKey, useDone } from "@/lib/progress";
import type { TopicIndexSubject } from "@/lib/topics";

const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const SHOWN = 8; // topics listed for today before "and N more"

function ExamCard({ exam, subject, edit }: { exam: Exam; subject: TopicIndexSubject; edit: () => void }) {
    const done = useDone();
    const p = planFor(exam, subject, done);
    const finished = p.left === 0;
    const metToday = p.days > 0 && p.total > 0 && p.today > 0 && p.today >= p.quota;
    useEffect(() => {
        if (metToday) findEgg("plan");
    }, [metToday]);
    return (
        <li className="exam">
            <div className="exam-head">
                <h3>
                    <Link href={`/notes/${subject.slug}/`}>{exam.name}</Link>
                </h3>
                <span>{p.days < 0 ? "Exam over" : `Exam ${inDays(p.days)}`}</span>
                <span className="meta">{DAY.format(new Date(`${exam.date}T00:00`))}</span>
                <button type="button" className="text-button" onClick={edit}>
                    Change
                </button>
                <button type="button" className="text-button" onClick={() => removeExam(exam.slug)}>
                    Remove
                </button>
            </div>
            <progress max={p.total} value={p.total - p.left} aria-label={`${p.total - p.left} of ${p.total} topics done`} />
            <p>
                {p.days < 0
                    ? `You got through ${p.total - p.left} of ${p.total} topics. Hope it went well.`
                    : finished
                      ? "Every topic done. Go sleep."
                      : p.days === 0
                        ? `It's today. ${p.left} not ticked, so look at the ones you know best. Good luck.`
                        : metToday
                          ? `That's today's ${p.quota} done. ${p.left} left for the other days.`
                          : `${p.left} topics left, so ${p.quota} a day.${p.today ? ` ${p.today} done today.` : ""}`}
            </p>
            {p.days > 0 && p.next.length > 0 && (
                <ul className="topic-ticks">
                    {p.next.slice(0, SHOWN).map((t) => (
                        <li key={topicKey(t.stem, t.name)}>
                            <input type="checkbox" checked={false} onChange={() => setDone([topicKey(t.stem, t.name)], true)} aria-label={`Done: ${t.name}`} />
                            <span>
                                <Link href={`/notes/${subject.slug}/?u=${t.stem}#p${t.page}`} prefetch={false}>
                                    {t.name}
                                </Link>{" "}
                                <span className="meta">p. {t.page}</span>
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            {p.days > 0 && p.next.length > SHOWN && <p className="meta">and {p.next.length - SHOWN} more today</p>}
        </li>
    );
}

function ExamForm({ subjects, start, close }: { subjects: TopicIndexSubject[]; start: Exam | null; close: () => void }) {
    const [slug, setSlug] = useState(start?.slug ?? "");
    const [stems, setStems] = useState<string[]>(start?.stems ?? []);
    const [date, setDate] = useState(start?.date ?? "");
    const s = subjects.find((x) => x.slug === slug);
    const units = s?.units.filter((u) => u.topics.length) ?? [];
    const pick = (next: string) => {
        setSlug(next);
        setStems(subjects.find((x) => x.slug === next)?.units.filter((u) => u.topics.length).map((u) => u.stem) ?? []);
    };
    return (
        <form
            className="exam-form"
            onSubmit={(e) => {
                e.preventDefault();
                if (!s || !stems.length || !date) return;
                saveExam({ slug, name: s.subject, stems, date });
                close();
            }}
        >
            <label>
                Subject
                <select value={slug} onChange={(e) => pick(e.target.value)} required disabled={!!start}>
                    <option value="" disabled>
                        Pick one
                    </option>
                    {subjects.map((x) => (
                        <option key={x.slug} value={x.slug}>
                            {x.name ?? x.subject}
                        </option>
                    ))}
                </select>
            </label>
            <label>
                Exam date
                <input type="date" value={date} min={dayOf(new Date())} onChange={(e) => setDate(e.target.value)} required />
            </label>
            {units.length > 1 && (
                <fieldset>
                    <legend>What&apos;s in it</legend>
                    {units.map((u) => (
                        <label key={u.stem}>
                            <input type="checkbox" checked={stems.includes(u.stem)} onChange={(e) => setStems(e.target.checked ? [...stems, u.stem] : stems.filter((x) => x !== u.stem))} /> {u.unit}{" "}
                            <span className="meta">{u.topics.length} topics</span>
                        </label>
                    ))}
                </fieldset>
            )}
            <div>
                <button type="submit" className="tool-button" disabled={!s || !stems.length || !date}>
                    {start ? "Save" : "Plan it"}
                </button>{" "}
                <button type="button" className="text-button" onClick={close}>
                    Cancel
                </button>
            </div>
        </form>
    );
}

/** Exam dates, and how many topics a day each one needs. */
export default function ExamPlanner({ subjects }: { subjects: TopicIndexSubject[] }) {
    const exams = useExams();
    const [form, setForm] = useState<{ start: Exam | null } | null>(null);
    useBrowserValue(["focus"], () => dayOf(new Date()), ""); // a tab left open overnight moves on to the new day
    return (
        <section className="section" id="exams" aria-labelledby="h-exams">
            <h2 id="h-exams">Exams</h2>
            {exams.length > 0 && (
                <ul className="exams">
                    {exams.map((e) => {
                        const s = subjects.find((x) => x.slug === e.slug);
                        return s && <ExamCard key={e.slug} exam={e} subject={s} edit={() => setForm({ start: e })} />;
                    })}
                </ul>
            )}
            {form ? (
                <ExamForm key={form.start?.slug ?? "new"} subjects={subjects} start={form.start} close={() => setForm(null)} />
            ) : (
                <p className="exam-add">
                    <button type="button" className="tool-button" onClick={() => setForm({ start: null })}>
                        Add an exam
                    </button>{" "}
                    {!exams.length && <span className="meta">Pick a subject and a date to see how many topics a day that takes.</span>}
                </p>
            )}
        </section>
    );
}
