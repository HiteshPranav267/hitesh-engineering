"use client";

import { useBrowserValue } from "@/lib/browser";
import { EGG_GROUPS, EGGS, foundEggs } from "@/lib/eggs";
import Medal from "./Medal";

export default function BadgeWall() {
    const have = useBrowserValue(["eggfound", "storagechange", "storage"], () => foundEggs().join(), "").split(",");
    return (
        <>
            <p className="log-count">
                {EGGS.filter((e) => have.includes(e.id)).length} of {EGGS.length} found.
            </p>
            {(Object.keys(EGG_GROUPS) as (keyof typeof EGG_GROUPS)[]).map((g) => (
                <section key={g} className="section" aria-labelledby={`b-${g}`}>
                    <h2 id={`b-${g}`}>{EGG_GROUPS[g]}</h2>
                    <ul className="badge-wall">
                        {EGGS.filter((e) => e.group === g).map((e) => {
                            const got = have.includes(e.id);
                            return (
                                <li key={e.id}>
                                    <Medal egg={e} got={got} />
                                    {got ? <p>{e.name}</p> : <p className="meta">{e.hint}</p>}
                                </li>
                            );
                        })}
                    </ul>
                </section>
            ))}
        </>
    );
}
