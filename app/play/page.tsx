import Link from "next/link";
import BackLink from "@/components/BackLink";
import CommuteGame from "@/components/CommuteGame";
import LapGame from "@/components/LapGame";
import trips from "@/content/commute.json";
import { getLapTimes } from "@/lib/content";
import { preview } from "@/lib/preview";

export const metadata = preview({
    title: "Play",
    description: "Two small games: guess the faster way across Bengaluru, and set a lap time.",
    path: "play/",
});

export default function PlayPage() {
    return (
        <main id="main" className="page">
            <BackLink parent={{ href: "/about/", label: "about" }} />
            <h1>Play</h1>
            <section className="section" id="commute" aria-labelledby="h-commute">
                <h2 id="h-commute">Metro or cab?</h2>
                <p>Six trips across Bengaluru in the morning rush. Pick the quicker way.</p>
                <CommuteGame />
                <details className="commute-how">
                    <summary>Where the times come from</summary>
                    <p>
                        Metro and bus times are from my <a href="https://github.com/HiteshPranav267/blr-transit-sim">transit simulator</a>, door to door with walking and waiting, on today&apos;s lines and timetable. Cabs and autos use the road distance at {trips.cab.kmh} km/h, the morning rush-hour speed in{" "}
                        <a href="https://www.tomtom.com/traffic-index/city/bengaluru">TomTom&apos;s 2025 index</a>, plus {trips.cab.wait} minutes to get one, which is my guess. They are estimates, so your actual trip will differ.
                    </p>
                    <p>
                        Bus and road data: <a href="https://github.com/Vonter/bmtc-gtfs">unofficial BMTC GTFS</a> by Vivek Matthew (<a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a>). Metro lines: <a href="https://github.com/geohacker/namma-metro">namma-metro</a> by Sajjad Anwar (MIT).
                    </p>
                </details>
            </section>
            <section className="section" id="lap" aria-labelledby="h-lap">
                <h2 id="h-lap">One more lap</h2>
                <LapGame times={getLapTimes()} />
            </section>
            <p className="meta">
                There is a bigger game too: <a href="https://hiteshpranav267.github.io/blr-transit-sim/game/">Yellow Line Control</a>. Or go <Link href="/about/">back to About</Link>.
            </p>
        </main>
    );
}
