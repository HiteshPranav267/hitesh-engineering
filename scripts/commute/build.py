"""Work out the trips for the commute game with blr-transit-sim.

Usage   python scripts/commute/build.py PATH/TO/blr-transit-sim
Writes  content/commute.json: trips between two places with the minutes for metro, bus and cab,
        and the metro lines for the small map. Needs that repo's Python packages.

Bus and metro: the simulator's door-to-door time today, middle value for leaving 8:30 to 9:30 am.
  "metro" is the quickest trip that uses the metro, with a bus or a walk to reach it if needed.
  "bus" uses BMTC only.
  Trips on airport buses are left out: the simulator keeps those at timetable speed, which is
  too fast for rush hour.
Prices: three people between two metro stations. Three tickets, or one auto on the meter at the August 2025 rates.
  Tickets use the February 2025 slabs, where every station passed counts as 1 km whatever the real
  distance. The 5% rise announced for February 2026 was put on hold.
  Buses are left out: no full list of their November 2026 fares was found.
Cab or auto: road distance at TomTom's 2025 morning rush-hour speed for Bengaluru, plus the wait.
"""

import heapq
import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(sys.argv[1]) / "src"))
import numpy as np  # noqa: E402
from blrsim.geo import to_xy  # noqa: E402
from blrsim.network import STARTS, build  # noqa: E402
from blrsim.roads import graph  # noqa: E402
from blrsim.scenario import load, places  # noqa: E402
from scipy.sparse.csgraph import dijkstra  # noqa: E402
from shapely.geometry import LineString  # noqa: E402

CAB_KMH, CAB_WAIT = 14.6, 8
MARGIN = 5  # minutes between metro and cab, so the answer doesn't hang on a rounding error
WANT = {"metro": 24, "cab": 24}
SLABS = [(2, 10), (4, 20), (6, 30), (8, 40), (10, 50), (15, 60), (20, 70), (25, 80), (1e9, 90)]  # up to this many stations, rupees
AUTO_BASE, AUTO_BASE_KM, AUTO_KM = 36, 2, 18
# The simulator's map data has names from before the lines opened. These are the ones on the station boards.
NOW = {
    "Challegatta": "Challaghatta", "Mailasandra": "Kengeri Bus Terminal", "Bangalore University": "Jnanabharathi",
    "Sir M. Visveshwaraya": "Central College", "Jyothipuram": "Benniganahalli", "Mahadevapura": "Singayyanapalya",
    "Gurudacharpalya": "Garudacharpalya", "Doddanakundi Industrial Area": "Hoodi", "Visvesvaraya Industrial Area": "Seetharampalya",
    "Vydehi Hospital": "Nallurhalli", "ITPL": "Pattandur Agrahara", "Kadugodi": "Kadugodi Tree Park", "BIEC": "Madavara",
    "Jindal": "Chikkabidarakallu", "Hesaraghatta Cross (Nagasandra)": "Nagasandra", "Yeshwanthpur Industry": "Goraguntepalya",
    "Sampige Road": "Mantri Square", "Southend Circle": "South End Circle", "Anjanapura Cross Road": "Konanakunte Cross",
    "Krishna Leela Park": "Doddakallasandra", "Anjanapura Township": "Silk Institute", "HSR Layout": "Bommanahalli",
    "Oxford College": "Hongasandra", "Muneshwara Nagar": "Kudlu Gate", "Chikkabegur": "Singasandra", "Basapura Road": "Hosa Road",
    "Hosa Road": "Beratena Agrahara", "Electronic City-I": "Electronic City", "Electronic City-II": "Konappana Agrahara",
}
MISSING = {("Kadugodi Tree Park", "Whitefield")}  # Hopefarm Channasandra sits between these two
GAP = 12  # rupees between the two, so the answer doesn't hang on a small detour

hubs = places()["hubs"]
names = [n for n in hubs if n != "Airport"]
xy = to_xy([hubs[n] for n in names])
today = load("today")
lines = list(today.lines)
label = {l.id: l.name for l in lines}
nets = {}
nets["both"] = build(today, xy)
today.lines = []
nets["bus"] = build(today, xy)
today.lines, today.bmtc = lines, False
nets["metro"] = build(today, xy)

everyone = range(len(names))
times = {k: n.times(everyone, everyone) for k, n in nets.items()}
_, tree, weights = graph()
at = tree.query(xy)[1]
road = dijkstra(weights, directed=False, indices=at)[:, at] / 1000


def legs(net, i, j):
    """What you ride on the middle trip: [(is metro, name)]."""
    took = sorted((net.journey(i, j, t)[0] or 10**9, t) for t in STARTS)
    return [(kind == "line", label[x] if kind == "line" else f"bus {x.split()[0]}") for (kind, x), *_ in net.journey(i, j, took[len(took) // 2][1])[1]]


def tidy(ride):
    out = []
    for _, name in ride:
        if not out or out[-1] != name:
            out.append(name)
    return out


ticket = lambda stops: next(price for top, price in SLABS if stops <= top)


def station_prices():
    """Three people between any two metro stations: tickets by the fewest stations, or one auto."""
    spot, near = {}, {}
    for l in lines:
        for s in l.stations:
            spot.setdefault(NOW.get(s[0], s[0]), (s[2], s[3]))
        for a, b in zip(l.stations, l.stations[1:]):
            a, b = (NOW.get(x[0], x[0]) for x in (a, b))
            hop = 2 if (a, b) in MISSING or (b, a) in MISSING else 1
            near.setdefault(a, []).append((b, hop, l.name))
            near.setdefault(b, []).append((a, hop, l.name))
    stops = sorted(spot)
    points = np.array([spot[s] for s in stops])
    node = tree.query(points)[1]
    by_road = dijkstra(weights, directed=False, indices=node)[:, node] / 1000
    out = []
    for i, start in enumerate(stops):
        best, ride, todo = {start: 0}, {start: []}, [(0, start)]
        while todo:
            d, s = heapq.heappop(todo)
            if d > best[s]:
                continue
            for n, hop, name in near[s]:
                if d + hop < best.get(n, 1e9):
                    best[n] = d + hop
                    ride[n] = ride[s] if ride[s][-1:] == [name] else [*ride[s], name]
                    heapq.heappush(todo, (d + hop, n))
        for j in range(i + 1, len(stops)):
            end, hops = stops[j], best.get(stops[j])
            drive = (by_road[i, j] + by_road[j, i]) / 2
            if hops is None or not np.isfinite(drive) or hops in dict(SLABS):  # no source says which side an exact edge falls
                continue
            metro, auto = 3 * ticket(hops), AUTO_BASE + max(0, drive - AUTO_BASE_KM) * AUTO_KM
            if abs(metro - auto) >= GAP:
                out.append({"from": start, "to": end, "km": round(float(drive), 1), "stops": hops, "best": "metro" if metro < auto else "cab", "cost": {"metro": metro, "cab": round(float(auto))}, "rides": ride[end]})
    return out, dict(zip(stops, points))


trips = []
for i in everyone:
    for j in everyone:
        if i == j or not np.isfinite(road[i, j]):
            continue
        mixed = legs(nets["both"], i, j)
        by = {"cab": CAB_WAIT + road[i, j] / CAB_KMH * 60}
        rides = {}
        if any(m for m, _ in mixed):
            by["metro"], rides["metro"] = times["both"][i, j], tidy(mixed)
        elif np.isfinite(times["metro"][i, j]):
            by["metro"], rides["metro"] = times["metro"][i, j], tidy(legs(nets["metro"], i, j))
        if np.isfinite(times["bus"][i, j]):
            by["bus"], rides["bus"] = times["bus"][i, j], tidy(legs(nets["bus"], i, j))
        ridden = [name for ride in rides.values() for name in ride]
        if len(rides) < 2 or not all(rides.values()) or len(rides["metro"]) > 4:
            continue
        if any("KIA" in name or (name.startswith("bus") and not any(c.isdigit() for c in name)) for name in ridden):
            continue
        if abs(by["metro"] - by["cab"]) < MARGIN or by["bus"] < min(by["metro"], by["cab"]):
            continue
        trips.append({"from": names[i], "to": names[j], "km": round(road[i, j], 1), "best": min(("metro", "cab"), key=by.get), "minutes": {k: round(v) for k, v in by.items()}, "rides": rides})

random.seed(3329)
random.shuffle(trips)
print({k: sum(t["best"] == k for t in trips) for k in WANT}, "to choose from")
chosen, seen = [], set()
for best, n in WANT.items():
    for t in trips:
        pair = frozenset((t["from"], t["to"]))
        if t["best"] == best and pair not in seen and n:
            chosen.append(t)
            seen.add(pair)
            n -= 1

prices, stations = station_prices()
print("prices:", {k: sum(p["best"] == k for p in prices) for k in WANT}, "to choose from")
random.shuffle(prices)
priced = []
for best in WANT:
    # Half close calls, half anything, and no station more than three times.
    pool = [p for p in prices if p["best"] == best and p["km"] >= 1.5]
    close = [p for p in pool if abs(p["cost"]["metro"] - p["cost"]["cab"]) <= 45]
    calls, n = {}, 0
    for p in [*close[: len(close) // 2], *pool]:
        if n == 24 or p in priced or max(calls.get(p["from"], 0), calls.get(p["to"], 0)) >= 3 or (n >= 12 and p in close[: len(close) // 2]):
            continue
        if n < 12 and p not in close:
            continue
        priced.append(p)
        n += 1
        for s in (p["from"], p["to"]):
            calls[s] = calls.get(s, 0) + 1

used = {n for t in chosen for n in (t["from"], t["to"])}
size = lambda p: [round(p[0] / 100), round(-p[1] / 100)]
doc = {
    "cab": {"kmh": CAB_KMH, "wait": CAB_WAIT},
    "places": {n: size(p) for n, p in zip(names, xy) if n in used},
    "stations": {n: size(p) for n, p in stations.items() if any(n in (p["from"], p["to"]) for p in priced)},
    "lines": [{"name": l.name, "colour": l.colour, "path": [size(p) for p in LineString(l.path).simplify(150).coords]} for l in lines],
    "trips": chosen,
    "prices": priced,
}
out = Path("content/commute.json")
out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8", newline="\n")
print(out, out.stat().st_size, "bytes,", {k: sum(t["best"] == k for t in chosen) for k in WANT})
