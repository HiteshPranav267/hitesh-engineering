import Link from "next/link";
import BackLink from "@/components/BackLink";
import ContinueReading from "@/components/ContinueReading";
import NotesSearch from "@/components/NotesSearch";
import StudyTimer from "@/components/eggs/StudyTimer";
import { getNotes } from "@/lib/content";
import { preview } from "@/lib/preview";
import { asset } from "@/lib/site";

const all = getNotes();

export const metadata = preview({
    title: "Handwritten notes",
    description: `${all.reduce((n, s) => n + s.pages, 0).toLocaleString("en")} pages of ECE notes across ${all.length} subjects, searchable by topic. Save them to read offline.`,
    path: "notes/",
    card: "notes",
});

const YEARS: Record<number, string> = { 1: "First year", 2: "Second year", 3: "Third year", 4: "Fourth year" };

export default function NotesPage() {
    const subjects = all;
    const years = [...new Set(subjects.map((s) => s.year))].sort();
    const total = subjects.reduce((n, s) => n + s.pages, 0);
    return (
        <main id="main" className="page">
            <BackLink />
            <h1>Handwritten notes</h1>
            <p className="meta" style={{ marginTop: "0.6rem" }}>
                {subjects.length} subjects · {total.toLocaleString("en")} pages · <Link href="/library/">Library: slides, question banks, PYQs and more</Link>
            </p>
            <p className="meta">
                <Link href="/log/">Learning log: tick off topics as you study, and plan for an exam</Link>
            </p>
            <aside className="offline-banner">
                <p>
                    <strong>These work offline.</strong> Save a subject to your phone and read it with no internet.
                </p>
                <Link className="tool-button" href="/offline/">
                    Save notes offline
                </Link>
            </aside>
            <ContinueReading subjects={all.map((s) => ({ slug: s.slug, subject: s.name ?? s.subject, units: s.files.map(({ stem, unit, pages }) => ({ stem, unit, pages })) }))} />
            <p className="meta">
                <span className="dept dept-SH" />
                S&amp;H <span className="dept dept-ECE" style={{ marginLeft: "0.8rem" }} />
                ECE <span className="dept dept-CSE" style={{ marginLeft: "0.8rem" }} />
                CSE
            </p>
            <NotesSearch />
            <StudyTimer />
            {years.map((y) => (
                <section key={y} className="shelf-year" aria-labelledby={`y${y}`}>
                    <h2 id={`y${y}`}>{YEARS[y]}</h2>
                    <ul className="subject-list">
                        {subjects
                            .filter((s) => s.year === y)
                            .map((s) => (
                                <li key={s.slug}>
                                    <img src={asset(s.cover)} alt="" width={52} height={70} loading="lazy" />
                                    <div>
                                        <Link className="entry-title" href={`/notes/${s.slug}/`}>
                                            {s.subject}
                                        </Link>
                                        <div className="meta">
                                            <span className={`dept dept-${s.department.replace("&", "")}`} />
                                            {s.department}
                                            {s.semester ? ` · Semester ${s.semester}` : ""} · {s.files.length} {s.files.length === 1 ? "unit" : "units"}
                                        </div>
                                    </div>
                                    <span className="meta">
                                        {s.pages} pp.
                                    </span>
                                </li>
                            ))}
                    </ul>
                </section>
            ))}
        </main>
    );
}
