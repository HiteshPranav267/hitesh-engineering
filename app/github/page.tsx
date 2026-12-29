import Link from "next/link";
import BackLink from "@/components/BackLink";
import { formatDay, getProfile, getProjects, getRepos, type Repo } from "@/lib/content";
import { preview } from "@/lib/preview";

export const metadata = preview({
    title: "GitHub projects",
    description: "Chip design, hardware tools and software from my GitHub, latest commit first.",
    path: "github/",
});

const GROUPS: { key: Repo["group"]; title: string }[] = [
    { key: "rtl", title: "RTL design & verification" },
    { key: "tools", title: "Hardware tools" },
    { key: "software", title: "Software" },
];

export default function GithubPage() {
    const repos = getRepos();
    const pages = getProjects().filter((p) => p.group !== "archive");
    return (
        <main id="main" className="page">
            <BackLink />
            <h1>GitHub projects</h1>
            <p className="lede">
                Pulled from <a href={getProfile().links.github}>my GitHub</a>, latest commit first.
            </p>
            {GROUPS.map(({ key, title }) => {
                const list = repos.filter((r) => r.group === key);
                if (!list.length) return null;
                return (
                    <section key={key} className="section" aria-labelledby={`h-${key}`}>
                        <h2 id={`h-${key}`}>{title}</h2>
                        <ul className="entries">
                            {list.map((r) => {
                                const page = pages.find((p) => p.repo === r.url);
                                const links = [
                                    { label: "Code", url: r.url },
                                    ...(r.homepage ? [{ label: "Live page", url: r.homepage }] : []),
                                    ...r.docs,
                                ];
                                return (
                                    <li key={r.name}>
                                        <div className="entry-head">
                                            <span className="entry-title">
                                                {page ? <Link href={`/projects/${page.slug}/`}>{page.title}</Link> : <a href={r.url}>{r.name}</a>}
                                            </span>
                                            <span className="meta">
                                                {r.languages.join(" · ")} · <time dateTime={r.updated}>{formatDay(r.updated)}</time>
                                            </span>
                                        </div>
                                        <p className="scope">{r.description}</p>
                                        <p className="metric-line">
                                            {links.map((l, i) => (
                                                <span key={l.url}>
                                                    {i > 0 && " · "}
                                                    <a href={l.url}>{l.label}</a>
                                                </span>
                                            ))}
                                        </p>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                );
            })}
        </main>
    );
}
