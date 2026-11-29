"""Measure only the redrawn (final) diagrams, ready for inclusion."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from measure_diagram import measure  # noqa: E402

ROOT = Path(r"D:\CNTT\NestJs Project")
FINAL = ROOT / "_tmp_mermaid" / "final"

results = []
for p in sorted(FINAL.glob("*.txt")):
    if p.name == "SPEC.md":
        continue
    try:
        rec = measure(p.read_text(encoding="utf-8"), p.stem, "portrait")
    except Exception as e:  # noqa: BLE001
        rec = {"label": p.stem, "error": repr(e), "readable": False}
        print("ERR", p.stem, e)
    else:
        flag = "OK " if rec["readable"] else "BAD"
        print(
            f"{flag} {p.stem:24s} viewBox={str(rec['viewBox']):<20s} "
            f"{rec['width_cm']:5.1f}x{rec['height_cm']:5.1f}cm font_min={rec['font_min_pt']:5.2f}pt"
        )
    results.append(rec)

(ROOT / "_tmp_assets" / "final_measure.json").write_text(
    json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8"
)
bad = [r for r in results if not r.get("readable")]
print(f"\n{len(bad)}/{len(results)} not readable")