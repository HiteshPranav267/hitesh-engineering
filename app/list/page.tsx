import Link from "next/link";
import ProjectEntry from "@/components/ProjectEntry";
import { formatRange, getExperience, getProfile, projectsByGroup } from "@/lib/content";
import { preview } from "@/lib/preview";

export const metadata = preview({ description: getProfile().status, path: "list/" });

export default function Home() {
    const profile = getProfile();
    const rtl = projectsByGroup("rtl");
    const tools = projectsByGroup("tools");
    const ml = projectsByGroup("ml");
    const experience = getExperience().filter((e) => e.calendar !== "none");
    return (
        <main id="main" className="page">
            <h1>{profile.short_name}</h1>
            <p className="lede">{profile.status}</p>
            <Link className="room-link meta" href="/">
                Back to the room →
            </Link>

            <section className="section" aria-labelledby="h-rtl">
                <h2 id="h-rtl">RTL design &amp; verification</h2>
                <ul className="entries">
                    {rtl.map((p) => (
                        <ProjectEntry key={p.slug} p={p} />
                    ))}
                </ul>
            </section>

            <section className="section" aria-labelledby="h-tools">
                <h2 id="h-tools">Hardware tools</h2>
                <ul className="entries">
                    {tools.map((p) => (
                        <ProjectEntry key={p.slug} p={p} />
                    ))}
                </ul>
            </section>

            <section className="section" aria-labelledby="h-ml">
                <h2 id="h-ml">ML &amp; signals</h2>
                <ul className="entries compact">
                    {ml.map((p) => (
                        <ProjectEntry key={p.slug} p={p} compact />
                    ))}
                </ul>
            </section>

            <section className="section" aria-labelledby="h-exp">
                <h2 id="h-exp">Experience</h2>
                <ul className="entries compact">
                    {experience.map((e) => (
                        <li key={e.id}>
                            <div className="entry-head">
                                <span className="entry-title">
                                    {e.role}, {e.org}
                                </span>
                                <span className="meta">{formatRange(e)}</span>
                            </div>
                        </li>
                    ))}
                </ul>
                <p className="meta" style={{ marginTop: "0.8rem" }}>
                    <Link href="/experience/">Full timeline</Link> · <Link href="/cv/">CV</Link> · <Link href="/notes/">Handwritten notes</Link> · <Link href="/library/">Library</Link> · <Link href="/offline/">Notes offline</Link> · <Link href="/play/">Games</Link> ·{" "}
                    <Link href="/badges/">Badges</Link>
                </p>
            </section>
        </main>
    );
}
