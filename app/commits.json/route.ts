import { getRepos } from "@/lib/content";

export const dynamic = "force-static";

/** Recent commits, for `git log` in the terminal. */
export function GET() {
    return Response.json(getRepos().map((r) => ({ repo: r.name, url: r.url, commits: r.commits ?? [] })));
}
