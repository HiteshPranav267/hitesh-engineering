import BackLink from "@/components/BackLink";
import BadgeWall from "@/components/eggs/BadgeWall";
import { preview } from "@/lib/preview";

export const metadata = preview({
    title: "Badges",
    description: "Things to find in the room, the games and the notes.",
    path: "badges/",
});

export default function BadgesPage() {
    return (
        <main id="main" className="page">
            <BackLink />
            <h1>Badges</h1>
            <p className="lede">Hidden around the site. The ones you haven&apos;t found yet come with a hint.</p>
            <p className="meta">Kept in this browser only.</p>
            <BadgeWall />
        </main>
    );
}
