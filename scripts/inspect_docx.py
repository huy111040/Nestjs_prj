"""Inspect detailed formatting of DOCX: sections, styles, paragraph props, runs, images, tables."""
import sys, zipfile, re
from docx import Document
from docx.shared import Pt

path = sys.argv[1]
doc = Document(path)

print("=== SECTIONS ===")
for i, s in enumerate(doc.sections):
    print(f"Section {i}: page {s.page_width}x{s.page_height} margins L{s.left_margin} R{s.right_margin} T{s.top_margin} B{s.bottom_margin} "
          f"orient={s.orientation} start={s.start_type}")
    print("  header linked:", s.header.is_linked_to_previous, "footer linked:", s.footer.is_linked_to_previous)
    for p in s.header.paragraphs:
        print("   HEADER:", repr(p.text[:80]), p.style.name, p.alignment)
    for p in s.footer.paragraphs:
        print("   FOOTER:", repr(p.text[:80]), p.style.name, p.alignment,
              "runs:", [(r.text[:20], r.font.name, r.font.size.pt if r.font.size else None) for r in p.runs])

print("\n=== STYLES (paragraph) ===")
for st in doc.styles:
    try:
        if st.type is not None and st.type == 1:
            f = st.font
            pf = st.paragraph_format
            print(f"  {st.name!r}: base={st.base_style.name if st.base_style else None} font={f.name} size={f.size.pt if f.size else None} bold={f.bold} italic={f.italic} "
                  f"align={pf.alignment} first={pf.first_line_indent} left={pf.left_indent} space_before={pf.space_before} space_after={pf.space_after} line={pf.line_spacing}")
    except Exception as e:
        print("  err", st.name, e)

print("\n=== DEFAULT STYLES DOC defaults ===")
try:
    styles_el = doc.styles.element
    dd = styles_el.find('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}docDefaults')
    print(dd.xml[:2000] if dd is not None else "none")
except Exception as e:
    print("err", e)

print("\n=== PARAGRAPHS (first 140) ===")
for i, p in enumerate(doc.paragraphs[:140]):
    pf = p.paragraph_format
    info = []
    for r in p.runs[:6]:
        info.append((r.text[:25], r.font.name, r.font.size.pt if r.font.size else None, r.bold, r.italic))
    print(f"[{i}] style={p.style.name!r} align={p.alignment} first={pf.first_line_indent} left={pf.left_indent} "
          f"before={pf.space_before} after={pf.space_after} line={pf.line_spacing} text={p.text[:60]!r}")
    print(f"      runs={info}")

print("\n=== IMAGES ===")
with zipfile.ZipFile(path) as z:
    for n in z.namelist():
        if n.startswith('word/media/'):
            print(" ", n, z.getinfo(n).file_size)
    print("  parts:", [n for n in z.namelist() if n.startswith('word/') and n.endswith('.xml')][:40])

print("\n=== TABLES ===")
for ti, t in enumerate(doc.tables):
    print(f"Table {ti}: style={t.style.name if t.style else None} rows={len(t.rows)} cols={len(t.columns)} align={t.alignment}")
    try:
        print("   tblPr:", re.sub(r'\s+', ' ', t._tbl.tblPr.xml)[:800])
    except Exception as e:
        print("   err", e)
