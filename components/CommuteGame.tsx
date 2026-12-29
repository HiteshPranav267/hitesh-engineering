"use client";

import { useState } from "react";
import data from "@/content/commute.json";
import { findEgg } from "@/lib/eggs";

type Way = "metro" | "cab";
type Mode = "time" | "money";
interface Question {
    from: string;
    to: string;
    km: number;
    best: string;
}
interface Trip extends Question {
    minutes: { metro: number; cab: number; bus: number };
    rides: { metro: string[]; bus: string[] };
}
/** Three people between two metro stations, in rupees for all of them. */
interface Price extends Question {
    cost: { metro: number; cab: number };
    /** Stations from start to end, which is what the ticket goes by. */
    stops: number;
    rides: string[];
}

const TRIPS = data.trips as Trip[];
const PRICES = data.prices as Price[];
const PLACES = data.places as unknown as Record<string, [number, number]>;
const STATIONS = data.stations as unknown as Record<string, [number, number]>;
const LINES = data.lines as unknown as { name: string; colour: string; path: [number, number][] }[];
const ROUNDS = 6;
const WAYS: Record<Mode, { id: Way; label: string }[]> = {
    time: [
        { id: "metro", label: "Metro" },
        { id: "cab", label: "Cab or auto" },
    ],
    money: [
        { id: "metro", label: "Three metro tickets" },
        { id: "cab", label: "One auto" },
    ],
};

const every = [...Object.values(PLACES), ...Object.values(STATIONS), ...LINES.flatMap((l) => l.path)];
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
function deal<T extends Question>(from: T[]): T[] {
    const cabs = 2 + Math.floor(Math.random() * 3);
    const pick = (best: Way, n: number) => shuffle(from.filter((t) => t.best === best)).slice(0, n);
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

function Bars({ rows, best }: { rows: { id: string; label: string; value: number; text: string }[]; best: string }) {
    const most = Math.max(...rows.map((r) => r.value));
    return (
        <dl className="commute-bars">
            {rows.map((r) => (
                <div key={r.id}>
                    <dt>{r.label}</dt>
                    <dd>
                        <span className={r.id === best ? "bar best" : "bar"} style={{ width: `${(r.value / most) * 70}%` }} />
                        {r.text}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

export default function CommuteGame() {
    const [mode, setMode] = useState<Mode>("time");
    const [trips, setTrips] = useState<(Trip | Price)[]>([]);
    const [picks, setPicks] = useState<Way[]>([]);
    const [round, setRound] = useState(0);
    const trip = trips[round];
    const pick = picks[round];
    const right = picks.filter((p, i) => p === trips[i].best).length;

    const start = (m: Mode) => {
        setMode(m);
        setTrips(m === "time" ? deal(TRIPS) : deal(PRICES));
        setPicks([]);
        setRound(0);
    };

    const choose = (w: Way) => {
        const next = [...picks, w];
        setPicks(next);
        if (next.length === ROUNDS && next.every((x, i) => x === trips[i].best)) findEgg("commute");
    };

    if (!trips.length || round >= ROUNDS)
        return (
            <div className="commute">
                {round >= ROUNDS && (
                    <p role="status">
                        <strong>
                            {right} of {ROUNDS} right.
                        </strong>{" "}
                        {right === ROUNDS ? "You clearly live here." : right >= 4 ? "Good sense of the city." : mode === "time" ? "Bengaluru traffic is hard to guess." : "The meter is hard to guess."}
                    </p>
                )}
                <div className="commute-ways">
                    <button type="button" className="tool-button" onClick={() => start("time")}>
                        Which is faster?
                    </button>
                    <button type="button" className="tool-button" onClick={() => start("money")}>
                        Which is cheaper?
                    </button>
                </div>
            </div>
        );

    const spots = mode === "time" ? PLACES : STATIONS;
    const [a, b] = [spots[trip.from], spots[trip.to]];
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
                <p>{mode === "time" ? `${trip.km} km by road, leaving around 9 on a weekday morning. What gets you there first?` : `${trip.km} km by road, and there are three of you. What costs less in all?`}</p>
                <div className="commute-ways">
                    {WAYS[mode].map((w) => (
                        <button key={w.id} type="button" className="tool-button" disabled={!!pick} aria-pressed={pick === w.id} onClick={() => choose(w.id)}>
                            {w.label}
                        </button>
                    ))}
                </div>
                {pick && (
                    <div role="status">
                        {"minutes" in trip ? (
                            <>
                                <p>
                                    <strong>{pick === trip.best ? "Right." : "No."}</strong> The {trip.best} wins by {Math.abs(trip.minutes.metro - trip.minutes.cab)} minutes.
                                </p>
                                <Bars
                                    best={trip.best}
                                    rows={[
                                        { id: "metro", label: "Metro", value: trip.minutes.metro, text: `${trip.minutes.metro} min` },
                                        { id: "cab", label: "Cab or auto", value: trip.minutes.cab, text: `${trip.minutes.cab} min` },
                                        { id: "bus", label: "Bus only", value: trip.minutes.bus, text: `${trip.minutes.bus} min` },
                                    ]}
                                />
                                <p className="meta">By metro: {trip.rides.metro.join(", then ")}.</p>
                            </>
                        ) : (
                            <>
                                <p>
                                    <strong>{pick === trip.best ? "Right." : "No."}</strong> {trip.best === "metro" ? "The metro" : "The auto"} saves the three of you ₹{Math.abs(trip.cost.metro - trip.cost.cab)}.
                                </p>
                                <Bars
                                    best={trip.best}
                                    rows={[
                                        { id: "metro", label: "Metro", value: trip.cost.metro, text: `₹${trip.cost.metro}` },
                                        { id: "cab", label: "Auto", value: trip.cost.cab, text: `₹${trip.cost.cab}` },
                                    ]}
                                />
                                <p className="meta">
                                    By metro: ₹{trip.cost.metro / 3} each for {trip.stops} stations, {trip.rides.join(", then ")}.{trip.best === "cab" ? " The auto price is for one that runs on the meter, if you can find it." : ""}
                                </p>
                            </>
                        )}
                        <button type="button" className="tool-button" onClick={() => setRound(round + 1)}>
                            {round + 1 < ROUNDS ? "Next trip" : "See the score"}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
