"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { safeStorage, setStorage, useBrowserValue } from "@/lib/browser";
import { findEgg } from "@/lib/eggs";
import { loops, outputs, pinsOf, PUZZLES, rowsOf, solves, values, type Circuit, type Gate, type GateType, type Puzzle, type Source } from "@/lib/logic";

const KEY = "logic";
const [GW, GH] = [56, 36]; // a gate, in px
const EDGE = 78; // room for the names on each side of the board
const REACH = 26; // how close a finger has to land to a pin

type Saved = Record<string, { c: Circuit; best: number | null }>;
/** A wire starts at a source and ends at a sink: a gate pin or an output. */
type Pin = { end: "source"; at: Source } | { end: "sink"; gate: number | null; pin: number };
type Point = [number, number];

const samePin = (a: Pin | null, b: Pin | null) => JSON.stringify(a) === JSON.stringify(b);
const fresh = (p: Puzzle): Circuit => ({ gates: [], out: p.outputs.map(() => null) });

function parse(raw: string): Saved {
    try {
        const x = JSON.parse(raw);
        return x && typeof x === "object" && !Array.isArray(x) ? x : {};
    } catch {
        return {};
    }
}
const read = () => safeStorage("local", KEY) ?? "";

const OR = "M6 2 Q30 2 46 18 Q30 34 6 34 Q16 18 6 2 Z";
const AND = "M8 2 H28 A16 16 0 0 1 28 34 H8 Z";
function GateShape({ type }: { type: GateType }) {
    return (
        <>
            <path d={type === "NOT" ? `M0 18 H10 M46 18 H${GW}` : `M0 10 H12 M0 26 H12 M44 18 H${GW}`} className="gate-lead" />
            <path d={type === "NOT" ? "M10 3 L38 18 L10 33 Z" : type === "OR" || type === "XOR" ? OR : AND} className="gate-body" />
            {type === "XOR" && <path d="M1 2 Q11 18 1 34" className="gate-lead" />}
            {(type === "NOT" || type === "NAND") && <circle cx={type === "NOT" ? 42 : 48} cy="18" r="4" className="gate-body" />}
            <text x={type === "NOT" ? 20 : 26} y={type === "NOT" ? 20.7 : 21.5} textAnchor="middle" className={type === "NOT" ? "small" : undefined}>
                {type}
            </text>
        </>
    );
}

function Board({ p, c, bits, save, flip }: { p: Puzzle; c: Circuit; bits: boolean[]; save: (c: Circuit) => void; flip: (i: number) => void }) {
    const svg = useRef<SVGSVGElement>(null);
    const [w, setW] = useState(0);
    const h = w < 560 ? 420 : 400;
    const [armed, setArmed] = useState<Pin | null>(null); // the pin a wire is being drawn from
    const [tip, setTip] = useState<Point | null>(null);
    const [picked, setPicked] = useState<number | null>(null);
    const [moving, setMoving] = useState<{ id: number; x: number; y: number } | null>(null);
    const press = useRef<{ pin?: Pin; gate?: Gate; x: number; y: number; far: boolean } | null>(null);

    useEffect(() => {
        const el = svg.current;
        if (!el) return;
        const ro = new ResizeObserver(() => setW(el.clientWidth));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const span: Point = [w - EDGE * 2 - GW, h - GH - 24];
    const corner = (g: Gate): Point => {
        const { x, y } = moving?.id === g.id ? moving : g;
        return [EDGE + x * span[0], 12 + y * span[1]];
    };
    const side = (i: number, n: number) => ((i + 1) * h) / (n + 1);
    const where = (pin: Pin): Point => {
        if (pin.end === "source" && pin.at[0] === "i") return [EDGE - 18, side(Number(pin.at.slice(1)), p.inputs.length)];
        if (pin.end === "sink" && pin.gate === null) return [w - EDGE + 18, side(pin.pin, p.outputs.length)];
        const id = pin.end === "source" ? Number(pin.at.slice(1)) : pin.gate;
        const g = c.gates.find((x) => x.id === id)!;
        const [x, y] = corner(g);
        if (pin.end === "source") return [x + GW, y + GH / 2];
        return [x, y + (pinsOf(g.type) === 1 ? GH / 2 : pin.pin ? 26 : 10)];
    };
    const pins: { pin: Pin; label: string }[] = [
        ...p.inputs.map((n, i) => ({ pin: { end: "source", at: `i${i}` } as Pin, label: `Input ${n}` })),
        ...c.gates.flatMap((g, k) => [
            ...g.in.map((_, i) => ({ pin: { end: "sink", gate: g.id, pin: i } as Pin, label: `Gate ${k + 1}, ${g.type}, input ${i + 1}` })),
            { pin: { end: "source", at: `g${g.id}` } as Pin, label: `Gate ${k + 1}, ${g.type}, output` },
        ]),
        ...p.outputs.map((n, i) => ({ pin: { end: "sink", gate: null, pin: i } as Pin, label: `Output ${n}` })),
    ];
    const live = values(c, bits);

    const sourceOf = (s: Pin): Source | null => (s.end === "source" ? s.at : s.gate === null ? c.out[s.pin] : (c.gates.find((g) => g.id === s.gate)?.in[s.pin] ?? null));
    const wire = (to: Pin, from: Source | null) => {
        if (to.end !== "sink") return;
        if (to.gate === null) save({ ...c, out: c.out.map((s, i) => (i === to.pin ? from : s)) });
        else save({ ...c, gates: c.gates.map((g) => (g.id === to.gate ? { ...g, in: g.in.map((s, i) => (i === to.pin ? from : s)) } : g)) });
    };
    const join = (a: Pin, b: Pin): boolean => {
        const [from, to] = a.end === "source" ? [a, b] : [b, a];
        if (from.end !== "source" || to.end !== "sink") return false;
        if (to.gate !== null && loops(c, from.at, to.gate)) return false;
        wire(to, from.at);
        return true;
    };
    /** Tap one pin, then another. Tapping a wired pin picks its wire up again. */
    const tap = (pin: Pin) => {
        setPicked(null);
        if (armed) {
            if (samePin(armed, pin) || join(armed, pin)) setArmed(null);
            else setArmed(pin);
            return;
        }
        const from = pin.end === "sink" ? sourceOf(pin) : null;
        if (from) {
            wire(pin, null);
            setArmed({ end: "source", at: from });
        } else setArmed(pin);
    };
    const remove = (id: number) => {
        const cut = (s: Source | null) => (s === `g${id}` ? null : s);
        save({ gates: c.gates.filter((g) => g.id !== id).map((g) => ({ ...g, in: g.in.map(cut) })), out: c.out.map(cut) });
        setPicked(null);
        setArmed(null);
    };
    const add = (type: GateType) => {
        const spots = [0.1, 0.5, 0.9].flatMap((x) => [0.08, 0.36, 0.64, 0.92].map((y): Point => [x, y]));
        const clear = ([x, y]: Point) => c.gates.every((g) => Math.abs(g.x - x) * span[0] > GW * 0.8 || Math.abs(g.y - y) * span[1] > GH);
        const id = Math.max(-1, ...c.gates.map((g) => g.id)) + 1;
        const [x, y] = spots.find(clear) ?? [0.3 + ((id * 0.17) % 0.4), (id * 0.23) % 1];
        save({ ...c, gates: [...c.gates, { id, type, x, y, in: Array(pinsOf(type)).fill(null) }] });
    };

    const local = (e: React.PointerEvent): Point => {
        const r = svg.current!.getBoundingClientRect();
        return [e.clientX - r.left, e.clientY - r.top];
    };
    const down = (e: React.PointerEvent, on: { pin?: Pin; gate?: Gate }) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        svg.current!.setPointerCapture(e.pointerId);
        const [x, y] = local(e);
        press.current = { ...on, x, y, far: false };
    };
    const move = (e: React.PointerEvent) => {
        const d = press.current;
        const at = local(e);
        if (!d) return armed && e.pointerType === "mouse" ? setTip(at) : undefined;
        if (!d.far && Math.hypot(at[0] - d.x, at[1] - d.y) < 5) return;
        if (!d.far && d.pin) {
            // Dragging off a wired pin takes the wire along.
            const from = d.pin.end === "sink" ? sourceOf(d.pin) : null;
            if (from) {
                wire(d.pin, null);
                d.pin = { end: "source", at: from };
            }
            setArmed(d.pin);
        }
        d.far = true;
        if (d.pin) setTip(at);
        if (d.gate) {
            const fit = (v: number) => Math.min(1, Math.max(0, v));
            setMoving({ id: d.gate.id, x: fit(d.gate.x + (at[0] - d.x) / span[0]), y: fit(d.gate.y + (at[1] - d.y) / span[1]) });
        }
    };
    const up = (e: React.PointerEvent) => {
        const d = press.current;
        press.current = null;
        if (!d) return;
        setTip(null);
        if (d.gate) {
            if (moving) save({ ...c, gates: c.gates.map((g) => (g.id === moving.id ? { ...g, x: moving.x, y: moving.y } : g)) });
            else setPicked(picked === d.gate.id ? null : d.gate.id);
            setMoving(null);
            setArmed(null);
        } else if (d.pin && !d.far) tap(d.pin);
        else if (d.pin) {
            const at = local(e);
            const far = (x: { pin: Pin }) => Math.hypot(where(x.pin)[0] - at[0], where(x.pin)[1] - at[1]);
            const near = pins.filter((x) => x.pin.end !== d.pin!.end && far(x) < REACH).sort((a, b) => far(a) - far(b))[0];
            if (near) join(d.pin, near.pin);
            setArmed(null);
        }
    };
    const cancel = () => {
        press.current = null;
        setTip(null);
        setMoving(null);
        setArmed(null);
    };
    const curve = ([x1, y1]: Point, [x2, y2]: Point) => {
        const k = Math.max(24, Math.abs(x2 - x1) / 2);
        return `M${x1} ${y1} C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}`;
    };
    const onKey = (e: React.KeyboardEvent) => {
        if (e.key === "Escape") cancel();
        else if ((e.key === "Delete" || e.key === "Backspace") && picked !== null) remove(picked);
        else return;
        e.preventDefault();
    };
    const press2 = (run: () => void) => (e: React.KeyboardEvent) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        run();
    };
    const lit = (s: Source | null) => (s ? live.get(s) : undefined);
    const tone = (v: boolean | undefined) => (v === undefined ? "open" : v ? "one" : "zero");

    return (
        <div onKeyDown={onKey}>
            <div className="logic-tools">
                {p.gates.map((t) => (
                    <button key={t} type="button" className="tool-button" onClick={() => add(t)}>
                        + {t}
                    </button>
                ))}
                <button type="button" className="text-button" disabled={picked === null} onClick={() => picked !== null && remove(picked)}>
                    Remove gate
                </button>
                <button type="button" className="text-button" disabled={!c.gates.length && c.out.every((s) => !s)} onClick={() => (cancel(), setPicked(null), save(fresh(p)))}>
                    Clear
                </button>
            </div>
            <svg ref={svg} className="logic-board" style={{ height: h }} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onPointerDown={() => (setArmed(null), setPicked(null))} role="group" aria-label="Circuit board">
                {w > 0 && (
                    <>
                        {pins
                            .filter((x) => x.pin.end === "sink" && sourceOf(x.pin))
                            .map((x) => {
                                const s = sourceOf(x.pin)!;
                                return <path key={JSON.stringify(x.pin)} d={curve(where({ end: "source", at: s }), where(x.pin))} className={`wire ${tone(lit(s))}`} />;
                            })}
                        {armed && tip && <path d={armed.end === "source" ? curve(where(armed), tip) : curve(tip, where(armed))} className="wire open" />}
                        {c.gates.map((g, k) => (
                            <g key={g.id} transform={`translate(${corner(g).join(" ")})`} className={`gate${picked === g.id ? " picked" : ""}`} onPointerDown={(e) => down(e, { gate: g })} tabIndex={0} role="button" aria-label={`Gate ${k + 1}, ${g.type}. Enter selects it, Delete removes it.`} aria-pressed={picked === g.id} onKeyDown={press2(() => setPicked(g.id))}>
                                <rect width={GW} height={GH} fill="transparent" />
                                <GateShape type={g.type} />
                            </g>
                        ))}
                        {p.inputs.map((n, i) => {
                            const [x, y] = where({ end: "source", at: `i${i}` });
                            return (
                                <g key={n} className={`logic-in ${tone(bits[i])}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => flip(i)} onKeyDown={press2(() => flip(i))} tabIndex={0} role="switch" aria-checked={bits[i]} aria-label={n}>
                                    <rect x="6" y={y - 13} width={x - 18} height="26" rx="5" />
                                    <text x={6 + (x - 18) / 2} y={y + 5} textAnchor="middle" className="bit">
                                        {bits[i] ? 1 : 0}
                                    </text>
                                    <text x="6" y={y - 18}>
                                        {n}
                                    </text>
                                </g>
                            );
                        })}
                        {p.outputs.map((n, i) => {
                            const [x, y] = where({ end: "sink", gate: null, pin: i });
                            const v = lit(c.out[i]);
                            return (
                                <g key={n} className={`logic-out ${tone(v)}`}>
                                    <circle cx={x + 34} cy={y} r="13" />
                                    <text x={x + 34} y={y + 5} textAnchor="middle" className="bit">
                                        {v === undefined ? "?" : v ? 1 : 0}
                                    </text>
                                    <text x={w - 6} y={y - 18} textAnchor="end">
                                        {n}
                                    </text>
                                </g>
                            );
                        })}
                        {pins.map(({ pin, label }) => {
                            const [x, y] = where(pin);
                            return (
                                <g key={JSON.stringify(pin)} className={`pin${samePin(pin, armed) ? " armed" : armed && armed.end !== pin.end ? " ready" : ""}`} onPointerDown={(e) => down(e, { pin })} tabIndex={0} role="button" aria-label={label} onKeyDown={press2(() => tap(pin))}>
                                    <circle cx={x} cy={y} r={pin.end === "sink" && pin.gate !== null && pinsOf(c.gates.find((g) => g.id === pin.gate)!.type) === 2 ? 9 : 14} fill="transparent" />
                                    <circle cx={x} cy={y} r="5" className="dot" />
                                </g>
                            );
                        })}
                    </>
                )}
            </svg>
        </div>
    );
}

export default function LogicLab() {
    const raw = useBrowserValue(["storagechange", "storage"], read, "");
    const saved = useMemo(() => parse(raw), [raw]);
    const [at, setAt] = useState<number | null>(null);
    const [row, setRow] = useState(0);
    const isDone = (p: Puzzle) => typeof saved[p.id]?.best === "number";
    const index = at ?? Math.max(0, PUZZLES.findIndex((p) => !isDone(p))); // carry on at the first unsolved one
    const p = PUZZLES[index];
    const c = saved[p.id]?.c ?? fresh(p);
    const rows = rowsOf(p);
    const got = outputs(p, c);
    const solved = solves(p, c);
    const used = c.gates.length;

    const open = (i: number) => {
        setAt(i);
        setRow(0);
    };
    const save = (next: Circuit) => {
        const all = parse(read());
        const before = all[p.id]?.best ?? null;
        const ok = solves(p, next);
        all[p.id] = { c: next, best: ok ? Math.min(before ?? Infinity, next.gates.length) : before };
        setAt(index);
        setStorage("local", KEY, JSON.stringify(all));
        if (ok) findEgg("logic");
        if (PUZZLES.every((x) => typeof all[x.id]?.best === "number")) findEgg("logic-all");
    };

    return (
        <div className="logic">
            <ol className="logic-list">
                {PUZZLES.map((x, i) => (
                    <li key={x.id}>
                        <button type="button" onClick={() => open(i)} aria-current={i === index ? "step" : undefined} className={isDone(x) ? "done" : undefined}>
                            <span className="sr-only">{isDone(x) ? "Solved: " : "Puzzle "}</span>
                            {i + 1}
                            <span className="sr-only"> {x.title}</span>
                        </button>
                    </li>
                ))}
            </ol>
            <h2>
                {index + 1}. {p.title}
            </h2>
            <p className="measure">{p.story}</p>
            <div className="logic-split">
                <Board key={p.id} p={p} c={c} bits={rows[row]} save={save} flip={(i) => setRow(row ^ (1 << (p.inputs.length - 1 - i)))} />
                <div>
                    <div className="logic-table">
                        <table>
                            <thead>
                                <tr>
                                    <th scope="col">
                                        <span className="sr-only">Try</span>
                                    </th>
                                    {p.inputs.map((n) => (
                                        <th key={n} scope="col">
                                            {n}
                                        </th>
                                    ))}
                                    {p.outputs.map((n) => (
                                        <th key={n} scope="col" className="out">
                                            {n}
                                        </th>
                                    ))}
                                    <th scope="col">Yours</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((bits, r) => {
                                    const want = p.want(...bits);
                                    const ok = want.every((v, o) => got[r][o] === v);
                                    return (
                                        <tr key={r} onClick={() => setRow(r)} className={r === row ? "live" : undefined}>
                                            <td>
                                                <input type="radio" name="logic-row" checked={r === row} onChange={() => setRow(r)} aria-label={`Try row ${r + 1}`} />
                                            </td>
                                            {bits.map((b, i) => (
                                                <td key={i}>{b ? 1 : 0}</td>
                                            ))}
                                            {want.map((b, i) => (
                                                <td key={i} className="out">
                                                    {b ? 1 : 0}
                                                </td>
                                            ))}
                                            <td className={ok ? "right" : "wrong"}>
                                                {got[r].map((b) => (b === undefined ? "–" : b ? 1 : 0)).join(" ")} <span aria-hidden="true">{ok ? "✓" : ""}</span>
                                                <span className="sr-only">{ok ? "matches" : "does not match"}</span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    <div role="status" className="logic-status">
                        {solved ? (
                            <p>
                                <strong>
                                    Solved with {used} {used === 1 ? "gate" : "gates"}.
                                </strong>{" "}
                                {used <= p.par ? "It can't be done with fewer." : `It can be done with ${p.par}.`}
                            </p>
                        ) : isDone(p) ? (
                            <p className="meta">Solved before with {saved[p.id].best}.</p>
                        ) : null}
                    </div>
                    {solved && index + 1 < PUZZLES.length && (
                        <button type="button" className="tool-button" onClick={() => open(index + 1)}>
                            Next puzzle
                        </button>
                    )}
                </div>
            </div>
            <p className="meta">Add a gate, then drag from one dot to another to wire them, or tap one and then the other. Drag a gate to move it. Tap 0 or 1 on the left to flip an input. Your circuits are saved in this browser.</p>
        </div>
    );
}
