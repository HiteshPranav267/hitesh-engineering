import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import BackLink from "@/components/BackLink";
import NotesReader from "@/components/NotesReader";
import StudyTimer from "@/components/eggs/StudyTimer";
import { getNotes } from "@/lib/content";
import { preview } from "@/lib/preview";

export const dynamicParams = false;

export function generateStaticParams() {
    return getNotes().map((s) => ({ subject: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ subject: string }> }): Promise<Metadata> {
    const { subject } = await params;
    const s = getNotes().find((x) => x.slug === subject);
    if (!s) return { title: "Notes" };
    return preview({
        title: `${s.name ?? s.subject} notes`,
        description: `${s.pages} pages in ${s.files.length} ${s.files.length === 1 ? "PDF" : "PDFs"}, with a topic index. Year ${s.year}, ECE at PES University.`,
        path: `notes/${s.slug}/`,
        card: `notes-${s.slug}`,
    });
}

export default async function SubjectPage({ params }: { params: Promise<{ subject: string }> }) {
    const { subject } = await params;
    const s = getNotes().find((x) => x.slug === subject);
    if (!s) notFound();
    const revised = s.files.map((f) => f.revised).sort().at(-1);
    return (
        <main id="main" className="page">
            <BackLink parent={{ href: "/notes/", label: "notes" }} />
            <StudyTimer />
            <div>
                <p className="meta">
                    <Link href="/notes/">Notes</Link> · Year {s.year}
                    {s.semester ? `, semester ${s.semester}` : ""} · {s.department}
                </p>
                <h1 style={{ marginTop: "0.4rem" }}>{s.subject}</h1>
                <p className="meta">
                    {s.name && `${s.name} · `}
                    {s.pages} handwritten pages · last revised {revised}
                </p>
            </div>
            <NotesReader files={s.files} />
        </main>
    );
}
