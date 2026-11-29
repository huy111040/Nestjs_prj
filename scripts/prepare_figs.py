"""Prepare diagram PNGs for Word embedding.

Prefers the high-density renders (diagrams redrawn with 3x font/spacing so the PNG has
enough pixels for print), falls back to the 1x render. Then composes the transparent
image onto white — Word would otherwise show it on a dark background.
"""

import json
from pathlib import Path

from PIL import Image

ROOT = Path(r"D:\CNTT\NestJs Project")
TARGET_DPI = 300
MAX_WIDTH_CM = 15.5

HI = ROOT / "_tmp_assets" / "final_png_hi"
LO = ROOT / "_tmp_assets" / "final_png"
CH1_EXTRA = {
    # chapter-1 figures authored for this report; scaled here because they cannot be
    # re-rendered from a redraw file
    "hinh_1_1.png": 3,
    "hinh_1_2.png": 3,
}
CH1_SRC = ROOT / "_tmp_assets" / "ch1_diagrams"

OUT = ROOT / "_tmp_assets" / "figs"
OUT.mkdir(parents=True, exist_ok=True)

SOURCES = {}
for p in sorted(HI.glob("*.png")):
    SOURCES[p.name] = p
for p in sorted(LO.glob("*.png")):
    SOURCES.setdefault(p.name, p)
for p in sorted(CH1_SRC.glob("*.png")):
    SOURCES[p.name] = p

# Figures kept in their original mermaid layout: they already measure above the
# 7.5 pt legibility threshold, so a redraw would only add work.
ORIGINAL = ROOT / "_tmp_assets" / "diagrams_print"
KEPT_ORIGINALS = {
    "diagram_02.png",  # class diagram: header + line items
    "diagram_07.png",  # state: requisition
    "diagram_08.png",  # state: delivery
    "diagram_09.png",  # state: return
    "diagram_10.png",  # state: sale
}
for p in sorted(ORIGINAL.glob("diagram_*.png")):
    if p.name in KEPT_ORIGINALS:
        SOURCES[p.name] = p

records = []
for name, path in sorted(SOURCES.items()):
    im = Image.open(path).convert("RGBA")
    bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
    flat = Image.alpha_composite(bg, im).convert("RGB")

    scale = CH1_EXTRA.get(name, 1)
    if scale != 1:
        flat = flat.resize(
            (round(flat.width * scale), round(flat.height * scale)), Image.LANCZOS
        )

    dpi = flat.width / (MAX_WIDTH_CM / 2.54)
    if dpi > TARGET_DPI * 1.05:
        ratio = TARGET_DPI / dpi
        flat = flat.resize(
            (max(round(flat.width * ratio), 1), max(round(flat.height * ratio), 1)),
            Image.LANCZOS,
        )
        dpi = flat.width / (MAX_WIDTH_CM / 2.54)

    target = OUT / name
    flat.save(target, "PNG", optimize=True)
    records.append(
        {
            "name": name,
            "src": str(path.relative_to(ROOT)),
            "px": [flat.width, flat.height],
            "dpi_at_page_width": round(dpi),
            "aspect": round(flat.height / flat.width, 3),
            "kb": round(target.stat().st_size / 1024, 1),
        }
    )

(OUT.parent / "figs.json").write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8")
total = sum(r["kb"] for r in records) / 1024
for r in records:
    print(f"{r['name']:26s} {str(r['px']):16s} {r['dpi_at_page_width']:4d}dpi {r['kb']:7.1f}KB")
print(f"\n{len(records)} figures, {total:.2f} MB total")