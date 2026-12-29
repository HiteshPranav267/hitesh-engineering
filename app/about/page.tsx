import Link from "next/link";
import BackLink from "@/components/BackLink";
import { Plane, Pokeball } from "@/components/room/art";
import { getAbout, type AboutCard } from "@/lib/content";
import { preview } from "@/lib/preview";
import { asset } from "@/lib/site";
import "@/components/room/room.css";

const about = getAbout();

export const metadata = preview({ title: "About", description: about.intro, path: "about/" });

function Art({ kind }: { kind: AboutCard["art"] }) {
    switch (kind) {
        case "city":
            return (
                <svg viewBox="0 0 160 90" aria-hidden="true">
                    <circle cx="124" cy="24" r="11" className="f-amber" />
                    <path d="M8 62 V40 h16 v-12 h14 v34 M46 62 V34 h20 v28 M74 62 v-18 h12 v-14 l8 -7 l8 7 v32 M110 62 V42 h18 v20 M134 62 V48 h16 v14 Z" className="f-ink" opacity="0.55" />
                    <rect x="0" y="62" width="160" height="5" className="f-black" />
                    {[20, 60, 100, 140].map((x) => (
                        <rect key={x} x={x - 3} y="67" width="6" height="23" className="f-black" opacity="0.7" />
                    ))}
                    <rect x="30" y="48" width="92" height="14" rx="4" className="f-cream" />
                    <rect x="30" y="56" width="92" height="3" className="f-brick" />
                    {[36, 50, 64, 78, 92, 106].map((x) => (
                        <rect key={x} x={x} y="51" width="9" height="4" className="f-black" />
                    ))}
                </svg>
            );
        case "plane":
            return (
                <svg viewBox="-12 -14 150 80" aria-hidden="true">
                    <path d="M-6 58 q40 -18 66 -10 t74 -14" fill="none" stroke="var(--fg)" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 5" />
                    <g transform="rotate(-8 60 26)">
                        <Plane id="about-plane" />
                    </g>
                </svg>
            );
        case "car":
            return (
                <svg viewBox="0 0 160 80" aria-hidden="true">
                    <rect x="0" y="62" width="160" height="4" className="f-black" opacity="0.6" />
                    <path d="M14 52 L20 40 L58 38 L70 26 L90 26 L98 38 L146 46 L150 54 L14 56 Z" className="f-brick" />
                    <path d="M72 30 L88 30 L93 38 L66 38 Z" className="f-black" />
                    <rect x="10" y="26" width="16" height="4" className="f-black" />
                    <rect x="16" y="30" width="3" height="12" className="f-black" />
                    <rect x="138" y="52" width="18" height="3" className="f-black" />
                    {[40, 124].map((x) => (
                        <g key={x}>
                            <circle cx={x} cy="52" r="12" className="f-black" />
                            <circle cx={x} cy="52" r="5" className="f-cream" />
                        </g>
                    ))}
                </svg>
            );
        case "pokeball":
            return (
                <svg viewBox="-30 -6 104 58" aria-hidden="true">
                    <Pokeball />
                </svg>
            );
        case "notebook":
            return (
                <svg viewBox="0 0 160 90" aria-hidden="true">
                    <path d="M14 20 L80 12 L146 20 V78 L80 72 L14 78 Z" className="f-cream" />
                    <path d="M80 12 L86 13 V72 L80 72 Z" className="f-black" opacity="0.15" />
                    {[0, 1, 2, 3].map((i) => (
                        <path key={i} d={`M24 ${32 + i * 10} q8 -5 14 -1 t14 -2 t14 -1`} fill="none" stroke="var(--ink)" strokeWidth="1.8" />
                    ))}
                    <path d="M96 54 q10 -30 20 0 t20 0" fill="none" stroke="var(--brick)" strokeWidth="2" />
                    <path d="M92 54 h48" stroke="var(--black)" strokeWidth="1.2" />
                </svg>
            );
        case "note":
            return (
                <svg viewBox="0 0 120 70" aria-hidden="true">
                    <rect x="22" y="12" width="46" height="46" className="f-amber" transform="rotate(-7 45 35)" />
                    <rect x="56" y="14" width="46" height="46" className="f-teal" transform="rotate(5 79 37)" />
                    <path d="M66 32 h24 M65 40 h18" fill="none" stroke="var(--black)" strokeWidth="2" strokeOpacity="0.6" transform="rotate(5 79 37)" />
                </svg>
            );
    }
}

export default function AboutPage() {
    return (
        <main id="main" className="page">
            <BackLink />
            <h1>About</h1>
            <p className="lede">{about.intro}</p>
            <ul className="pinboard">
                {about.cards.map((c) => (
                    <li key={c.id}>
                        <div className="pin-picture">{c.photo ? <img src={asset(`about/${c.photo}`)} alt={c.photo_alt ?? ""} loading="lazy" /> : <Art kind={c.art} />}</div>
                        <h2>{c.title}</h2>
                        <p>{c.text}</p>
                        {c.link && (
                            <p>
                                <Link href={c.link.href}>{c.link.label}</Link>
                            </p>
                        )}
                    </li>
                ))}
            </ul>
            <p className="meta">
                For work, see <Link href="/projects/">projects</Link>, <Link href="/experience/">experience</Link> and the <Link href="/cv/">CV</Link>.
            </p>
        </main>
    );
}
