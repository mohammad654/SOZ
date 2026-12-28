#!/usr/bin/env python3
"""Rebuild go-live/COVERAGE.md from the controllers and app.routes.ts.

Keeps the tested/phase/result columns of the rows that already exist, so a later
phase only fills in what it proved. Run from the repository root:
    python3 -I go-live/coverage-gen.py
"""
import re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "go-live" / "COVERAGE.md"

def endpoints():
    rows = []
    for f in sorted((ROOT / "backend/src/main/java").rglob("*Controller.java")):
        text = f.read_text(encoding="utf-8")
        m = re.search(r'@RequestMapping\(\s*"([^"]*)"', text)
        base = m.group(1) if m else ""
        for mm in re.finditer(
                r'@(Get|Post|Put|Patch|Delete)Mapping\(\s*(?:(?:value|path)\s*=\s*)?"([^"]*)"', text):
            rows.append((mm.group(1).upper(), base + mm.group(2), f.stem))
        for mm in re.finditer(r'@(Get|Post|Put|Patch|Delete)Mapping(?:\(\s*\))?\s*\n', text):
            rows.append((mm.group(1).upper(), base, f.stem))
    seen, out = set(), []
    for r in rows:
        if r[:2] in seen:
            continue
        seen.add(r[:2])
        out.append(r)
    return sorted(out, key=lambda r: (r[1], r[0]))

def routes():
    """Walk app.routes.ts by brace depth so child paths get their parent prefix."""
    text = (ROOT / "frontend/src/app/app.routes.ts").read_text(encoding="utf-8")
    out, stack, depth = [], [], 0
    for line in text.splitlines():
        p = re.search(r"path:\s*'([^']*)'", line)
        if p is not None:
            while stack and stack[-1][1] >= depth:
                stack.pop()
            stack.append((p.group(1), depth))
            full = "/".join(s for s, _ in stack if s)
            if full and "**" not in full:
                out.append("/" + full)
        depth += line.count("[") + line.count("{") - line.count("]") - line.count("}")
    return sorted(dict.fromkeys(out))

def old_cells():
    """tested | phase | result of the rows already in the file, keyed by the first cell."""
    kept = {}
    if OUT.exists():
        for line in OUT.read_text(encoding="utf-8").splitlines():
            cells = [c.strip() for c in line.split("|")[1:-1]]
            if len(cells) == 5 and cells[0] not in ("What", "---"):
                kept[cells[0]] = cells[2:]
    return kept

def table(title, rows, kept):
    lines = [f"## {title}", "",
             "| What | Where | Tested | Phase | Result |",
             "| --- | --- | --- | --- | --- |"]
    for what, where in rows:
        c = kept.get(what, ["no", "", ""])
        lines.append(f"| {what} | {where} | {c[0]} | {c[1]} | {c[2]} |")
    return lines + [""]

def main():
    kept = old_cells()
    eps = [(f"`{v} {p}`", c) for v, p, c in endpoints()]
    rts = [(f"`{r}`", "app.routes.ts") for r in routes()]
    body = ["# Soz go-live coverage", "",
            "One row per endpoint and per route. Every phase fills in `Tested`, `Phase` and",
            "`Result`. At the end of the run no row may be empty. Rebuild the rows with",
            "`python3 -I go-live/coverage-gen.py`; it keeps the three filled-in columns.", "",
            f"Endpoints: {len(eps)}. Routes: {len(rts)}.", ""]
    body += table("API endpoints", eps, kept)
    body += table("Frontend routes", rts, kept)
    OUT.write_text("\n".join(body) + "\n", encoding="utf-8")
    print(f"{OUT}: {len(eps)} endpoints, {len(rts)} routes")

if __name__ == "__main__":
    main()
