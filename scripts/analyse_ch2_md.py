"""Analyse chapter-2 markdown: list every pipe table with context, and every non-mermaid fence."""
import re
from pathlib import Path

MD = Path(r"D:\CNTT\NestJs Project\docs\chuong-2-phan-tich-thiet-ke.md")
lines = MD.read_text(encoding="utf-8").split("\n")

# ---- block scan ----
blocks = []  # (kind, start_line, end_line, payload)
i = 0
while i < len(lines):
    ln = lines[i]
    if ln.strip().startswith("```"):
        fence = ln.strip()
        j = i + 1
        while j < len(lines) and not lines[j].strip().startswith("```"):
            j += 1
        lang = fence[3:].strip()
        blocks.append((f"fence:{lang or 'plain'}", i + 1, j + 1, lines[i + 1:j]))
        i = j + 1
        continue
    if "|" in ln and i + 1 < len(lines) and re.match(r"^\s*\|?[\s:|-]+\|", lines[i + 1] or "") and re.match(r"^\s*\|", ln):
        # pipe table: header at i, separator at i+1
        j = i + 2
        while j < len(lines) and lines[j].strip().startswith("|"):
            j += 1
        blocks.append(("table", i + 1, j, lines[i:j]))
        i = j
        continue
    i += 1

# context for tables
print("=== TABLES ===")
tn = 0
for (kind, s, e, payload) in blocks:
    if kind != "table":
        continue
    tn += 1
    # nearest heading above
    k = s - 2
    while k >= 0 and not re.match(r"^#{1,4} ", lines[k]):
        k -= 1
    heading = lines[k].lstrip("# ").strip() if k >= 0 else ""
    # nearest non-empty, non-table line above (skip table/fence payloads)
    k2 = s - 2
    prev = ""
    while k2 >= 0:
        t = lines[k2].strip()
        if t and not t.startswith("|"):
            prev = t
            break
        k2 -= 1
    hdr = [c.strip() for c in payload[0].strip().strip("|").split("|")]
    print(f"T{tn:02d} mdline={s} rows={len(payload)-2} cols={len(hdr)}")
    print(f"    heading={heading!r}")
    print(f"    prev={prev[:120]!r}")
    print(f"    header={hdr}")

print("\n=== NON-MERMAID FENCES ===")
fn = 0
for (kind, s, e, payload) in blocks:
    if not kind.startswith("fence") or kind == "fence:mermaid":
        continue
    fn += 1
    print(f"F{fn:02d} {kind} mdline={s} lines={len(payload)}")
    print("    " + " / ".join(p[:80] for p in payload[:3]))

print("\ncounts: tables=%d fences_other=%d" % (
    sum(1 for b in blocks if b[0] == "table"),
    sum(1 for b in blocks if b[0].startswith("fence") and b[0] != "fence:mermaid"),
))

# blockquotes
print("\n=== BLOCKQUOTES ===")
for idx, ln in enumerate(lines, 1):
    if ln.strip().startswith(">"):
        print(idx, ln[:140])