"""Extract mermaid blocks from the chapter-2 markdown and render each to PNG via Kroki.

Writes:
  _tmp_assets/diagrams/diagram_NN.png
  _tmp_assets/diagrams/manifest.json   (source md line, heading context, caption guess, size)
"""
import json
import re
import sys
import time
import urllib.request
from pathlib import Path

SRC = Path(r"D:\CNTT\NestJs Project\docs\chuong-2-phan-tich-thiet-ke.md")
OUT_DIR = Path(r"D:\CNTT\NestJs Project\_tmp_assets\diagrams")
OUT_DIR.mkdir(parents=True, exist_ok=True)

text = SRC.read_text(encoding="utf-8")
lines = text.split("\n")

blocks = []
i = 0
while i < len(lines):
    if lines[i].strip() == "```mermaid":
        start = i
        j = i + 1
        buf = []
        while j < len(lines) and not lines[j].strip().startswith("```"):
            buf.append(lines[j])
            j += 1
        blocks.append({"line": start + 1, "code": "\n".join(buf)})
        i = j + 1
        continue
    i += 1

# attach the nearest heading above for context
for b in blocks:
    ln = b["line"] - 2
    while ln >= 0 and not re.match(r"^#{1,4} ", lines[ln]):
        ln -= 1
    b["heading"] = lines[ln].lstrip("# ").strip() if ln >= 0 else ""


def render(code: str) -> tuple[bytes, str]:
    data = code.encode("utf-8")
    for attempt in range(4):
        try:
            req = urllib.request.Request(
                "https://kroki.io/mermaid/png",
                data=data,
                headers={"Content-Type": "text/plain"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=60) as r:
                if r.status == 200:
                    return r.read(), ""
                return b"", f"HTTP {r.status}"
        except Exception as e:  # noqa: BLE001
            last = repr(e)
            time.sleep(1.5 * (attempt + 1))
    return b"", last


manifest = []
from PIL import Image  # noqa: E402
import io  # noqa: E402

for idx, b in enumerate(blocks, start=1):
    png, err = render(b["code"])
    rec = {
        "n": idx,
        "md_line": b["line"],
        "heading": b["heading"],
        "kind": b["code"].strip().split("\n")[0].strip(),
        "ok": bool(png),
        "error": err,
    }
    if png:
        path = OUT_DIR / f"diagram_{idx:02d}.png"
        path.write_bytes(png)
        im = Image.open(io.BytesIO(png))
        rec["size"] = im.size
        # non-white pixel ratio + unique colours => blank diagram detector
        g = im.convert("L")
        hist = g.histogram()
        total = sum(hist)
        white = sum(hist[250:])
        rec["ink_ratio"] = round(1 - white / total, 4)
        rec["colors"] = len(im.convert("RGB").getcolors(maxcolors=200000) or [])
        rec["bytes"] = len(png)
    manifest.append(rec)
    print(json.dumps(rec, ensure_ascii=False))

(OUT_DIR / "manifest.json").write_text(
    json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
)
print(f"\nTOTAL {len(blocks)} blocks, ok={sum(1 for m in manifest if m['ok'])}")