"use client";

import { useState } from "react";
import data from "@/content/commute.json";

type Way = "metro" | "cab";
interface Trip {
    from: string;
    to: string;
    km: number;
    best: string;
    minutes: { metro: number; cab: number; bus: number };
    rides: { metro: string[]; bus: string[] };
}

const TRIPS = data.trips as Trip[];
const PLACES = data.places as unknown as Record<string, [number, number]>;
const LINES = data.lines as unknown as { name: string; colour: string; path: [number, number][] }[];
const ROUNDS = 6;
const WAYS: { id: Way; label: string }[] = [
    { id: "metro", label: "Metro" },
    { id: "cab", label: "Cab or auto" },
];

const every = [...Object.values(PLACES), ...LINES.flatMap((l) => l.path)];
const edge = (f: (...n: number[]) => number, i: 0 | 1) => f(...every.map((p) => p[i]));
const BOX = [edge(Math.min, 0) - 12, edge(Math.min, 1) - 14, edge(Math.max, 0) - edge(Math.min, 0) + 24, edge(Math.max, 1) - edge(Math.min, 1) + 28];

function shuffle<T>(list: T[]): T[] {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

/** Six trips with two, three or four cab answers, so there is no pattern to lean on. */
function deal(): Trip[] {
    const cabs = 2 + Math.floor(Math.random() * 3);
    const pick = (best: Way, n: number) => shuffle(TRIPS.filter((t) => t.best === best)).slice(0, n);
    return shuffle([...pick("cab", cabs), ...pick("metro", ROUNDS - cabs)]);
}

function Pin({ name, at, other }: { name: string; at: [number, number]; other: [number, number] }) {
    const right = at[0] > BOX[0] + BOX[2] * 0.66;
    const below = at[1] > other[1];
    return (
        <g>
            <circle cx={at[0]} cy={at[1]} r="5" className="commute-pin" />
            <text x={at[0] + (right ? -8 : 8)} y={at[1] + (below ? 14 : -7)} textAnchor={right ? "end" : "start"}>
                {name}
            </text>
        </g>
    );
}

export default function CommuteGame() {
    const [trips, setTrips] = useState<Trip[]>([]);
    const [picks, setPicks] = useState<Way[]>([]);
    const [round, setRound] = useState(0);
    const trip = trips[round];
    const pick = picks[round];
    const right = picks.filter((p, i) => p === trips[i].best).length;

    const start = () => {
        setTrips(deal());
        setPicks([]);
        setRound(0);
    };

    if (!trips.length || round >= ROUNDS)
        return (
            <div className="commute">
                {round >= ROUNDS && (
                    <p role="status">
                        <strong>
                            {right} of {ROUNDS} right.
                        </strong>{" "}
                        {right === ROUNDS ? "You clearly live here." : right >= 4 ? "Good sense of the city." : "Bengaluru traffic is hard to guess."}
                    </p>
                )}
                <button type="button" className="tool-button" onClick={start}>
                    {round ? "Play again" : "Start"}
                </button>
            </div>
        );

    const slowest = Math.max(...Object.values(trip.minutes));
    const [a, b] = [PLACES[trip.from], PLACES[trip.to]];
    return (
        <div className="commute">
            <svg viewBox={BOX.join(" ")} role="img" aria-label={`Map of the metro lines with ${trip.from} and ${trip.to} marked`}>
                {LINES.map((l) => (
                    <polyline key={l.name} points={l.path.map((p) => p.join(",")).join(" ")} stroke={l.colour} />
                ))}
                <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className="commute-hop" />
                <Pin name={trip.from} at={a} other={b} />
                <Pin name={trip.to} at={b} other={a} />
            </svg>
            <div>
                <p className="meta">
                    Trip {round + 1} of {ROUNDS}
                </p>
                <h3>
                    {trip.from} to {trip.to}
                </h3>
                <p>{trip.km} km by road, leaving around 9 on a weekday morning. What gets you there first?</p>
                <div className="commute-ways">
                    {WAYS.map((w) => (
                        <button key={w.id} type="button" className="tool-button" disabled={!!pick} aria-pressed={pick === w.id} onClick={() => setPicks([...picks, w.id])}>
                            {w.label}
                        </button>
                    ))}
                </div>
                {pick && (
                    <div role="status">
                        <p>
                            <strong>{pick === trip.best ? "Right." : "No."}</strong> The {trip.best} wins by {Math.abs(trip.minutes.metro - trip.minutes.cab)} minutes.
                        </p>
                        <dl className="commute-bars">
                            {(["metro", "cab", "bus"] as const).map((w) => (
                                <div key={w}>
                                    <dt>{w === "bus" ? "Bus only" : WAYS.find((x) => x.id === w)!.label}</dt>
                                    <dd>
                                        <span className={w === trip.best ? "bar best" : "bar"} style={{ width: `${(trip.minutes[w] / slowest) * 70}%` }} />
                                        {trip.minutes[w]} min
                                    </dd>
                                </div>
                            ))}
                        </dl>
                        <p className="meta">By metro: {trip.rides.metro.join(", then ")}.</p>
                        <button type="button" className="tool-button" onClick={() => setRound(round + 1)}>
                            {round + 1 < ROUNDS ? "Next trip" : "See the score"}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
