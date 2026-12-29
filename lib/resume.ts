"use client";

import { useMemo } from "react";
import { safeStorage, setStorage, useBrowserValue } from "@/lib/browser";

/** Where a visitor last was in each subject, kept in their own browser: slug -> PDF, page and time. */
export type Places = Record<string, { stem: string; page: number; at: number }>;

const KEY = "notes-last";
const read = () => safeStorage("local", KEY) ?? "";

function parse(raw: string): Places {
    try {
        const x = JSON.parse(raw);
        return x && typeof x === "object" && !Array.isArray(x) ? x : {};
    } catch {
        return {};
    }
}

export function usePlaces(): Places {
    const raw = useBrowserValue(["storagechange", "storage"], read, "");
    return useMemo(() => parse(raw), [raw]);
}

export const placeIn = (slug: string) => parse(read())[slug] ?? null;

export function savePlace(slug: string, stem: string, page: number) {
    setStorage("local", KEY, JSON.stringify({ ...parse(read()), [slug]: { stem, page, at: Date.now() } }));
}

export function forgetPlace(slug: string) {
    const all = parse(read());
    delete all[slug];
    setStorage("local", KEY, JSON.stringify(all));
}
