"use client";

import { useMemo } from "react";
import { safeStorage, setStorage, useBrowserValue } from "@/lib/browser";
import { dayOf, topicKey, type Done } from "@/lib/progress";
import type { TopicIndexSubject } from "@/lib/topics";

/** Exams a visitor is studying for, kept in their own browser. One per subject. */
export interface Exam {
    slug: string;
    /** The subject's short name, so the room can show it without the topic list. */
    name: string;
    /** The units it covers. */
    stems: string[];
    /** YYYY-MM-DD */
    date: string;
}

const KEY = "exams";

function parse(raw: string): Exam[] {
    try {
        const x = JSON.parse(raw);
        return Array.isArray(x) ? x.filter((e) => e?.slug && e.name && Array.isArray(e.stems) && /^\d{4}-\d\d-\d\d$/.test(e.date)) : [];
    } catch {
        return [];
    }
}
const read = () => safeStorage("local", KEY) ?? "";

export function useExams(): Exam[] {
    const raw = useBrowserValue(["storagechange", "storage"], read, "");
    return useMemo(() => parse(raw).sort((a, b) => a.date.localeCompare(b.date)), [raw]);
}

export const saveExam = (e: Exam) => setStorage("local", KEY, JSON.stringify([...parse(read()).filter((x) => x.slug !== e.slug), e]));
export const removeExam = (slug: string) => setStorage("local", KEY, JSON.stringify(parse(read()).filter((x) => x.slug !== slug)));

/** Whole days from one YYYY-MM-DD to another. */
export const daysTo = (date: string, from: string) => Math.round((Date.parse(date) - Date.parse(from)) / 86_400_000);

/** "tomorrow", "in 5 days" */
export const inDays = (n: number) => (n < 0 ? "over" : n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`);

export interface Plan {
    days: number;
    total: number;
    left: number;
    /** Ticked off today. */
    today: number;
    /** Topics to do today, counting the ones already ticked today. */
    quota: number;
    /** What to do next, up to today's quota. */
    next: { stem: string; page: number; name: string }[];
}

/** Splits what is left evenly over the days before the exam. The exam day itself is not a study day. */
export function planFor(exam: Exam, subject: TopicIndexSubject, done: Done, now = new Date()): Plan {
    const day = dayOf(now);
    const topics = subject.units.filter((u) => exam.stems.includes(u.stem)).flatMap((u) => u.topics.map(([page, name]) => ({ stem: u.stem, page, name, on: done[topicKey(u.stem, name)] })));
    const open = topics.filter((t) => !t.on);
    const today = topics.filter((t) => t.on === day).length;
    const days = daysTo(exam.date, day);
    const quota = Math.ceil((open.length + today) / Math.max(1, days));
    return { days, total: topics.length, left: open.length, today, quota, next: open.slice(0, Math.max(0, quota - today)) };
}
