import BackLink from "@/components/BackLink";
import ExamPlanner from "@/components/ExamPlanner";
import ProgressLog from "@/components/ProgressLog";
import { getTopicIndex } from "@/lib/content";
import { preview } from "@/lib/preview";

export const metadata = preview({
    title: "Learning log",
    description: "Tick off topics as you study, and see how many a day you need before an exam.",
    path: "log/",
    card: "notes",
});

export default function LogPage() {
    const subjects = getTopicIndex();
    return (
        <main id="main" className="page">
            <BackLink />
            <h1>Learning log</h1>
            <p className="lede">Studying from these notes? Tick topics off as you finish them, here or next to the pages, and see how much is left.</p>
            <p className="meta">Your ticks and exam dates are saved in this browser only. No account, and nobody else sees them.</p>
            <ExamPlanner subjects={subjects} />
            <ProgressLog subjects={subjects} />
        </main>
    );
}
