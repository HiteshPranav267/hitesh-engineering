"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EGGS, foundEggs, takeWaiting, type EggId } from "@/lib/eggs";
import Medal from "./Medal";

const SHOW_MS = 5000;

/** A small card in the corner when a badge is earned. Several at once show one after another. */
export default function BadgeToast() {
    const [queue, setQueue] = useState<EggId[]>([]);
    const egg = EGGS.find((e) => e.id === queue[0]);

    useEffect(() => {
        const add = () => {
            const ids = takeWaiting();
            if (ids.length) setQueue((q) => [...q, ...ids]);
        };
        const first = setTimeout(add, 0);
        window.addEventListener("eggfound", add);
        return () => {
            clearTimeout(first);
            window.removeEventListener("eggfound", add);
        };
    }, []);

    useEffect(() => {
        if (!egg) return;
        const t = setTimeout(() => setQueue((q) => q.slice(1)), SHOW_MS);
        return () => clearTimeout(t);
    }, [egg]);

    return (
        <div role="status">
            {egg && (
                <Link key={egg.id} href="/badges/" className="badge-toast" onClick={() => setQueue([])}>
                    <Medal egg={egg} got />
                    <span>
                        <strong>{egg.name}</strong>
                        Badge {foundEggs().length} of {EGGS.length}
                    </span>
                </Link>
            )}
        </div>
    );
}
