"""Build note metadata and cover images from private/notes/.

Inputs
  private/notes/**/*.pdf      handwritten note PDFs (one per unit)
  private/notes/_seed.yaml    subject / year / semester / department / title per PDF
  content/notes.yaml          previous output; hand-edited `topics`, `name`, `credit`,
                              `semester` and `unit` values are carried over on rebuild

Outputs
  content/notes.yaml                         one entry per subject (committed)
  public/notes-covers/<subject>.jpg          first-page cover, 360 px wide (committed)

Usage
  scripts/notes/.venv/Scripts/python scripts/notes/build.py [--only SUBJECT_SLUG]
"""

from __future__ import annotations

import argparse
import datetime as dt
import re
import subprocess
import sys
from pathlib import Path

import pymupdf
import pyvips
import yaml

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "private" / "notes"
SEED = SRC / "_seed.yaml"
OUT_YAML = ROOT / "content" / "notes.yaml"
COVERS = ROOT / "public" / "notes-covers"
COVER_W = 360
DEPT_ORDER = {"S&H": 0, "ECE": 1, "CSE": 2}


def slugify(s: str) -> str:
    s = s.lower().replace("&", " and ")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def git_revised_dates() -> dict[str, str]:
    """Last add/modify date per note PDF, across the pre-flatten path too (one git call)."""
    prefixes = ("public/notes/", "hitesh-engineering/public/notes/")
    try:
        out = subprocess.run(
            ["git", "log", "--diff-filter=AM", "--name-only", "--format=@%cs", "--", *prefixes],
            cwd=ROOT, capture_output=True, text=True, check=True,
        ).stdout
    except (subprocess.CalledProcessError, FileNotFoundError):
        return {}
    dates: dict[str, str] = {}
    current = ""
    for line in out.splitlines():
        if line.startswith("@"):
            current = line[1:]
        elif line:
            for p in prefixes:
                if line.startswith(p):
                    dates.setdefault(line[len(p):], current)  # log is newest first
    return dates


REVISED: dict[str, str] = {}


def revised(pdf_rel: str, src_file: Path) -> str:
    """Last commit date of the deployed copy in public/notes, else file mtime."""
    return REVISED.get(pdf_rel) or dt.date.fromtimestamp(src_file.stat().st_mtime).isoformat()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", help="rebuild one subject slug")
    args = ap.parse_args()
    REVISED.update(git_revised_dates())

    seed = {e["path"]: e for e in yaml.safe_load(SEED.read_text(encoding="utf-8"))["files"]}
    previous = {}
    if OUT_YAML.exists():
        for s in (yaml.safe_load(OUT_YAML.read_text(encoding="utf-8")) or {}).get("subjects", []):
            previous[s["slug"]] = s

    pdfs = sorted(p for p in SRC.rglob("*.pdf"))
    by_subject: dict[str, dict] = {}
    for p in pdfs:
        rel = p.relative_to(SRC).as_posix()
        meta = seed.get(rel)
        if meta is None:
            print(f"skip (no seed entry): {rel}", file=sys.stderr)
            continue
        slug = slugify(meta["subject"])
        s = by_subject.setdefault(slug, {
            "slug": slug, "subject": meta["subject"], "year": int(meta["year"]),
            "semester": meta.get("semester"), "department": meta["department"], "files": [],
        })
        doc = pymupdf.open(p)
        stem = p.stem
        prev_files = {f["stem"]: f for f in previous.get(slug, {}).get("files", [])}
        prev = prev_files.get(stem, {})
        s["files"].append({
            "stem": stem,
            "unit": prev.get("unit") or meta["title"],
            "pdf": rel,
            "pages": doc.page_count,
            "revised": revised(rel, p),
            **({"credit": prev["credit"]} if prev.get("credit") else {}),
            "topics": prev.get("topics", []),
        })
        doc.close()

    subjects = []
    for slug, s in by_subject.items():
        prev = previous.get(slug, {})
        if prev.get("semester") is not None:
            s["semester"] = prev["semester"]
        if prev.get("name"):
            s = {"slug": s["slug"], "subject": s["subject"], "name": prev["name"], **s}
        s["files"].sort(key=lambda f: f["pdf"])
        s["pages"] = sum(f["pages"] for f in s["files"])
        s["cover"] = f"notes-covers/{slug}.jpg"
        subjects.append(s)
    subjects.sort(key=lambda s: (s["year"], s["semester"] or 9, DEPT_ORDER.get(s["department"], 9), s["subject"]))

    COVERS.mkdir(parents=True, exist_ok=True)
    for s in subjects:
        if args.only and s["slug"] != args.only:
            continue
        first = s["files"][0]
        doc = pymupdf.open(SRC / first["pdf"])
        page = doc[0]
        pix = page.get_pixmap(matrix=pymupdf.Matrix(COVER_W / page.rect.width, COVER_W / page.rect.width), alpha=False)
        pyvips.Image.new_from_memory(pix.samples, pix.width, pix.height, pix.n, "uchar").jpegsave(
            str(COVERS / f"{s['slug']}.jpg"), Q=78, strip=True)

    OUT_YAML.parent.mkdir(parents=True, exist_ok=True)
    header = (
        "# Generated by scripts/notes/build.py from private/notes/.\n"
        "# Safe to hand-edit: subjects[].name, subjects[].semester, files[].unit, files[].credit, files[].topics\n"
        "# (topics: - name: Fourier series\n#            page: 22). Rebuilds keep those edits.\n"
    )
    OUT_YAML.write_text(header + yaml.safe_dump({"subjects": subjects}, sort_keys=False, allow_unicode=True), encoding="utf-8")
    print(f"{len(subjects)} subjects, {sum(s['pages'] for s in subjects)} pages -> {OUT_YAML.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
