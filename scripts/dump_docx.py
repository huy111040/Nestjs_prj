"""Dump a DOCX file's paragraphs (style + text) and tables summary for inspection."""
import sys
from docx import Document
from docx.table import Table
from docx.text.paragraph import Paragraph


def iter_block_items(parent):
    from docx.oxml.ns import qn
    body = parent.element.body
    for child in body.iterchildren():
        if child.tag == qn('w:p'):
            yield Paragraph(child, parent)
        elif child.tag == qn('w:tbl'):
            yield Table(child, parent)


path = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else None
doc = Document(path)
lines = []
pi = 0
ti = 0
for block in iter_block_items(doc):
    if isinstance(block, Paragraph):
        pi += 1
        txt = block.text
        style = block.style.name if block.style is not None else ''
        lines.append(f"[P{pi}|{style}] {txt}")
    else:
        ti += 1
        rows = len(block.rows)
        cols = len(block.columns)
        lines.append(f"=== TABLE {ti} ({rows}x{cols}) ===")
        for r in block.rows[:6]:
            cells = [c.text.replace('\n', ' / ')[:80] for c in r.cells]
            lines.append("  | " + " | ".join(cells))
        if rows > 6:
            lines.append(f"  ... ({rows - 6} more rows)")
        lines.append("=== END TABLE ===")

text = "\n".join(lines)
if out:
    with open(out, 'w', encoding='utf-8') as f:
        f.write(text)
    print(f"wrote {len(lines)} lines to {out}")
else:
    print(text)
