import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import YAML from "yaml";
import type { TopicIndexSubject } from "@/lib/topics";

const CONTENT = path.join(process.cwd(), "content");

function readYaml<T>(file: string): T {
    return YAML.parse(fs.readFileSync(path.join(CONTENT, file), "utf8")) as T;
}

export interface Profile {
    name: string;
    short_name: string;
    email: string;
    links: { github: string; linkedin: string; website: string };
    status: string;
    education: { school: string; degree: string; period: string; detail: string; source: string }[];
    coursework: { source: string; items: string[] };
    achievements: { text: string; source: string }[];
    certifications: { text: string; source: string }[];
}

export interface ExperienceEntry {
    id: string;
    role: string;
    org: string;
    link?: string;
    place: string;
    start: string | null;
    end: string | null;
    calendar: "circle" | "mark" | "none";
    lanyard: boolean;
    source: string;
    points: string[];
}

export interface SkillGroup {
    name: string;
    source: string;
    items: string[];
}

export interface Metric {
    value: string;
    label: string;
    source: string;
}

export interface ProjectImage {
    src: string;
    caption: string;
}

/** A chip layout to explore on the project page. The file comes from scripts/layout/build.py. */
export interface ProjectLayout {
    file: string;
    poster: string;
    caption: string;
    blocks: { id: string; name: string; text: string }[];
}

export interface Project {
    slug: string;
    title: string;
    group: "rtl" | "tools" | "ml" | "archive";
    order: number;
    period?: string;
    stack: string[];
    repo: string;
    private_repo?: boolean;
    links: { label: string; url: string }[];
    scope?: string;
    metrics: Metric[];
    sources: string[];
    images: ProjectImage[];
    layout?: ProjectLayout;
    body: string;
}

export interface NoteFile {
    stem: string;
    unit: string;
    pdf: string;
    pages: number;
    revised: string;
    /** Who made the pages that are not mine. */
    credit?: string;
    topics: { name: string; page: number }[];
}

export interface NoteSubject {
    slug: string;
    subject: string;
    /** Full course name, when `subject` is an abbreviation. */
    name?: string;
    year: number;
    semester: number | null;
    department: string;
    files: NoteFile[];
    pages: number;
    cover: string;
}

/** A repo tagged portfolio-* on GitHub, as written by scripts/github-projects.mjs. */
export interface Repo {
    name: string;
    group: "rtl" | "tools" | "software";
    description: string;
    url: string;
    homepage: string | null;
    languages: string[];
    updated: string;
    docs: { label: string; url: string }[];
    /** Newest first. Older copies of github.json do not have it. */
    commits?: { sha: string; date: string; message: string }[];
}

/** A card on the About page, from content/about.yaml. */
export interface AboutCard {
    id: string;
    title: string;
    text: string;
    link?: { label: string; href: string };
    art: "city" | "plane" | "car" | "pokeball" | "notebook" | "note";
    photo?: string;
    photo_alt?: string;
}

/** An approved guestbook note, written by scripts/guestbook.mjs. */
export interface GuestNote {
    id: number;
    text: string;
    name: string;
    login: string | null;
    date: string;
}

export interface LibraryItem {
    title: string;
    subject: string;
    year: number;
    department: string;
    kind: string;
    by: "Hitesh" | "Others";
    link: string | null;
    note?: string;
}

export const getLibrary = () => readYaml<{ items: LibraryItem[] }>("library.yaml").items;
export const getLapTimes = () => readYaml<{ lap: { mine: number | null; driver: number } }>("play.yaml").lap;
export const getAbout = () => readYaml<{ intro: string; cards: AboutCard[] }>("about.yaml");
export const getGuestbook = (): GuestNote[] => JSON.parse(fs.readFileSync(path.join(CONTENT, "guestbook.json"), "utf8"));
export const getProfile = () => readYaml<Profile>("profile.yaml");
export const getExperience = () => readYaml<{ entries: ExperienceEntry[] }>("experience.yaml").entries;
export const getSkills = () => readYaml<{ groups: SkillGroup[] }>("skills.yaml").groups;
export const getRepos = () => (JSON.parse(fs.readFileSync(path.join(CONTENT, "github.json"), "utf8")) as { repos: Repo[] }).repos;
export const getNotes = () => readYaml<{ subjects: NoteSubject[] }>("notes.yaml").subjects;

/** Size of each note PDF in bytes, by its stem. */
export const getNoteSizes = (): Record<string, number> =>
    Object.fromEntries(
        getNotes().flatMap((s) =>
            s.files.map((f): [string, number] => {
                const file = `public/notes/${f.pdf}`;
                return [f.stem, fs.existsSync(/* turbopackIgnore: true */ file) ? fs.statSync(/* turbopackIgnore: true */ file).size : 0];
            }),
        ),
    );

export const GROUP_TITLES: Record<Project["group"], string> = {
    rtl: "RTL design & verification",
    tools: "Hardware tools",
    ml: "ML & signals",
    archive: "Archive",
};

export function getProjects(): Project[] {
    const dir = path.join(CONTENT, "projects");
    return fs
        .readdirSync(dir)
        .filter((f) => f.endsWith(".mdx"))
        .map((f) => {
            const { data, content } = matter(fs.readFileSync(path.join(dir, f), "utf8"));
            return {
                slug: f.replace(/\.mdx$/, ""),
                stack: [],
                repo: "",
                links: [],
                metrics: [],
                sources: [],
                images: [],
                ...data,
                body: content.trim(),
            } as unknown as Project;
        })
        .sort((a, b) => a.order - b.order);
}

/** Subjects, units and topics without the PDF details, for the notes search and the learning log. */
export const getTopicIndex = (): TopicIndexSubject[] =>
    getNotes().map((s) => ({
        slug: s.slug,
        subject: s.subject,
        name: s.name,
        year: s.year,
        pages: s.pages,
        units: s.files.map((f) => ({ stem: f.stem, unit: f.unit, topics: f.topics.map((x): [number, string] => [x.page, x.name]) })),
    }));

export const projectsByGroup = (group: Project["group"]) => getProjects().filter((p) => p.group === group);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatMonth(ym: string | null): string {
    if (!ym) return "";
    if (ym === "present") return "Present";
    const [y, m] = ym.split("-").map(Number);
    return `${MONTHS[m - 1]} ${y}`;
}

/** A timestamp as its date in Bengaluru, e.g. 29 Dec 2026. */
export function formatDay(iso: string): string {
    const [y, m, d] = new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).split("-").map(Number);
    return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function formatRange(e: Pick<ExperienceEntry, "start" | "end">): string {
    const a = formatMonth(e.start);
    const b = formatMonth(e.end);
    return a ? `${a} – ${b}` : b === "Present" ? "Ongoing" : b;
}
