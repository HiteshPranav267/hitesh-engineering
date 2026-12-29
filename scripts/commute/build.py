"""Work out the trips for the commute game with blr-transit-sim.

Usage   python scripts/commute/build.py PATH/TO/blr-transit-sim
Writes  content/commute.json: trips between two places with the minutes for metro, bus and cab,
        and the metro lines for the small map. Needs that repo's Python packages.

Bus and metro: the simulator's door-to-door time today, middle value for leaving 8:30 to 9:30 am.
  "metro" is the quickest trip that uses the metro, with a bus or a walk to reach it if needed.
  "bus" uses BMTC only.
  Trips on airport buses are left out: the simulator keeps those at timetable speed, which is
  too fast for rush hour.
Cab or auto: road distance at TomTom's 2025 morning rush-hour speed for Bengaluru, plus the wait.
"""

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

used = {n for t in chosen for n in (t["from"], t["to"])}
size = lambda p: [round(p[0] / 100), round(-p[1] / 100)]
doc = {
    "cab": {"kmh": CAB_KMH, "wait": CAB_WAIT},
    "places": {n: size(p) for n, p in zip(names, xy) if n in used},
    "lines": [{"name": l.name, "colour": l.colour, "path": [size(p) for p in LineString(l.path).simplify(150).coords]} for l in lines],
    "trips": chosen,
}
out = Path("content/commute.json")
out.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8", newline="\n")
print(out, out.stat().st_size, "bytes,", {k: sum(t["best"] == k for t in chosen) for k in WANT})
