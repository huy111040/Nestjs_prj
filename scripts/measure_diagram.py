"""Measure mermaid diagrams: fetch SVG from Kroki and report the real on-page text size.

A figure is drawn on the page scaled to fit BOTH the printable width and height:
    scale = min(print_width_pt / viewBox_w, max_height_pt / viewBox_h)
    on-page font size (pt) = font-size(px) * scale
So a very wide figure is width-bound and a very tall figure is height-bound; either way
what matters is the final font size on paper.

Print areas used by the report (A4 210x297 mm):
    portrait  : 155 mm wide  x 220 mm high   (margins 3-2-2-2 cm)
    landscape : 247 mm wide  x 160 mm high   (for the few very wide figures)
"""

import json
import re
import sys
import time
import urllib.request

PORTRAIT = (15.5 / 2.54 * 72, 22.0 / 2.54 * 72)
LANDSCAPE = (24.7 / 2.54 * 72, 16.0 / 2.54 * 72)
READABLE_PT = 7.5


def _fetch(url_suffix: str, code: str) -> str:
    data = code.encode("utf-8")
    last = ""
    for attempt in range(5):
        try:
            req = urllib.request.Request(
                f"https://kroki.io/mermaid/{url_suffix}",
                data=data,
                headers={
                    "Content-Type": "text/plain",
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) erp-doc-builder/1.0",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=60) as r:
                if r.status == 200:
                    return r.read().decode("utf-8")
                last = f"HTTP {r.status}"
        except Exception as e:  # noqa: BLE001
            last = repr(e)
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(last)


def measure(code: str, label: str = "", area: str = "portrait") -> dict:
    svg = _fetch("svg", code)
    vb = re.search(r'viewBox="([-\d.]+)\s+([-\d.]+)\s+([\d.]+)\s+([\d.]+)"', svg)
    if not vb:
        raise RuntimeError("no viewBox")
    vw, vh = float(vb.group(3)), float(vb.group(4))
    sizes = [float(x) for x in re.findall(r"font-size:\s*([\d.]+)px", svg)]
    if not sizes:
        raise RuntimeError("no font-size in svg")
    max_font, min_font = max(sizes), min(sizes)

    box_w, box_h = LANDSCAPE if area == "landscape" else PORTRAIT
    scale = min(box_w / vw, box_h / vh)
    width_cm = vw * scale / 72 * 2.54
    height_cm = vh * scale / 72 * 2.54
    font_min_pt = min_font * scale
    font_max_pt = max_font * scale
    return {
        "label": label,
        "area": area,
        "viewBox": [round(vw, 1), round(vh, 1)],
        "width_cm": round(width_cm, 2),
        "height_cm": round(height_cm, 2),
        "font_min_pt": round(font_min_pt, 2),
        "font_max_pt": round(font_max_pt, 2),
        "readable": font_min_pt >= READABLE_PT,
        "fill_ratio": round(max(width_cm / (box_w / 72 * 2.54), height_cm / (box_h / 72 * 2.54)), 2),
    }


if __name__ == "__main__":
    path = sys.argv[1]
    label = sys.argv[2] if len(sys.argv) > 2 else path
    area = sys.argv[3] if len(sys.argv) > 3 else "portrait"
    print(json.dumps(measure(open(path, encoding="utf-8").read(), label, area), ensure_ascii=False))