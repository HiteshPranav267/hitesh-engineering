import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { getProfile } from "@/lib/content";
import { SITE_URL } from "@/lib/site";

interface Preview {
    /** Page title. Leave out for the home page. */
    title?: string;
    description: string;
    /** Site path, e.g. "notes/dsp/". */
    path: string;
    /** File name in public/previews without .jpg (see scripts/previews.mjs). */
    card?: string;
}

/** Page metadata, including what WhatsApp, LinkedIn and others show for a shared link. */
export function preview({ title, description, path: page, card }: Preview): Metadata {
    const name = getProfile().short_name;
    const file = card && fs.existsSync(path.join(process.cwd(), "public/previews", `${card}.jpg`)) ? card : "site";
    const images = [{ url: `${SITE_URL}/previews/${file}.jpg`, width: 1200, height: 630, alt: title ?? name }];
    return {
        title: title ?? { absolute: name },
        description,
        openGraph: { title: title ?? name, description, url: `${SITE_URL}/${page}`, siteName: name, type: "website", images },
        twitter: { card: "summary_large_image", title: title ?? name, description, images },
    };
}
