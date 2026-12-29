import type { EGGS } from "@/lib/eggs";

export default function Medal({ egg, got }: { egg: (typeof EGGS)[number]; got: boolean }) {
    return (
        <svg viewBox="0 0 60 60" className={`medal${got ? "" : " locked"}`} aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => {
                const a = (i / 14) * Math.PI * 2;
                return <circle key={i} cx={(30 + Math.cos(a) * 23).toFixed(2)} cy={(30 + Math.sin(a) * 23).toFixed(2)} r="5.4" className={`rim-${egg.group}`} />;
            })}
            <circle cx="30" cy="30" r="24" className={`rim-${egg.group}`} />
            <circle cx="30" cy="30" r="19" className="face" />
            <path d={egg.icon} transform="translate(17.4 17.4) scale(1.05)" />
        </svg>
    );
}
