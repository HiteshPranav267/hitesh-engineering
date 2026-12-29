"use client";

import { useMemo } from "react";
import { safeStorage, setStorage, useBrowserValue } from "@/lib/browser";
import { findEgg } from "@/lib/eggs";

/** Topics a visitor has ticked off, kept in their own browser: topicKey -> the day it was ticked (YYYY-MM-DD). */
export type Done = Record<string, string>;

const KEY = "notes-done";
const EVENTS = ["storagechange", "storage"]; // this tab, other tabs

export const topicKey = (stem: string, name: string) => `${stem}/${name}`;

/** A date as YYYY-MM-DD in the visitor's own time zone. */
export const dayOf = (d: Date) => d.toLocaleDateString("en-CA");

const read = () => safeStorage("local", KEY) ?? "";

function parse(raw: string): Done {
    try {
        const x = JSON.parse(raw);
        return x && typeof x === "object" && !Array.isArray(x) ? x : {};
    } catch {
        return {};
    }
}

export function useDone(): Done {
    const raw = useBrowserValue(EVENTS, read, "");
    return useMemo(() => parse(raw), [raw]);
}

export function setDone(keys: string[], on: boolean) {
    const done = parse(read());
    for (const k of keys) {
        if (on) done[k] ??= dayOf(new Date());
        else delete done[k];
    }
    setStorage("local", KEY, JSON.stringify(done));
    if (on) findEgg("tick");
}

export const clearDone = () => setStorage("local", KEY, "{}");
