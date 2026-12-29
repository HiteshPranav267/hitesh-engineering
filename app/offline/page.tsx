import BackLink from "@/components/BackLink";
import OfflineList from "@/components/OfflineList";
import { getNotes, getNoteSizes } from "@/lib/content";
import { offlineFiles } from "@/lib/offline-files";
import { preview } from "@/lib/preview";

export const metadata = preview({
    title: "Notes, offline",
    description: "Save ECE notes to your phone or laptop and read them with no internet. Free, no login.",
    path: "offline/",
    card: "notes",
});

export default function OfflinePage() {
    const bytes = getNoteSizes();
    return (
        <main id="main" className="page">
            <BackLink parent={{ href: "/notes/", label: "notes" }} />
            <h1>Notes, offline</h1>
            <p className="lede">Save a subject on your phone or laptop and it opens with no internet: on the metro, in the basement lab, outside the exam hall.</p>
            <OfflineList subjects={getNotes().map((s) => ({ slug: s.slug, title: s.name ?? s.subject, year: s.year, files: offlineFiles(s.slug, s.files, bytes) }))} />
            <section className="section" aria-labelledby="h-how">
                <h2 id="h-how">How it works</h2>
                <ul>
                    <li>Saved notes stay in this browser. With no internet, open this site as usual, at the same address.</li>
                    <li>The learning log, your exam plan and the games work offline too.</li>
                    <li>On an iPhone, tap Share, then Add to Home Screen, and save the notes from there. Safari clears sites you haven&apos;t opened for a week, but not home screen apps.</li>
                    <li>If you opened this from WhatsApp or Instagram, open it in Chrome or Safari first.</li>
                    <li>Want the plain PDF instead? Every unit has a Download button in the reader.</li>
                </ul>
            </section>
        </main>
    );
}
