"use client";

import { useEffect, useMemo } from "react";
import { safeStorage, setStorage, useBrowserValue } from "@/lib/browser";

/** Live weather in Bengaluru from Open-Meteo (free, no key, CC BY 4.0). */
const URL =
    "https://api.open-meteo.com/v1/forecast?latitude=12.97&longitude=77.59&current=temperature_2m,weather_code,cloud_cover&daily=sunrise,sunset&timezone=Asia%2FKolkata&forecast_days=1";
const KEY = "weather";
const FRESH = 15 * 60_000; // their readings change every 15 minutes
const STALE = 3 * 3_600_000; // after this, showing it would be wrong

export interface Weather {
    at: number;
    temp: number;
    code: number;
    cloud: number;
    /** Minutes after midnight, IST. */
    sunrise: number;
    sunset: number;
}

const minutes = (iso: string) => Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16));

function parse(raw: string | null): Weather | null {
    try {
        const w = JSON.parse(raw ?? "null") as Weather | null;
        return w && [w.at, w.temp, w.code, w.cloud, w.sunrise, w.sunset].every(Number.isFinite) && Date.now() - w.at < STALE ? w : null;
    } catch {
        return null;
    }
}

async function refresh() {
    if (Date.now() - (parse(safeStorage("local", KEY))?.at ?? 0) < FRESH) return;
    try {
        const res = await fetch(URL, { signal: AbortSignal.timeout(10_000) });
        const { current, daily } = await res.json();
        const w: Weather = { at: Date.now(), temp: Math.round(current.temperature_2m), code: current.weather_code, cloud: current.cloud_cover, sunrise: minutes(daily.sunrise[0]), sunset: minutes(daily.sunset[0]) };
        if (parse(JSON.stringify(w))) setStorage("local", KEY, JSON.stringify(w));
    } catch {} // offline or down: the window falls back to the clock
}

export function useWeather(): Weather | null {
    useEffect(() => {
        refresh();
        const id = setInterval(() => document.visibilityState === "visible" && refresh(), FRESH);
        return () => clearInterval(id);
    }, []);
    const raw = useBrowserValue(["storagechange"], () => (parse(safeStorage("local", KEY)) ? safeStorage("local", KEY) : null), null);
    return useMemo(() => parse(raw), [raw]);
}

/** WMO weather codes, as Open-Meteo sends them. */
export const isRain = (code: number) => (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
export const isStorm = (code: number) => code >= 95;
export const isFog = (code: number) => code === 45 || code === 48;

export function describe(code: number): string {
    if (isStorm(code)) return "thunderstorm";
    if (code === 65 || code === 67 || code === 82) return "heavy rain";
    if (code === 61 || code === 80 || code === 66) return "light rain";
    if (code === 63 || code === 81) return "rain";
    if (code >= 51 && code <= 57) return "drizzle";
    if (isFog(code)) return "fog";
    return ["clear", "mostly clear", "partly cloudy", "overcast"][code] ?? "clouds";
}

/** The sky outside at `now` (minutes after midnight). Without weather, 6 to 6 is day. */
export function skyAt(now: number, w: Weather | null): "day" | "sunset" | "night" {
    const [up, down] = w ? [w.sunrise, w.sunset] : [360, 1080];
    if (Math.abs(now - up) <= 25 || (now >= down - 35 && now <= down + 20)) return "sunset";
    return now > up && now < down ? "day" : "night";
}

/** How far through its cycle the moon is: 0 new, 0.5 full. */
export const moonPhase = (d = new Date()) => (((d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86_400_000 / 29.530588) % 1 + 1) % 1;
