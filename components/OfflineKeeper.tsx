"use client";

import { useEffect } from "react";
import { keepFresh, watchInstall } from "@/lib/offline";

/** Mounted once in the layout: catches the browser's install offer and keeps saved notes up to date. */
export default function OfflineKeeper() {
    useEffect(() => {
        const off = watchInstall();
        const t = setTimeout(() => keepFresh().catch(() => {}), 4000); // after the page has settled
        return () => {
            off();
            clearTimeout(t);
        };
    }, []);
    return null;
}
