"""Batch-measure diagram sources for print legibility (portrait page area)."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from measure_diagram import measure  # noqa: E402

ROOT = Path(r"D:\CNTT\NestJs Project")
TARGETS = []

for p in sorted((ROOT / "_tmp_mermaid" / "blocks").glob("block_*.txt")):
    TARGETS.append((p, p.stem))
for p in sorted((ROOT / "_tmp_mermaid" / "blocks").glob("ch1_*.txt")):
    TARGETS.append((p, "ch1_" + p.stem.replace("ch1_", "")))
for p in sorted((ROOT / "_tmp_mermaid" / "final").glob("*.txt")):
    TARGETS.append((p, "final/" + p.stem))

results = []
for path, label in TARGETS:
    try:
        rec = measure(path.read_text(encoding="utf-8"), label, "portrait")
    except Exception as e:  # noqa: BLE001
        rec = {"label": label, "src": str(path.relative_to(ROOT)), "error": repr(e), "readable": False}
        print("ERR", label, e)
    else:
        rec["src"] = str(path.relative_to(ROOT))
        flag = "OK " if rec["readable"] else "BAD"
        print(
            f"{flag} {label:26s} viewBox={str(rec['viewBox']):<20s} "
            f"{rec['width_cm']:5.1f}x{rec['height_cm']:5.1f}cm "
            f"font_min={rec['font_min_pt']:5.2f}pt"
        )
    results.append(rec)

(ROOT / "_tmp_assets" / "diagram_measure.json").write_text(
    json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8"
)
bad = [r for r in results if not r.get("readable")]
print(f"\n{len(bad)}/{len(results)} need redesign:")
for r in bad:
    print("  -", r["label"])