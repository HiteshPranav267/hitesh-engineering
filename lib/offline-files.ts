import type { NoteFile } from "@/lib/content";

/** What lib/offline.ts needs to know about a PDF. Kept apart so pages can build the list on the server. */
export interface OfflineFile {
    stem: string;
    slug: string;
    pdf: string;
    revised: string;
    bytes: number;
}

export const offlineFiles = (slug: string, files: Pick<NoteFile, "stem" | "pdf" | "revised">[], bytes: Record<string, number>): OfflineFile[] =>
    files.map(({ stem, pdf, revised }) => ({ stem, slug, pdf, revised, bytes: bytes[stem] ?? 0 }));
