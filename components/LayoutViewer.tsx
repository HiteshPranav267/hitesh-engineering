"use client";

import { useEffect, useRef, useState } from "react";
import type { ProjectLayout } from "@/lib/content";
import { LayoutView, type LayoutData, type PlacedCell } from "@/lib/layoutgl";
import { asset } from "@/lib/site";

const COLOURS = ["#5b8def", "#d8735a", "#efbd6f", "#7ea6a1", "#b48ce0", "#e58bb0", "#f2f0e6", "#9acd6b", "#565d70"];
const TOGGLES: { label: string; layers: string[] }[] = [
    { label: "Transistors", layers: ["nwell", "diffusion", "poly"] },
    { label: "Local wires", layers: ["local"] },
    ...[1, 2, 3, 4, 5].map((n) => ({ label: `Metal ${n}`, layers: [`met${n}`] })),
];
const START = ["Transistors", "Local wires"];

/** The longest round length that fits in about 110 px. */
function scaleBar(pxPerMicron: number) {
    const um = [50, 20, 10, 5, 2, 1, 0.5].find((x) => x * pxPerMicron <= 110) ?? 0.5;
    return { um, px: um * pxPerMicron };
}

/** A finished chip layout to pan and zoom. Shows the picture until it has loaded, or if WebGL is missing. */
export default function LayoutViewer({ layout }: { layout: ProjectLayout }) {
    const root = useRef<HTMLElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const bar = useRef<HTMLSpanElement>(null);
    const view = useRef<LayoutView | null>(null);
    const [state, setState] = useState<"waiting" | "ready" | "failed">("waiting");
    const [on, setOn] = useState(START);
    const [block, setBlock] = useState<string | null>(null);
    const [cell, setCell] = useState<PlacedCell | null>(null);

    useEffect(() => {
        const box = root.current;
        const c = canvas.current;
        if (!box || !c) return;
        const stop = new AbortController();
        const ro = new ResizeObserver(() => view.current?.resize());
        const io = new IntersectionObserver(
            async ([e]) => {
                if (!e.isIntersecting) return;
                io.disconnect();
                try {
                    const res = await fetch(asset(layout.file), { signal: stop.signal });
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    const data: LayoutData = await res.json();
                    if (stop.signal.aborted) return;
                    view.current = new LayoutView(c, data, Object.fromEntries(data.blocks.map((b, i) => [b, COLOURS[i]])), (scale) => {
                        if (!bar.current) return;
                        const { um, px } = scaleBar(scale);
                        bar.current.style.width = `${px}px`;
                        bar.current.textContent = `${um} µm`;
                    });
                    setState("ready");
                    ro.observe(c);
                } catch {
                    if (!stop.signal.aborted) setState("failed");
                }
            },
            { rootMargin: "300px" },
        );
        io.observe(box);
        return () => {
            stop.abort();
            io.disconnect();
            ro.disconnect();
            view.current?.destroy();
            view.current = null;
        };
    }, [layout.file]);

    useEffect(() => {
        const v = view.current;
        if (!v) return;
        v.on = Object.fromEntries(TOGGLES.flatMap((t) => t.layers.map((l) => [l, on.includes(t.label)])));
        v.block = block;
        v.draw();
    }, [on, block, state]);

    // Drag to move, two fingers to zoom, tap to pick. The wheel zooms once the chip has been clicked, so it doesn't trap the page's scroll.
    useEffect(() => {
        const c = canvas.current;
        if (!c || state !== "ready") return;
        const stop = new AbortController();
        const opts = { signal: stop.signal };
        const fingers = new Map<number, [number, number]>();
        let moved = 0;
        const spot = (e: MouseEvent): [number, number] => {
            const r = c.getBoundingClientRect();
            return [e.clientX - r.left, e.clientY - r.top];
        };
        c.addEventListener(
            "pointerdown",
            (e) => {
                c.setPointerCapture(e.pointerId);
                if (!fingers.size) moved = 0;
                fingers.set(e.pointerId, spot(e));
            },
            opts,
        );
        c.addEventListener(
            "pointermove",
            (e) => {
                const from = fingers.get(e.pointerId);
                const v = view.current;
                if (!from || !v) return;
                const to = spot(e);
                moved += Math.hypot(to[0] - from[0], to[1] - from[1]);
                const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
                fingers.set(e.pointerId, to);
                if (other) {
                    const gap = (p: number[]) => Math.hypot(p[0] - other[0], p[1] - other[1]);
                    v.zoom(gap(to) / Math.max(gap(from), 1), (to[0] + other[0]) / 2, (to[1] + other[1]) / 2);
                    v.pan((to[0] - from[0]) / 2, (to[1] - from[1]) / 2);
                } else v.pan(to[0] - from[0], to[1] - from[1]);
            },
            opts,
        );
        const up = (e: PointerEvent) => {
            const tapped = fingers.delete(e.pointerId) && !fingers.size && moved < 6 && e.type === "pointerup";
            if (!tapped) return;
            const hit = view.current?.pick(...spot(e)) ?? null;
            setCell(hit);
            setBlock(hit?.block ?? null);
        };
        c.addEventListener("pointerup", up, opts);
        c.addEventListener("pointercancel", up, opts);
        c.addEventListener(
            "wheel",
            (e) => {
                if (document.activeElement !== c && !e.ctrlKey) return;
                e.preventDefault();
                view.current?.zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * (e.ctrlKey ? 0.01 : 0.002)), ...spot(e));
            },
            { ...opts, passive: false },
        );
        c.addEventListener(
            "keydown",
            (e) => {
                const v = view.current;
                const step: Record<string, () => void> = {
                    ArrowLeft: () => v?.pan(60, 0),
                    ArrowRight: () => v?.pan(-60, 0),
                    ArrowUp: () => v?.pan(0, 60),
                    ArrowDown: () => v?.pan(0, -60),
                    "+": () => v?.zoom(1.5),
                    "=": () => v?.zoom(1.5),
                    "-": () => v?.zoom(1 / 1.5),
                    "0": () => v?.fit(),
                };
                if (!step[e.key] || e.ctrlKey || e.metaKey || e.altKey) return;
                e.preventDefault();
                step[e.key]();
            },
            opts,
        );
        return () => stop.abort();
    }, [state]);

    const ready = state === "ready";
    return (
        <figure ref={root} className="figure chip">
            <div className="chip-main">
                <div className="chip-stage">
                    <canvas ref={canvas} tabIndex={ready ? 0 : -1} role="img" aria-label={`${layout.caption} Arrow keys move, plus and minus zoom, 0 resets.`} />
                    {!ready && <img src={asset(layout.poster)} alt={layout.caption} loading="lazy" />}
                    {ready && (
                        <>
                            <span ref={bar} className="chip-scale" aria-hidden="true" />
                            <div className="chip-zoom">
                                <button type="button" className="tool-button" onClick={() => view.current?.zoom(1.6)} aria-label="Zoom in">
                                    +
                                </button>
                                <button type="button" className="tool-button" onClick={() => view.current?.zoom(1 / 1.6)} aria-label="Zoom out">
                                    −
                                </button>
                                <button type="button" className="tool-button" onClick={() => view.current?.fit()}>
                                    Whole chip
                                </button>
                            </div>
                        </>
                    )}
                </div>
                {ready && (
                    <div className="chip-side">
                        <fieldset>
                            <legend className="meta">Layers, bottom to top</legend>
                            {TOGGLES.map((t) => (
                                <label key={t.label}>
                                    <input type="checkbox" checked={on.includes(t.label)} onChange={(e) => setOn((o) => (e.target.checked ? [...o, t.label] : o.filter((x) => x !== t.label)))} /> {t.label}
                                </label>
                            ))}
                        </fieldset>
                        <p className="meta">Blocks</p>
                        <ul className="chip-blocks">
                            {layout.blocks.map((b, i) => (
                                <li key={b.id}>
                                    <button
                                        type="button"
                                        aria-pressed={block === b.id}
                                        onClick={() => {
                                            setBlock(block === b.id ? null : b.id);
                                            setCell(null);
                                        }}
                                    >
                                        <span className="chip-dot" style={{ background: COLOURS[i] }} />
                                        {b.name}
                                    </button>
                                    {block === b.id && (
                                        <p>
                                            {b.text}
                                            {cell && (
                                                <span className="meta">
                                                    You tapped a <code>{cell.kind}</code> cell, <code>{cell.name}</code>.
                                                </span>
                                            )}
                                        </p>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
            <figcaption className="meta">
                {layout.caption}
                {ready && " Drag to move, tap a cell to see what it belongs to. Click the chip first to zoom with the wheel."}
            </figcaption>
        </figure>
    );
}
