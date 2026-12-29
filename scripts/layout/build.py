"""Turn a finished SKY130 layout into the small JSON file the layout viewer draws.

Usage
  scripts/notes/.venv/Scripts/python scripts/layout/build.py RUN/final reducer OUT.json

Reads   final/klayout_gds/<top>.klayout.gds   shapes of every cell, and the wires
        final/def/<top>.def                   cell names, positions, and what is wired to what
Writes  OUT.json, all lengths in units of 5 nm:
  size    [w, h]
  layers  layer names, bottom to top
  cells   per cell type: { name, w, h, r: per layer, flat [x0,y0,x1,y1,...] }
  inst    flat [cell, x, y, orientation, block, ...]; orientation 0 N, 1 FS, 2 S, 3 FN
  names   instance names, in the same order
  wires   per layer, flat [x0,y0,x1,y1,...]
  blocks  ids, in the order `inst` refers to them

A block is worked out from the netlist for mod3329's two-stage Barrett reducer: which
registers feed a gate decides which step of the sum it belongs to.
"""

import json
import re
import struct
import sys
from collections import defaultdict
from pathlib import Path

GRID = 5  # database units are 1 nm
LAYERS = [
    ("nwell", (64, 20)), ("diffusion", (65, 20)), ("poly", (66, 20)), ("local", (67, 20)),
    ("met1", (68, 20)), ("met2", (69, 20)), ("met3", (70, 20)), ("met4", (71, 20)), ("met5", (72, 20)),
]
INDEX = {num: i for i, (_, num) in enumerate(LAYERS)}
OUTLINE = (81, 4)  # marks the area of a standard cell
OUTPUTS = {"X", "Y", "Q", "Q_N", "COUT", "SUM", "HI", "LO"}
BLOCKS = ["input", "step1", "pipe", "step2", "output", "valid", "clock", "buffers", "support"]


def read_gds(path: Path):
    """{cell: [(layer, points)]}, plus [(child, x, y, mirrored, angle)] per cell."""
    data, at = path.read_bytes(), 0
    shapes, refs, name, el = defaultdict(list), defaultdict(list), None, None
    while at < len(data):
        size, kind = struct.unpack_from(">HB", data, at)
        if size == 0:
            break
        body = data[at + 4 : at + size]
        at += size
        if kind == 0x06:
            name = body.rstrip(b"\0").decode()
            shapes[name], refs[name]
        elif kind in (0x08, 0x09, 0x0A, 0x0B, 0x0C, 0x2D):
            el = {"kind": kind, "width": 0, "end": 0, "mirror": False, "angle": 0.0}
        elif el is None:
            continue
        elif kind == 0x0D:
            el["layer"] = struct.unpack(">h", body)[0]
        elif kind in (0x0E, 0x2E):
            el["type"] = struct.unpack(">h", body)[0]
        elif kind == 0x0F:
            el["width"] = struct.unpack(">i", body)[0]
        elif kind == 0x21:
            el["end"] = struct.unpack(">h", body)[0]
        elif kind == 0x12:
            el["ref"] = body.rstrip(b"\0").decode()
        elif kind == 0x1A:
            el["mirror"] = bool(body[0] & 0x80)
        elif kind == 0x1C:
            v = int.from_bytes(body, "big")
            el["angle"] = (v & ((1 << 56) - 1)) / 2**56 * 16.0 ** (((v >> 56) & 0x7F) - 64)
        elif kind == 0x10:
            n = struct.unpack(f">{len(body) // 4}i", body)
            el["xy"] = list(zip(n[::2], n[1::2]))
        elif kind == 0x11:
            if el["kind"] in (0x08, 0x2D):
                shapes[name].append(((el["layer"], el["type"]), el["xy"]))
            elif el["kind"] == 0x09:
                for poly in path_boxes(el):
                    shapes[name].append(((el["layer"], el["type"]), poly))
            elif el["kind"] == 0x0A:
                refs[name].append((el["ref"], *el["xy"][0], el["mirror"], el["angle"]))
            elif el["kind"] == 0x0B:
                raise SystemExit("cell arrays are not handled")
            el = None
    return shapes, refs


def path_boxes(el):
    h, pts = el["width"] // 2, el["xy"]
    for i, ((x0, y0), (x1, y1)) in enumerate(zip(pts, pts[1:])):
        a = h if el["end"] == 2 or i > 0 else 0
        b = h if el["end"] == 2 or i < len(pts) - 2 else 0
        if x0 == x1:
            if y0 > y1:
                a, b, y0, y1 = b, a, y1, y0
            yield [(x0 - h, y0 - a), (x0 + h, y0 - a), (x0 + h, y1 + b), (x0 - h, y1 + b)]
        elif y0 == y1:
            if x0 > x1:
                a, b, x0, x1 = b, a, x1, x0
            yield [(x0 - a, y0 - h), (x1 + b, y0 - h), (x1 + b, y0 + h), (x0 - a, y0 + h)]
        else:
            raise SystemExit("a path is not horizontal or vertical")


def boxes(poly):
    """Cut a polygon with only horizontal and vertical edges into boxes."""
    edges = []
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
        if x0 == x1 and y0 != y1:
            edges.append((x0, min(y0, y1), max(y0, y1)))
        elif x0 != x1 and y0 != y1:
            raise SystemExit("a polygon has a slanted edge")
    ys, out, open_ = sorted({y for e in edges for y in e[1:]}), [], {}
    for lo, hi in zip(ys, ys[1:]):
        xs = sorted(x for x, a, b in edges if a <= lo and b >= hi)
        now = {}
        for pair in zip(xs[::2], xs[1::2]):
            now[pair] = open_.pop(pair, lo)
        out += [(x0, y0, x1, lo) for (x0, x1), y0 in open_.items()]
        open_ = now
    return out + [(x0, y0, x1, ys[-1]) for (x0, x1), y0 in open_.items()]


def read_def(path: Path):
    text = path.read_text()
    size = tuple(map(int, re.search(r"DIEAREA \( 0 0 \) \( (\d+) (\d+) \)", text).groups()))
    parts = text[text.index("\nCOMPONENTS") : text.index("\nEND COMPONENTS")]
    comps = {
        m[1]: (m[2], int(m[3]), int(m[4]), m[5])
        for m in re.finditer(r"- (\S+) (\S+) .*?(?:PLACED|FIXED) \( (\d+) (\d+) \) (\w+)", parts)
    }
    nets = {}
    for entry in re.split(r"\n\s+- ", text[text.index("\nNETS") : text.index("\nEND NETS")])[1:]:
        head = re.split(r"\+", entry, maxsplit=1)[0]
        nets[head.split()[0]] = re.findall(r"\( (\S+) (\S+) \)", head)
    return size, comps, nets


def find_blocks(comps, nets):
    """Instance -> block, by following the wires between registers."""
    driver, inputs, sinks = {}, defaultdict(list), defaultdict(list)
    for net, pins in nets.items():
        if net in ("VPWR", "VGND"):
            continue
        for inst, pin in pins:
            if inst != "PIN" and pin in OUTPUTS:
                driver[net] = inst
        for inst, pin in pins:
            if inst != "PIN" and pin not in OUTPUTS:
                inputs[inst].append((net, pin))
                sinks[net].append(inst)
    is_reg = lambda i: "__df" in comps[i][0]
    regs = [i for i in comps if is_reg(i)]

    def sources(net, seen):
        """Registers and chip pins that a net depends on, through gates only."""
        if net in seen:
            return set()
        seen.add(net)
        d = driver.get(net)
        if d is None:
            return {f"pin:{net}"}
        if is_reg(d):
            return {d}
        return set().union(set(), *(sources(n, seen) for n, _ in inputs[d]))

    feeds = {r: sources(next(n for n, p in inputs[r] if p == "D"), set()) for r in regs}
    block = {}
    for r, f in feeds.items():
        if "pin:rst" in f:
            block[r] = "valid"
        elif f and all(s.startswith("pin:x[") for s in f):
            block[r] = "input"
    for want, frm in (("pipe", "input"), ("output", "pipe")):
        for r, f in feeds.items():
            if r not in block and f and all(block.get(s) == frm for s in f):
                block[r] = want
    for i, (cell, *_) in comps.items():
        if i in block:
            continue
        kind = cell.split("__")[1]
        nets_out = [n for n, d in driver.items() if d == i]
        if kind.startswith(("decap", "fill", "tap")):
            block[i] = "support"
            continue
        if i.startswith(("clkbuf", "clkload")) or any("clk" in n for n in nets_out):
            block[i] = "clock"
            continue
        if kind.startswith(("clkdlybuf", "dlygate", "dlymetal")) or i.startswith(("hold", "input", "output", "ANTENNA", "fanout", "max_")):
            block[i] = "buffers"
            continue
        frm = {("valid" if s in ("pin:rst", "pin:in_valid") else "input" if s.startswith("pin:") else block.get(s)) for n, _ in inputs[i] for s in sources(n, set())}
        block[i] = {frozenset({"input"}): "step1", frozenset({"pipe"}): "step2"}.get(frozenset(frm)) or ("valid" if "valid" in frm else "?" + "+".join(sorted(map(str, frm))))
    return block, regs


def main():
    final, top, out = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
    shapes, refs = read_gds(final / "klayout_gds" / f"{top}.klayout.gds")
    size, comps, nets = read_def(final / "def" / f"{top}.def")
    block, regs = find_blocks(comps, nets)
    bad = sorted({b for b in block.values() if b not in BLOCKS})
    if bad:
        raise SystemExit(f"cells without a block: {bad}")

    snap = lambda v: round(v / GRID)
    kinds = sorted({c[0] for c in comps.values()})
    vias = [r for r in refs[top] if r[0] not in kinds]
    placed = {r for r in refs[top] if r[0] in kinds}

    cells = []
    for k in kinds:
        (x0, y0, x1, y1), = [(min(p[0] for p in xy), min(p[1] for p in xy), max(p[0] for p in xy), max(p[1] for p in xy)) for lay, xy in shapes[k] if lay == OUTLINE]
        assert (x0, y0) == (0, 0), k
        r = [[] for _ in LAYERS]
        for lay, xy in shapes[k]:
            if lay in INDEX:
                for b in boxes(xy):
                    r[INDEX[lay]] += map(snap, b)
        cells.append({"name": k.split("__")[1], "w": snap(x1), "h": snap(y1), "r": r})

    wires = [set() for _ in LAYERS]
    def add(name, dx, dy):
        for lay, xy in shapes[name]:
            if lay in INDEX:
                for b in boxes([(x + dx, y + dy) for x, y in xy]):
                    wires[INDEX[lay]].add(tuple(map(snap, b)))
    add(top, 0, 0)
    for name, x, y, mirror, angle in vias:
        assert not mirror and not angle and not refs[name], name
        add(name, x, y)

    turn = {"N": 0, "FS": 1, "S": 2, "FN": 3}
    names = sorted(comps, key=lambda i: (BLOCKS.index(block[i]), i))
    inst = []
    for i in names:
        cell, x, y, o = comps[i]
        c = kinds.index(cell)
        w, h = cells[c]["w"] * GRID, cells[c]["h"] * GRID
        origin = {"N": (x, y, False, 0), "FS": (x, y + h, True, 0), "S": (x + w, y + h, False, 180), "FN": (x + w, y, True, 180)}[o]
        assert (cell, *origin) in placed, f"{i}: the DEF and the GDS disagree"
        inst += [c, snap(x), snap(y), turn[o], BLOCKS.index(block[i])]
    assert len(placed) == len(comps)

    doc = {
        "size": [snap(size[0]), snap(size[1])], "layers": [n for n, _ in LAYERS], "cells": cells,
        "inst": inst, "names": names, "wires": [[v for b in sorted(w) for v in b] for w in wires], "blocks": BLOCKS,
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(doc, separators=(",", ":")), encoding="utf8", newline="\n")
    print(out, out.stat().st_size // 1024, "KB")
    for b in BLOCKS:
        mine = [i for i in names if block[i] == b]
        area = sum(cells[kinds.index(comps[i][0])]["w"] * cells[kinds.index(comps[i][0])]["h"] for i in mine) * GRID * GRID / 1e6
        print(f"{b:8} {len(mine):5} cells {area:8.0f} um2  {sum(i in regs for i in mine)} registers")


main()
