import BackLink from "@/components/BackLink";
import LogicLab from "@/components/LogicLab";
import { preview } from "@/lib/preview";

export const metadata = preview({
    title: "Logic puzzles",
    description: "Wire up gates to match a truth table. Starts with one AND gate, ends with something nasty.",
    path: "play/logic/",
});

export default function LogicPage() {
    return (
        <main id="main" className="page">
            <BackLink parent={{ href: "/play/", label: "the games" }} />
            <h1>Logic puzzles</h1>
            <p className="lede">Wire up gates until your circuit matches the table.</p>
            <LogicLab />
        </main>
    );
}
