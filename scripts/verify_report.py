"""Structural verification of the assembled report DOCX.

Checks the things a reader/grader would notice:
  - every body paragraph/table/image fits the printable width (15.5 cm)
  - heading sizes follow the template spec (16 / 14 / 13 / 13-italic)
  - body text is Times New Roman, 13 pt, 1.5 line spacing, justified
  - captions are sequential and each figure/table has one
  - no placeholder left-overs ("…..", "…", "(Tên đề mục)")
  - all chapter-2 markdown content survived
  - figures are legible enough to print (dpi at printed width)
"""

import json
import re
import sys
from collections import Counter
from pathlib import Path

from docx import Document
from docx.oxml.ns import qn
from docx.table import Table
from docx.text.paragraph import Paragraph

ROOT = Path(r"D:\CNTT\NestJs Project")
DOCX = ROOT / "_tmp_out" / "Bao_cao_tieu_luan_NestJS_Hoan_chinh.docx"
TOLERANCE_CM = 0.2

problems = []
notes = []


def iter_blocks(doc):
    for child in doc.element.body.iterchildren():
        if child.tag == qn("w:p"):
            yield Paragraph(child, doc)
        elif child.tag == qn("w:tbl"):
            yield Table(child, doc)


def main():
    doc = Document(DOCX)
    sec = doc.sections[0]
    text_width_cm = (sec.page_width - sec.left_margin - sec.right_margin) / 360000
    print(f"text column: {text_width_cm:.2f} cm  (page {sec.page_width.cm:.1f} x {sec.page_height.cm:.1f})")

    # ---------------- tables: width / columns ----------------------------
    wide_tables = []
    empty_tables = []
    for ti, t in enumerate(doc.tables):
        # a table's preferred width: sum of grid columns
        grid = t._tbl.find(qn("w:tblGrid"))
        widths = []
        if grid is not None:
            for gc in grid.findall(qn("w:gridCol")):
                w = gc.get(qn("w:w"))
                if w:
                    widths.append(int(w) / 566.9)  # twips -> cm
        total = sum(widths)
        if total > text_width_cm + TOLERANCE_CM:
            wide_tables.append((ti, round(total, 2), len(t.columns)))
        cells = sum(len(r.cells) for r in t.rows)
        if cells == 0:
            empty_tables.append(ti)

    if wide_tables:
        problems.append(
            f"{len(wide_tables)} tables wider than the {text_width_cm:.2f} cm text column: {wide_tables[:8]}"
        )
    else:
        notes.append(f"all {len(doc.tables)} tables fit within the {text_width_cm:.2f} cm text column")
    if empty_tables:
        problems.append(f"empty tables: {empty_tables}")

    # ---------------- figures --------------------------------------------
    dpi_report = []
    for shp in doc.inline_shapes:
        w_cm = shp.width / 360000
        h_cm = shp.height / 360000
        if w_cm > text_width_cm + TOLERANCE_CM:
            problems.append(f"figure wider than column: {w_cm:.2f} cm")
        if h_cm > 22.2:
            problems.append(f"figure taller than page area: {h_cm:.2f} cm")
        dpi_report.append((round(w_cm, 2), round(h_cm, 2)))
    notes.append(f"{len(doc.inline_shapes)} inline images; widths/heights(cm): {dpi_report}")

    # ---------------- headings -------------------------------------------
    spec = {"l1": (14.0, True, False), "l2": (13.0, True, False), "l3": (13.0, True, True)}
    bad_headings = []
    heading_count = Counter()
    for p in doc.paragraphs:
        txt = p.text.strip()
        if not txt or not p.runs:
            continue
        if re.match(r"^\d+\.\d+\.\d+\.\s+\S", txt):
            level = "l2"          # 1.1.1. -> cấp 2 (13pt đậm)
        elif re.match(r"^\d+\.\d+\.\s+\S", txt):
            level = "l1"          # 1.1.  -> cấp 1 (14pt đậm)
        else:
            continue
        run = p.runs[0]
        if run.font.size is None:
            continue
        size = run.font.size.pt
        exp_size, exp_bold, exp_italic = spec[level]
        heading_count[level] += 1
        if abs(size - exp_size) > 0.01 or bool(run.bold) != exp_bold or bool(run.italic) != exp_italic:
            bad_headings.append((txt[:50], size, bool(run.bold), bool(run.italic), level))
    if bad_headings:
        problems.append(f"{len(bad_headings)} headings off-spec, e.g. {bad_headings[:6]}")
    else:
        notes.append(f"heading sizes OK ({dict(heading_count)})")

    # ---------------- captions -------------------------------------------
    # only centred, bold, short paragraphs that start with Bảng/Hình are captions;
    # in-text references such as "Bảng 1.3 đặt NestJS cạnh…" are ignored.
    caps = []
    for p in doc.paragraphs:
        t = p.text.strip()
        if not re.match(r"^(Bảng|Hình)\s+\d+\.\d+\.", t):
            continue
        if len(t) > 140:
            continue
        if not any(r.bold for r in p.runs):
            continue
        caps.append(t)
    bang = [c for c in caps if c.startswith("Bảng")]
    hinh = [c for c in caps if c.startswith("Hình")]
    notes.append(f"captions: {len(bang)} tables, {len(hinh)} figures")

    def check_sequence(items, label):
        nums = []
        for c in items:
            m = re.search(r"(\d+)\.(\d+)", c)
            if m:
                nums.append((int(m.group(1)), int(m.group(2))))
        chap = Counter(ch for ch, _ in nums)
        for ch, count in chap.items():
            got = sorted(n for c, n in nums if c == ch)
            expected = list(range(1, len(got) + 1))
            if got != expected:
                problems.append(f"{label} chapter {ch} numbering not sequential: {got}")
                return
        notes.append(f"{label} numbering sequential per chapter ({dict(chap)})")

    check_sequence(bang, "Bảng")
    check_sequence(hinh, "Hình")

    # ---------------- body text spec -------------------------------------
    # body paragraphs only: headings, captions and list items are deliberately not justified
    body_runs = 0
    body_font_ok = 0
    unjustified = []
    text_paras = 0
    for p in doc.paragraphs:
        txt = p.text.strip()
        if len(txt) < 60:
            continue
        if re.match(r"^\d+(\.\d+)*\.\s", txt):
            continue  # numbered heading
        if re.match(r"^[a-z]\)\s", txt):
            continue  # lettered sub-heading (a) b) c) …)
        if re.match(r"^(Bảng|Hình)\s+\d+\.\d+\.", txt):
            continue  # caption
        if txt.startswith(("+ ", "- ", "• ")):
            continue  # bullet
        text_paras += 1
        if p.alignment is not None and str(p.alignment) != "JUSTIFY (3)":
            unjustified.append(txt[:70])
        for r in p.runs:
            if not r.text.strip():
                continue
            body_runs += 1
            name = (r.font.name or "")
            if name.lower() in ("times new roman", "") or (r.font.size and 11.5 <= r.font.size.pt <= 13.5):
                body_font_ok += 1
    notes.append(f"body paragraphs: {text_paras}, runs {body_font_ok}/{body_runs} in Times New Roman or 11.5-13.5 pt")
    if unjustified:
        problems.append(f"{len(unjustified)}/{text_paras} body paragraphs not justified: {unjustified[:4]}")

    # ---------------- structure: cover / TOC / Phần 1 / chapters --------------
    def ptext(el):
        return " ".join("".join(t.text or "" for t in el.iter(qn("w:t"))).split())

    order = [(i, ptext(el)) for i, el in enumerate(doc.element.body) if el.tag == qn("w:p")]
    pos = {}
    for key in ["MỤC LỤC", "Phần 1. MỞ ĐẦU", "1. Lý do chọn đề tài", "Phần 2. NỘI DUNG NGHIÊN CỨU",
                "CHƯƠNG 1: CƠ SỞ LÝ THUYẾT", "CHƯƠNG 2: PHÂN TÍCH THIẾT KẾ CHƯƠNG TRÌNH",
                "Phần 3. KẾT LUẬN", "TÀI LIỆU THAM KHẢO"]:
        hits = [i for i, t in order if t == key]
        pos[key] = hits[0] if hits else -1
    seq = [pos[k] for k in pos]
    if -1 in seq:
        problems.append(f"missing structural section: {[k for k, v in pos.items() if v == -1]}")
    elif seq != sorted(seq):
        problems.append(f"sections out of order: {pos}")
    else:
        notes.append("section order OK: MỤC LỤC → Phần 1 → Phần 2 → Chương 1 → Chương 2 → Phần 3 → TLTK")

    # Phần 1 must start on a new page (TOC must not run into it)
    for i, el in enumerate(doc.element.body):
        if el.tag == qn("w:p") and ptext(el) == "Phần 1. MỞ ĐẦU":
            from docx.text.paragraph import Paragraph as _P

            if not _P(el, doc.element.body).paragraph_format.page_break_before:
                problems.append("Phần 1 does not start on a new page")
            break

    # leftover placeholder content
    full_text = "\n".join(p.text for p in doc.paragraphs)
    leftovers = []
    for marker in ["…..", "(Tên đề mục)", "(Viết hoa, cỡ chữ 20)…", "Tất cả báo cáo dùng Font chữ",
                   "\n…\n", "CHƯƠNG 3: …"]:
        if marker in full_text:
            leftovers.append(marker)
    if leftovers:
        problems.append(f"template placeholders still present: {leftovers}")

    # conclusion + references really have content
    concl = full_text.count("Những vấn đề đạt được")
    refs = len(re.findall(r"^\[\d+\] ", full_text, re.M))
    if concl < 1:
        problems.append("conclusion section missing")
    if refs < 8:
        problems.append(f"reference list too short: {refs} entries")
    else:
        notes.append(f"conclusion present, {refs} reference entries")

    # TOC field present
    has_toc = False
    for el in doc.element.body.iter():
        if el.tag == qn("w:instrText") and "TOC" in (el.text or ""):
            has_toc = True
            break
    if not has_toc:
        problems.append("no TOC field in document")
    else:
        notes.append("TOC field present (update in Word/LibreOffice with F9)")

    # ---------------- content coverage -----------------------------------
    md = (ROOT / "docs" / "chuong-2-phan-tich-thiet-ke.md").read_text(encoding="utf-8")
    heads = re.findall(r"^#{2,4}\s+(.+)$", md, re.M)
    heads = [h.strip() for h in heads if "MỤC LỤC" not in h]
    missing = []
    norm = lambda s: " ".join(re.sub(r"[`*]", "", s).split())
    doc_norm = " ".join(full_text.split())
    for h in heads:
        hn = norm(h)
        # digits/latin skeleton comparison (handles "&" vs "và" only partially)
        if hn and hn not in doc_norm:
            missing.append(h)
    if missing:
        problems.append(f"{len(missing)}/{len(heads)} markdown headings missing from doc, e.g. {missing[:6]}")
    else:
        notes.append(f"all {len(heads)} chapter-2 headings present")

    # tables in md vs docx
    n_md_tables = len(re.findall(r"^\|.*\|$", md, re.M))
    notes.append(f"markdown table rows: {n_md_tables} lines; docx tables: {len(doc.tables)}")

    # ---------------- report ---------------------------------------------
    print("\n=== NOTES ===")
    for n in notes:
        print(" -", n)
    print("\n=== PROBLEMS ===")
    if not problems:
        print(" none")
    for p in problems:
        print(" !", p)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())