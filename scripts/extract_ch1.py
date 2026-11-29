"""Extract chapter 1 DOCX into a structured JSON model (paragraphs with runs, tables fully)."""
import json
import re
import sys
from pathlib import Path

from docx import Document
from docx.oxml.ns import qn
from docx.table import Table
from docx.text.paragraph import Paragraph

SRC = Path(r"D:\CNTT\NestJs Project\docs\Chuong_1_Co_so_ly_thuyet_NestJS.docx")
OUT = Path(r"D:\CNTT\NestJs Project\_tmp_assets\ch1_model.json")


def iter_blocks(doc):
    body = doc.element.body
    for child in body.iterchildren():
        if child.tag == qn("w:p"):
            yield Paragraph(child, doc)
        elif child.tag == qn("w:tbl"):
            yield Table(child, doc)


def run_info(r):
    return {
        "t": r.text,
        "b": bool(r.bold),
        "i": bool(r.italic),
        "mono": (r.font.name or "").lower() in ("consolas", "courier new", "courier"),
        "sz": r.font.size.pt if r.font.size else None,
    }


doc = Document(SRC)
blocks = []
para_no = 0
for blk in iter_blocks(doc):
    if isinstance(blk, Paragraph):
        text = blk.text
        runs = [run_info(r) for r in blk.runs]
        # drop empty runs
        runs = [r for r in runs if r["t"] != ""]
        maxsz = max([r["sz"] or 0 for r in runs], default=0)
        has_img = "w:drawing" in blk._p.xml
        blocks.append(
            {
                "type": "image" if has_img and not text.strip() else "p",
                "align": str(blk.alignment),
                "text": text,
                "runs": [r for r in runs if r["t"]],
                "max_sz": maxsz,
                "all_bold": all(r["b"] for r in runs) if runs else False,
                "mono": all(r["mono"] for r in runs) if runs else False,
                "breaks": blk._p.xml.count("<w:br/>"),
            }
        )
        para_no += 1
    else:
        rows = []
        for row in blk.rows:
            cells = [c.text.replace("\n", " ").strip() for c in row.cells]
            rows.append(cells)
        blocks.append({"type": "table", "rows": rows, "style": blk.style.name if blk.style else None})

OUT.write_text(json.dumps(blocks, ensure_ascii=False, indent=1), encoding="utf-8")

print("blocks:", len(blocks))
for i, b in enumerate(blocks):
    if b["type"] == "table":
        print(i, "TABLE", len(b["rows"]), "x", len(b["rows"][0]) if b["rows"] else 0, b["rows"][0][:2])
    elif b["type"] == "image":
        print(i, "IMAGE paragraph")
print("\n--- paragraphs with mono or multi-br (code candidates) ---")
for i, b in enumerate(blocks):
    if b["type"] == "p" and (b["mono"] or b["breaks"] > 0):
        print(i, "mono=%s br=%d sz=%s" % (b["mono"], b["breaks"], b["max_sz"]), repr(b["text"][:100]))
print("\n--- captions ---")
for i, b in enumerate(blocks):
    if b["type"] == "p" and re.match(r"^(Bảng|Hình)\s*\d", b["text"]):
        print(i, repr(b["text"]))