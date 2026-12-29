import Link from "next/link";
import BackLink from "@/components/BackLink";
import LibraryList from "@/components/LibraryList";
import { getLibrary } from "@/lib/content";
import { preview } from "@/lib/preview";

export const metadata = preview({
    title: "Library",
    description: "Notes, slides, question banks, code and study sites for ECE at PES University.",
    path: "library/",
});

export default function LibraryPage() {
    const items = getLibrary();
    return (
        <main id="main" className="page">
            <BackLink />
            <h1>Library</h1>
            <p className="meta" style={{ marginTop: "0.6rem" }}>
                Every note, slide deck, question bank, code repository and study site in one list — mine and other people&apos;s. Handwritten notes open in the{" "}
                <Link href="/notes/">reader</Link>.
            </p>
            <LibraryList items={items} />
        </main>
    );
}
