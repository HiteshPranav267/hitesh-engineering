"use client";

import { safeStorage, setStorage } from "@/lib/browser";

/** Every badge on the site. The hint shows on /badges/ until it's found. icon: strokes in a 24 by 24 box. */
export const EGGS = [
    // the room and the shell
    { id: "found-it", group: "room", name: "Found the hidden page", hint: "One page isn't linked from anywhere.", icon: "M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12M14.5 14.5 20 20" },
    { id: "burnout", group: "room", name: "Burnt out the lamp", hint: "The lamp has a limited number of clicks in it.", icon: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11v1h6v-1a6 6 0 0 0-3-11M11 8l2 2-2 2" },
    { id: "late", group: "room", name: "Up between 1 and 4 AM", hint: "Visit when you should be asleep (IST).", icon: "M19 14A8 8 0 1 1 10 5a6 6 0 0 0 9 9" },
    { id: "weekend", group: "room", name: "Weekend mode", hint: "Come back on a Saturday or Sunday.", icon: "M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2 2 0 0 1 0 5h-2M9 3v3M12 3v3" },
    { id: "dont-open", group: "room", name: "Opened it anyway", hint: "Some notes say not to.", icon: "M3 7h18v11H3zM3 7l9 7 9-7" },
    { id: "throw", group: "room", name: "Threw something", hint: "Things on the desk can be picked up.", icon: "M4 19Q9 5 19 9M19 9l-5-1M19 9l-2 5M5 12h.1" },
    { id: "shake", group: "room", name: "Shook the phone", hint: "The phone on the desk doesn't like being shaken.", icon: "M8 4h8v16H8zM4 8v8M20 8v8M11 17h2" },
    { id: "saver", group: "room", name: "Watched the screensaver", hint: "Do nothing for a minute.", icon: "M3 5h18v11H3zM9 20h6M8 12l8-3-6 4z" },
    { id: "pokemon", group: "room", name: "Caught a Pokémon", hint: "Something round is on the shelf.", icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h6M15 12h6M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6" },
    { id: "shiny", group: "room", name: "Caught a shiny", hint: "1 in 100.", icon: "M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" },
    { id: "rain", group: "room", name: "Caught the rain", hint: "Visit while it's raining in Bengaluru.", icon: "M7 13a4 4 0 0 1 0-8 5 5 0 0 1 9.5 1.5A3.3 3.3 0 0 1 17 13zM8 16l-1 4M12.5 16l-1 4M17 16l-1 4" },
    { id: "festival", group: "room", name: "Here for the festival", hint: "The window dresses up a few times a year.", icon: "M3 13h18q-2 6-9 6t-9-6M12 13q-3-4 0-9 3 5 0 9" },
    { id: "shell", group: "room", name: "Opened the mini shell", hint: "There's a key above Tab.", icon: "M3 5h18v14H3zM7 9l3 3-3 3M12 15h4" },
    { id: "vivado", group: "room", name: "Tried to run Vivado", hint: "EDA licences are hard to come by.", icon: "M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" },
    { id: "hire", group: "room", name: "Used sudo for good", hint: "sudo can do one thing here.", icon: "M3 8h18v11H3zM9 8V5h6v3M3 13h18" },
    { id: "konami", group: "room", name: "CRT mode", hint: "↑ ↑ ↓ ↓ ← → ← → B A", icon: "M3 7h18v12H3zM8 3l4 4 4-4M6 13h3l1.5-3 2 6 1.5-3h4" },
    // the games
    { id: "lap", group: "play", name: "Finished a lap", hint: "There's a race track on the laptop.", icon: "M6 21V4h12v8H6M6 8h12M10 4v8M14 4v8" },
    { id: "lap-fast", group: "play", name: "Beat the lap time", hint: "Brake before the corners.", icon: "M12 6a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15M12 13l3-3M10 3h4" },
    { id: "commute", group: "play", name: "Knows Bengaluru traffic", hint: "Get all six trips right.", icon: "M6 4h12v13H6zM6 11h12M9 14h.1M15 14h.1M8 17l-2 4M16 17l2 4" },
    { id: "logic", group: "play", name: "Solved a logic puzzle", hint: "The bank locker is an easy start.", icon: "M8 5h4a7 7 0 0 1 0 14H8zM3 9h5M3 15h5M19 12h2" },
    { id: "logic-all", group: "play", name: "Solved every logic puzzle", hint: "Even the nasty one.", icon: "M8 5h4a7 7 0 0 1 0 14H8zM3 9h5M3 15h5M9.5 12l2 2 3.5-4" },
    // the notes
    { id: "tick", group: "study", name: "First topic done", hint: "Tick a topic off in the notes.", icon: "M4 4h16v16H4zM8 12l3 3 5-6" },
    { id: "subject", group: "study", name: "Finished a subject", hint: "Tick off every topic in one subject.", icon: "M12 6q-4-2-9-1v13q5-1 9 1 4-2 9-1V5q-5-1-9 1v13" },
    { id: "plan", group: "study", name: "Did the day's topics", hint: "Plan an exam in the log, then keep up with it.", icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4" },
    { id: "offline", group: "study", name: "Took the notes offline", hint: "Notes can be saved for when there's no signal.", icon: "M12 4v10M8 10l4 4 4-4M4 16v4h16v-4" },
    { id: "grind", group: "study", name: "Two hours of notes", hint: "Study here for a while.", icon: "M7 3h10M7 21h10M8 3q0 5 4 9-4 4-4 9M16 3q0 5-4 9 4 4 4 9" },
] as const;

export const EGG_GROUPS = { room: "The room", play: "The games", study: "The notes" } as const;

export type EggId = (typeof EGGS)[number]["id"];

export function foundEggs(): EggId[] {
    try {
        return JSON.parse(safeStorage("local", "eggs") || "[]");
    } catch {
        return [];
    }
}

/** Found but not announced yet: the toast may mount after the first find. */
const waiting: EggId[] = [];
export const takeWaiting = () => waiting.splice(0);

export function findEgg(id: EggId) {
    const have = foundEggs();
    if (have.includes(id)) return;
    setStorage("local", "eggs", JSON.stringify([...have, id]));
    waiting.push(id);
    window.dispatchEvent(new Event("eggfound"));
}
