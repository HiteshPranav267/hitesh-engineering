import type { Look } from "@/lib/festivals";

/* What the window wears on festival days. Drawn in the window's own 380 by 420 box: glass from 22 to 358, sill at 400. */

const CLOTH = ["f-brick", "f-amber", "f-teal", "f-cream"];
const row = (n: number, from: number, to: number) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));

function Fireworks() {
    return (
        <g className="fireworks">
            {[
                [92, 92, 34, "var(--amber)"],
                [268, 70, 26, "var(--brick)"],
                [140, 168, 22, "var(--teal)"],
            ].map(([x, y, r, colour], i) => (
                <g key={i} transform={`translate(${x} ${y})`}>
                    <g stroke={colour as string} strokeWidth="2.6" strokeLinecap="round">
                        {Array.from({ length: 12 }, (_, k) => (
                            <path key={k} d={`M0 ${-(r as number) * 0.35} V${-(r as number)}`} transform={`rotate(${k * 30})`} />
                        ))}
                    </g>
                </g>
            ))}
        </g>
    );
}

/** A small flag on a stick, standing on the sill. */
function Flag({ bands, chakra }: { bands: string[]; chakra?: boolean }) {
    const h = 48 / bands.length;
    return (
        <g transform="translate(290 316)">
            <rect x="0" y="0" width="4" height="84" className="f-black" />
            <rect x="-8" y="80" width="20" height="6" className="f-black" />
            {bands.map((b, i) => (
                <rect key={b} x="4" y={4 + i * h} width="72" height={h} fill={b} />
            ))}
            {chakra && (
                <g transform="translate(40 28)" stroke="#000080" fill="none">
                    <circle r="6.6" strokeWidth="1.2" />
                    {Array.from({ length: 12 }, (_, i) => (
                        <path key={i} d="M0 -6.6 V6.6" strokeWidth="0.45" transform={`rotate(${i * 15})`} />
                    ))}
                </g>
            )}
        </g>
    );
}

export default function Decor({ look, night }: { look: Look; night: boolean }) {
    switch (look) {
        case "lights": {
            const bulbs = [...row(9, 4, 376).map((x, i) => [x, 10 + (i % 2) * 9]), ...row(8, 48, 372).flatMap((y, i) => [[4 + (i % 2) * 7, y], [376 - (i % 2) * 7, y]])];
            return (
                <g>
                    <path d="M4 392 Q14 200 4 10 Q190 34 376 10 Q366 200 376 392" fill="none" stroke="var(--black)" strokeWidth="1.8" />
                    {bulbs.map(([x, y], i) => (
                        <circle key={i} cx={x} cy={y + 4} r="6" className={`${["f-brick", "f-amber", "f-teal"][i % 3]} twinkle`} style={{ animationDelay: `${(i % 5) * -0.5}s` }} />
                    ))}
                    <g transform="translate(64 330)">
                        <rect x="14" y="58" width="10" height="12" className="f-black" />
                        <polygon points="19,0 38,28 30,28 44,58 -6,58 8,28 0,28" fill="#2f6b4f" />
                        <polygon points="19,-12 22,-4 30,-4 24,1 26,9 19,4 12,9 14,1 8,-4 16,-4" className="f-amber" />
                        <circle cx="12" cy="46" r="3.5" className="f-brick" />
                        <circle cx="26" cy="38" r="3.5" className="f-amber" />
                    </g>
                </g>
            );
        }
        case "diyas":
            return (
                <g>
                    {night && <Fireworks />}
                    {row(6, 20, 316).map((x, i) => (
                        <g key={x} transform={`translate(${x} 382)`}>
                            {night && <circle cx="22" cy="-6" r="20" className="f-amber" opacity="0.18" />}
                            <path d="M22 -20 Q32 -4 22 2 Q12 -4 22 -20" className="f-amber flame" style={{ animationDelay: `${i * -0.35}s` }} />
                            <path d="M0 0 H44 Q38 18 22 18 Q6 18 0 0" className="f-brick" />
                            <path d="M4 5 H40" stroke="var(--cream)" strokeWidth="2" strokeDasharray="2 5" />
                        </g>
                    ))}
                </g>
            );
        case "bunting":
            return (
                <g>
                    {night && <Fireworks />}
                    <path d="M0 6 Q190 56 380 6" fill="none" stroke="var(--black)" strokeWidth="2" />
                    {row(11, 12, 344).map((x, i) => {
                        const y = 7 + 25 * (1 - ((x + 12 - 190) / 190) ** 2);
                        return <polygon key={x} points={`${x},${y} ${x + 24},${y} ${x + 12},${y + 30}`} className={CLOTH[i % 4]} />;
                    })}
                </g>
            );
        case "kites":
            return (
                <g>
                    {[
                        [92, 96, -14, "f-brick", "f-amber"],
                        [278, 78, 18, "f-amber", "f-teal"],
                        [250, 178, -8, "f-cream", "f-brick"],
                    ].map(([x, y, turn, a, b], i) => (
                        <g key={i} className="kite" style={{ animationDelay: `${i * -1.7}s` }}>
                            <path d={`M${x} ${Number(y) + 26} Q${Number(x) - 26} 260 ${Number(x) - 40} 378`} fill="none" stroke="var(--cream)" strokeWidth="1" opacity="0.7" />
                            <g transform={`translate(${x} ${y}) rotate(${turn})`}>
                                <polygon points="0,-28 24,0 0,28 -24,0" className={a as string} />
                                <polygon points="0,-28 24,0 0,0" className={b as string} />
                                <polygon points="0,28 -7,40 7,40" className={b as string} />
                            </g>
                        </g>
                    ))}
                </g>
            );
        case "flag":
            return <Flag bands={["#ff9933", "#ffffff", "#138808"]} chakra />;
        case "karnataka":
            return <Flag bands={["#f7c600", "#c8102e"]} />;
        case "colours":
            return (
                <g>
                    {[
                        [70, 90, 40, "#e0528f"],
                        [292, 120, 46, "#e3a34c"],
                        [120, 250, 34, "#7a5bb5"],
                        [250, 292, 38, "#3f9b7f"],
                        [196, 60, 24, "#3f7fc1"],
                    ].map(([x, y, r, colour], i) => (
                        <g key={i} fill={colour as string} opacity="0.8">
                            <circle cx={x} cy={y} r={r} />
                            {Array.from({ length: 9 }, (_, k) => {
                                const a = k * 0.7 + i;
                                const d = Number(r) * (1.15 + ((k * 7) % 5) * 0.12);
                                return <circle key={k} cx={(Number(x) + Math.cos(a) * d).toFixed(1)} cy={(Number(y) + Math.sin(a) * d).toFixed(1)} r={2 + ((k * 3) % 5)} />;
                            })}
                        </g>
                    ))}
                    {row(4, 30, 300).map((x, i) => (
                        <path key={x} d={`M${x} 400 q25 -44 50 0`} fill={["#e0528f", "#e3a34c", "#3f9b7f", "#7a5bb5"][i]} />
                    ))}
                </g>
            );
        case "toran":
            return (
                <g>
                    <rect x="-6" y="-4" width="392" height="6" className="f-black" />
                    {row(15, 2, 378).map((x, i) => (
                        <g key={x} transform={`translate(${x} 2)`}>
                            {i % 2 ? (
                                <path d="M0 0 Q13 24 0 50 Q-13 24 0 0" fill="#3d7a4c" />
                            ) : (
                                [6, 18, 30].map((y, k) => <circle key={y} cy={y} r="7.5" className={k % 2 ? "f-amber" : ""} fill="#d9702e" />)
                            )}
                        </g>
                    ))}
                </g>
            );
        case "lanterns":
            return (
                <g>
                    {[60, 190, 320].map((x, i) => (
                        <g key={x} transform={`translate(${x} ${[70, 40, 92][i]})`}>
                            <path d={`M0 ${-[70, 40, 92][i]} V0`} stroke="var(--black)" strokeWidth="2" />
                            <polygon points="-8,0 8,0 16,12 -16,12" className="f-black" />
                            <polygon points="-16,12 16,12 12,46 -12,46" className="f-amber" />
                            <path d="M-6 12 L-4 46 M6 12 L4 46" stroke="var(--black)" strokeWidth="2" />
                            <polygon points="-12,46 12,46 0,58" className="f-black" />
                        </g>
                    ))}
                </g>
            );
    }
}
