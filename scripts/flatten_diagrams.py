"""Flatten diagram PNGs onto white, upscale to a print-friendly density, and report sizes."""
import json
from pathlib import Path

from PIL import Image

SRC = Path(r"D:\CNTT\NestJs Project\_tmp_assets\diagrams")
OUT = Path(r"D:\CNTT\NestJs Project\_tmp_assets\diagrams_print")
OUT.mkdir(parents=True, exist_ok=True)

# 1 inch at ~72 dpi of mermaid output; target ~200 dpi so text stays crisp when scaled to 15.5 cm
SCALE = 2.0

records = []
for p in sorted(SRC.glob("diagram_*.png")):
    im = Image.open(p).convert("RGBA")
    bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
    flat = Image.alpha_composite(bg, im).convert("RGB")
    if SCALE != 1.0:
        flat = flat.resize(
            (round(flat.width * SCALE), round(flat.height * SCALE)),
            Image.LANCZOS,
        )
    target = OUT / p.name
    flat.save(target, "PNG", optimize=True)
    # width in cm if rendered at 15.5 cm wide (A4 minus 3+2 left/right margins)
    aspect = flat.height / flat.width
    records.append(
        {
            "name": p.name,
            "px": [flat.width, flat.height],
            "aspect": round(aspect, 3),
            "cm_at_15_5": round(15.5 * aspect, 2),
            "kb": round(target.stat().st_size / 1024, 1),
        }
    )
    print(records[-1])

(OUT.parent / "diagrams_print.json").write_text(
    json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8"
)
print("done", len(records))