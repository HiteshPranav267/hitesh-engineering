"use client";

import { useEffect, useRef, useState } from "react";
import { safeStorage, setStorage, useBrowserValue } from "@/lib/browser";
import { findEgg } from "@/lib/eggs";
import { Race, WORLD, type Controls, type Ghost } from "@/lib/lapgame";

const KEY = "lap-best";
const KEYS: Record<string, keyof Controls> = { ArrowUp: "go", w: "go", ArrowDown: "brake", s: "brake", " ": "brake", ArrowLeft: "left", a: "left", ArrowRight: "right", d: "right" };

export interface LapTimes {
    /** Hitesh's best, once he has set one. */
    mine: number | null;
    /** The scripted driver used to test the track. */
    driver: number;
}

function saved(): { time: number; ghost: Ghost } | null {
    try {
        const x = JSON.parse(safeStorage("local", KEY) ?? "null");
        return typeof x?.time === "number" && Array.isArray(x.ghost) ? x : null;
    } catch {
        return null;
    }
}

const secs = (t: number) => t.toFixed(2);

export default function LapGame({ times }: { times: LapTimes }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const clock = useRef<HTMLSpanElement>(null);
    const race = useRef<Race | null>(null);
    const keys = useRef<Controls>({ left: false, right: false, go: false, brake: false });
    const [running, setRunning] = useState(false);
    const [touch, setTouch] = useState(false);
    const [last, setLast] = useState<{ time: number; best: boolean } | null>(null);
    const best = useBrowserValue(["storagechange"], () => saved()?.time ?? null, null);
    const target = times.mine ?? times.driver;

    useEffect(() => {
        const c = canvas.current;
        const g = c?.getContext("2d");
        if (!c || !g) return;
        const old = saved();
        const r = new Race(old?.time ?? null, old?.ghost ?? null, (time, isBest, ghost) => {
            setLast({ time, best: isBest });
            findEgg("lap");
            if (time < target) findEgg("lap-fast");
            if (isBest) setStorage("local", KEY, JSON.stringify({ time, ghost }));
        });
        race.current = r;
        const paint = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const w = Math.round(c.clientWidth * dpr);
            if (!w) return;
            if (c.width !== w) {
                c.width = w;
                c.height = Math.round((w * WORLD.h) / WORLD.w);
            }
            const css = getComputedStyle(c);
            r.draw(g, c.width / WORLD.w, (n) => css.getPropertyValue(`--${n}`));
        };
        const ro = new ResizeObserver(paint);
        ro.observe(c);
        if (!running) return () => ro.disconnect();
        let frame = 0;
        let before = performance.now();
        const tick = (now: number) => {
            r.run((now - before) / 1000, keys.current);
            before = now;
            paint();
            if (clock.current) clock.current.textContent = r.started ? secs(r.time) : "0.00";
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => {
            cancelAnimationFrame(frame);
            ro.disconnect();
        };
    }, [running, target]);

    const stop = () => {
        keys.current = { left: false, right: false, go: false, brake: false };
        setRunning(false);
    };
    const start = (byTouch: boolean) => {
        setTouch(byTouch);
        setLast(null);
        keys.current = { left: false, right: false, go: byTouch, brake: false };
        setRunning(true);
        canvas.current?.focus({ preventScroll: true });
    };
    const onKey = (e: React.KeyboardEvent, down: boolean) => {
        if (!running || e.altKey || e.ctrlKey || e.metaKey) return;
        const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
        if (k) keys.current[k] = down;
        else if (e.key === "r" && down) race.current?.reset();
        else if (e.key === "Escape" && down) stop();
        else return;
        e.preventDefault();
        e.stopPropagation();
    };
    const hold = (k: "left" | "right" | "brake") => ({
        onPointerDown: (e: React.PointerEvent) => {
            e.preventDefault();
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            keys.current[k] = true;
            if (k === "brake") keys.current.go = false;
        },
        onLostPointerCapture: () => {
            keys.current[k] = false;
            if (k === "brake") keys.current.go = true;
        },
    });

    return (
        <div className="lap">
            <div className="lap-bar">
                <span>
                    Lap <span ref={clock} className="lap-clock">0.00</span>
                </span>
                {last && <span>{last.best ? "New best" : "Last"} {secs(last.time)}</span>}
                <span>Your best {best === null ? "–" : secs(best)}</span>
                <span>
                    {times.mine === null ? "Test driver" : "Hitesh"} {secs(target)}
                </span>
                {best !== null && best < target && <strong>Beaten!</strong>}
            </div>
            <div className="lap-stage">
                <canvas
                    ref={canvas}
                    tabIndex={0}
                    aria-label="Lap game. Arrow keys or W A S D to drive, R to restart, Escape to stop."
                    style={{ aspectRatio: `${WORLD.w} / ${WORLD.h}` }}
                    onKeyDown={(e) => onKey(e, true)}
                    onKeyUp={(e) => onKey(e, false)}
                    onBlur={() => !touch && stop()}
                />
                {!running && (
                    <button type="button" className="tool-button lap-start" onPointerDown={(e) => e.preventDefault()} onClick={(e) => start((e.nativeEvent as PointerEvent).pointerType === "touch")}>
                        Drive
                    </button>
                )}
            </div>
            {running && touch ? (
                <div className="lap-pads">
                    <button type="button" {...hold("left")}>
                        Left
                    </button>
                    <button type="button" {...hold("brake")}>
                        Brake
                    </button>
                    <button type="button" {...hold("right")}>
                        Right
                    </button>
                    <button type="button" onClick={stop}>
                        Stop
                    </button>
                </div>
            ) : (
                <p className="meta lap-help">Arrow keys or WASD, R to restart. Brake before the corners, the grass is slow. The pale car is your best lap.</p>
            )}
        </div>
    );
}
