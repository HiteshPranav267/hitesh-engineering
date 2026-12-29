"use client";

import dates from "@/content/festivals.json";
import { useBrowserValue } from "@/lib/browser";
import { istDate } from "@/lib/ist";

export const LOOKS = ["bunting", "kites", "flag", "colours", "toran", "lanterns", "diyas", "lights", "karnataka"] as const;
export type Look = (typeof LOOKS)[number];

/** What the window is wearing today. ?look=diyas on the room's address shows one early. */
export function useFestival(): { look: Look; name: string | null; today: boolean } | null {
    const key = useBrowserValue(["clocktick", "focus"], () => `${istDate()}|${new URLSearchParams(location.search).get("look") ?? ""}`, "");
    const [day, asked] = key.split("|");
    const look = LOOKS.find((l) => l === asked);
    if (look) return { look, name: null, today: false };
    // If two overlap, the one whose own day it is wins, then the later one.
    const on = day ? dates.filter((f) => f.from <= day && day <= f.to) : [];
    const f = on.find((x) => x.on === day) ?? on.at(-1);
    return f ? { look: f.look as Look, name: f.name, today: f.on === day } : null;
}
