import BackLink from "@/components/BackLink";
import { formatDay, getGuestbook } from "@/lib/content";
import { preview } from "@/lib/preview";
import { SITE_REPO } from "@/lib/site";

export const metadata = preview({ title: "Guestbook", description: "Leave a note on the wall.", path: "guestbook/" });

export default function GuestbookPage() {
    const notes = getGuestbook();
    return (
        <main id="main" className="page">
            <BackLink parent={{ href: "/about/", label: "about" }} />
            <h1>Guestbook</h1>
            <p className="lede">Leave a note on the wall.</p>
            <p>
                <a className="tool-button" href={`${SITE_REPO}/issues/new?template=guestbook.yml`} target="_blank" rel="noopener">
                    Write a note
                </a>
            </p>
            <p className="meta">You need a GitHub account, and the note is public on GitHub as soon as you send it. I read each one before it goes up here.</p>
            {notes.length ? (
                <ul className="wall">
                    {notes.map((n) => (
                        <li key={n.id}>
                            <p>{n.text}</p>
                            <span className="meta">
                                {n.login ? <a href={`https://github.com/${n.login}`}>{n.name}</a> : n.name}, {formatDay(n.date)}
                            </span>
                        </li>
                    ))}
                </ul>
            ) : (
                <p>The wall is empty. The first note could be yours.</p>
            )}
        </main>
    );
}
