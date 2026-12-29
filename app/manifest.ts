import type { MetadataRoute } from "next";
import { BASE } from "@/lib/site";

export const dynamic = "force-static";

/** Lets the notes be installed as an app. */
export default function manifest(): MetadataRoute.Manifest {
    return {
        name: "ECE notes by Hitesh",
        short_name: "ECE notes",
        description: "Handwritten ECE notes that also work offline.",
        id: `${BASE}/`,
        start_url: `${BASE}/notes/`,
        scope: `${BASE}/`,
        display: "standalone",
        background_color: "#fbf8f1",
        theme_color: "#fbf8f1",
        icons: [
            { src: `${BASE}/icons/192.png`, sizes: "192x192", type: "image/png" },
            { src: `${BASE}/icons/512.png`, sizes: "512x512", type: "image/png" },
            { src: `${BASE}/icons/512-mask.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
    };
}
