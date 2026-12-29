// Writes content/festivals.json: which decoration the room's window wears, and when.
// Dates come from Google's public calendar of Indian holidays, so moving ones like Diwali and Eid stay right.
// The deploy workflow runs it before each build. If it fails, the last copy is kept.
// Usage: npm run festivals:sync
import fs from "node:fs";

const OUT = "content/festivals.json";
const URL = "https://calendar.google.com/calendar/ical/en.indian%23holiday%40group.v.calendar.google.com/public/basic.ics";

// Calendar name, the look (see components/room/decor.tsx), and how many days before and after it stays up.
const LOOKS = [
    [/^New Year's Day$/, "New Year", "bunting", 0, 1],
    [/^Makar Sankranti$/, "Sankranti", "kites", 0, 1],
    [/^Republic Day$/, "Republic Day", "flag", 0, 0],
    [/^Holi$/, "Holi", "colours", 0, 0],
    [/^Ugadi$/, "Ugadi", "toran", 0, 1],
    [/^Ramzan Id/, "Eid", "lanterns", 1, 1],
    [/^Independence Day$/, "Independence Day", "flag", 0, 0],
    [/^Ganesh Chaturthi$/, "Ganesha Chaturthi", "toran", 0, 1],
    [/^Dussehra$/, "Dasara", "toran", 1, 0],
    [/^Diwali/, "Deepavali", "diyas", 2, 1],
    [/^Christmas$/, "Christmas", "lights", 5, 6],
];

const day = (iso, add) => new Date(Date.parse(iso) + add * 86_400_000).toISOString().slice(0, 10);

const res = await fetch(URL, { signal: AbortSignal.timeout(20_000) });
if (!res.ok) throw new Error(`festivals: HTTP ${res.status}`);
const since = day(new Date().toISOString().slice(0, 10), -10);
const found = [];
for (const event of (await res.text()).replace(/\r/g, "").split("BEGIN:VEVENT").slice(1)) {
    const name = /^SUMMARY:(.*)$/m.exec(event)?.[1].replace(/\\(.)/g, "$1").trim() ?? "";
    const on = /^DTSTART;VALUE=DATE:(\d{4})(\d\d)(\d\d)$/m.exec(event)?.slice(1).join("-");
    const look = LOOKS.find(([re]) => re.test(name));
    if (look && on && on >= since) found.push({ name: look[1], look: look[2], on, from: day(on, -look[3]), to: day(on, look[4]) });
}
if (found.length < 5) throw new Error(`festivals: only ${found.length} found, the calendar may have changed`);
// Karnataka's own day is not in the national calendar. It is always 1 November.
for (const y of new Set(found.map((f) => f.on.slice(0, 4)))) {
    const on = `${y}-11-01`;
    if (on >= since) found.push({ name: "Kannada Rajyotsava", look: "karnataka", on, from: on, to: on });
}
found.sort((a, b) => a.on.localeCompare(b.on));
fs.writeFileSync(OUT, JSON.stringify(found, null, 1) + "\n");
console.log(`festivals: ${found.length} dates, ${found[0].on} to ${found.at(-1).on}`);
