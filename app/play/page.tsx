import Link from "next/link";
import BackLink from "@/components/BackLink";
import CommuteGame from "@/components/CommuteGame";
import LapGame from "@/components/LapGame";
import trips from "@/content/commute.json";
import { getLapTimes } from "@/lib/content";
import { preview } from "@/lib/preview";

export const metadata = preview({
    title: "Play",
    description: "Three small games: guess the faster or cheaper way across Bengaluru, set a lap time, and wire up logic gates.",
    path: "play/",
});

export default function PlayPage() {
    return (
        <main id="main" className="page">
            <BackLink parent={{ href: "/about/", label: "about" }} />
            <h1>Play</h1>
            <section className="section" id="commute" aria-labelledby="h-commute">
                <h2 id="h-commute">Metro or cab?</h2>
                <p>Six trips across Bengaluru. Guess the quicker way in the morning rush, or the cheaper way for three people.</p>
                <CommuteGame />
                <details className="commute-how">
                    <summary>Where the times and prices come from</summary>
                    <p>
                        Metro and bus times are from my <a href="https://github.com/HiteshPranav267/blr-transit-sim">transit simulator</a>, door to door with walking and waiting, on today&apos;s lines and timetable. Cabs and autos use the road distance at {trips.cab.kmh} km/h, the morning rush-hour speed in{" "}
                        <a href="https://www.tomtom.com/traffic-index/city/bengaluru">TomTom&apos;s 2025 index</a>, plus {trips.cab.wait} minutes to get one, which is my guess. They are estimates, so your actual trip will differ.
                    </p>
                    <p>
                        Prices are for three people between two metro stations. Tickets go by the{" "}
                        <a href="https://www.goodreturns.in/news/bengaluru-namma-metro-fare-hike-update-bmrcl-keeps-5-increase-on-hold-amid-public-protest-bangalore-1488065.html">2025 fares</a>, ₹10 to ₹90, which <a href="https://www.thenewsminute.com/karnataka/karnatakabengaluru-metro-fare-hike-capped-at-71-what-does-it-mean">count stations</a> instead of distance, with no smart card discount. The auto is on the meter at the{" "}
                        <a href="https://thesouthfirst.com/karnataka/auto-fares-revised-in-bengaluru-effective-from-august-1/">August 2025 rates</a>, ₹36 for the first 2 km and ₹18 for each km after, with no waiting charge. App fares are usually higher.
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
            <section className="section" id="logic" aria-labelledby="h-logic">
                <h2 id="h-logic">Logic puzzles</h2>
                <p>Eleven circuits to wire up, from one AND gate to a full adder made only of NANDs.</p>
                <Link className="tool-button" href="/play/logic/">
                    Open the puzzles
                </Link>
            </section>
            <p className="meta">
                There is a bigger game too: <a href="https://hiteshpranav267.github.io/blr-transit-sim/game/">Yellow Line Control</a>. Playing around earns <Link href="/badges/">badges</Link>.
            </p>
        </main>
    );
}
