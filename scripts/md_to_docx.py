"""
Chuyển docs/chuong-2-phan-tich-thiet-ke.md (Markdown) sang file .docx theo chuẩn trình bày
đồ án Việt Nam: Times New Roman 13pt, giãn dòng 1.5, khổ A4, lề 3-2-2-2 cm,
bảng có viền + header lặp lại, code block có khung nền xám.

Không phụ thuộc thư viện ngoài python-docx.
"""

import argparse
import re
import sys
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

DEFAULT_SRC = Path(
    r"D:\CNTT\NestJs Project\docs\chuong-2-phan-tich-thiet-ke.md"
)
DEFAULT_OUT = Path(
    r"D:\CNTT\NestJs Project\docs\Chuong-2-Phan-Tich-Thiet-Ke-Chuong-Trinh.docx"
)

SRC = DEFAULT_SRC
OUT = DEFAULT_OUT

# Nội dung trang bìa. Giữ đúng giá trị cũ để bản Chương 2 sinh ra không đổi.
COVER = {
    "title": "CHƯƠNG 2",
    "subtitle": "PHÂN TÍCH THIẾT KẾ CHƯƠNG TRÌNH",
    "line1": (
        "Xây dựng Website ERP quản lý vật tư giữa kho trung tâm "
        "và các cửa hàng cho chuỗi tạp hoá"
    ),
    "line2": (
        "Công nghệ: NestJS 11 · TypeORM 0.3 · MySQL · "
        "Bootstrap 5 (HTML + ES Module)"
    ),
    "note": (
        "Toàn bộ nội dung được tổng hợp trực tiếp từ mã nguồn dự án (src/, public/) — "
        "số liệu, tên bảng, tên cột và endpoint khớp với chương trình đang chạy."
    ),
}

BODY_FONT = "Times New Roman"
CODE_FONT = "Consolas"
BODY_SIZE = Pt(13)

# Đếm thống kê để báo cáo lại
STATS = {"h": 0, "p": 0, "table": 0, "code": 0, "bullets": 0, "mermaid": 0}


# --------------------------------------------------------------------------
# Tiện ích cấp thấp: XML
# --------------------------------------------------------------------------
def set_run_font(run, name):
    run.font.name = name
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rfonts.set(qn(attr), name)


def shade_cell(cell, hex_color):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_color)
    tcPr.append(shd)


def shade_paragraph(paragraph, hex_color):
    pPr = paragraph._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_color)
    pPr.append(shd)


def set_cell_margins(table, top=40, bottom=40, left=80, right=80):
    tblPr = table._tbl.tblPr
    mar = OxmlElement("w:tblCellMar")
    for tag, val in (("top", top), ("left", left), ("bottom", bottom), ("right", right)):
        el = OxmlElement(f"w:{tag}")
        el.set(qn("w:w"), str(val))
        el.set(qn("w:type"), "dxa")
        mar.append(el)
    tblPr.append(mar)


def set_repeat_header(row):
    trPr = row._tr.get_or_add_trPr()
    tblHeader = OxmlElement("w:tblHeader")
    tblHeader.set(qn("w:val"), "true")
    trPr.append(tblHeader)


def prevent_row_split(row):
    trPr = row._tr.get_or_add_trPr()
    cantSplit = OxmlElement("w:cantSplit")
    trPr.append(cantSplit)


def set_table_borders(table, color="808080", size=4):
    tblPr = table._tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        el = OxmlElement(f"w:{edge}")
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), str(size))
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), color)
        borders.append(el)
    tblPr.append(borders)


def add_bookmark_anchor(paragraph, name):
    """Tạo bookmark để làm đích cho link nội bộ."""
    start = OxmlElement("w:bookmarkStart")
    start.set(qn("w:id"), str(hash(name) % 100000))
    start.set(qn("w:name"), name)
    end = OxmlElement("w:bookmarkEnd")
    end.set(qn("w:id"), str(hash(name) % 100000))
    paragraph._p.insert(0, start)
    paragraph._p.append(end)


# --------------------------------------------------------------------------
# Inline formatting: **bold**, *italic*, `code`, [text](link)
# --------------------------------------------------------------------------
INLINE_RE = re.compile(
    r"(\*\*.+?\*\*|`[^`]+`|\*\*|\*[^*\n]+?\*|\[[^\]]+\]\([^)]+\))", re.UNICODE
)


def strip_md_marks(text):
    """Loại bỏ dấu markdown không biểu diễn được bằng định dạng Word."""
    text = text.replace("`", "")
    text = text.replace("**", "")
    return text


def add_inline(paragraph, text, size=BODY_SIZE, base_font=BODY_FONT, bold_all=False):
    """Thêm text có định dạng inline vào paragraph."""
    text = text.replace("\\|", "|")
    for piece in INLINE_RE.split(text):
        if not piece:
            continue
        if piece.startswith("**") and piece.endswith("**") and len(piece) > 4:
            run = paragraph.add_run(strip_md_marks(piece[2:-2]))
            set_run_font(run, base_font)
            run.bold = True
            run.font.size = size
        elif piece == "**":
            continue  # dấu ** lẻ, bỏ qua
        elif piece.startswith("`") and piece.endswith("`") and len(piece) > 2:
            run = paragraph.add_run(piece[1:-1])
            set_run_font(run, CODE_FONT)
            run.font.size = Pt(size.pt - 1.5)
            run.font.color.rgb = RGBColor(0xA3, 0x15, 0x15)
        elif piece.startswith("[") and "](" in piece:
            m = re.match(r"\[([^\]]+)\]\(([^)]+)\)", piece)
            label, url = m.group(1), m.group(2)
            run = paragraph.add_run(strip_md_marks(label))
            set_run_font(run, base_font)
            run.font.size = size
            run.font.color.rgb = RGBColor(0x1F, 0x4E, 0x79)
            run.underline = True
            if not url.startswith("#"):
                hl = run._element.get_or_add_rPr()
                link = OxmlElement("w:rStyle")
                link.set(qn("w:val"), "Hyperlink")
                hl.append(link)
        elif piece.startswith("*") and piece.endswith("*") and len(piece) > 2:
            run = paragraph.add_run(piece[1:-1])
            set_run_font(run, base_font)
            run.italic = True
            run.font.size = size
        else:
            run = paragraph.add_run(strip_md_marks(piece))
            set_run_font(run, base_font)
            run.font.size = size
            if bold_all:
                run.bold = True
    return paragraph


def clean_text(s):
    """Bỏ dấu markdown còn sót, chuẩn hoá khoảng trắng."""
    s = s.strip()
    s = re.sub(r"\\([\\`*_{}\[\]()#+\-.!|])", r"\1", s)
    s = strip_md_marks(s)
    return s


# --------------------------------------------------------------------------
# Thiết lập document
# --------------------------------------------------------------------------
def setup_document():
    doc = Document()

    sec = doc.sections[0]
    sec.page_width = Cm(21.0)
    sec.page_height = Cm(29.7)
    sec.top_margin = Cm(2.0)
    sec.bottom_margin = Cm(2.0)
    sec.left_margin = Cm(3.0)
    sec.right_margin = Cm(2.0)

    normal = doc.styles["Normal"]
    normal.font.name = BODY_FONT
    normal.font.size = BODY_SIZE
    rpr = normal.element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.append(rfonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rfonts.set(qn(attr), BODY_FONT)
    pf = normal.paragraph_format
    pf.line_spacing = 1.5
    pf.space_after = Pt(6)
    pf.space_before = Pt(0)

    heading_specs = [
        (1, Pt(18), True, RGBColor(0x0B, 0x3D, 0x91), Pt(0), Pt(18)),
        (2, Pt(15), True, RGBColor(0x00, 0x3A, 0x6B), Pt(16), Pt(8)),
        (3, Pt(13.5), True, RGBColor(0x1F, 0x4E, 0x79), Pt(12), Pt(6)),
        (4, Pt(13), True, RGBColor(0x2E, 0x5C, 0x8A), Pt(10), Pt(4)),
    ]
    for lvl, size, bold, color, before, after in heading_specs:
        st = doc.styles[f"Heading {lvl}"]
        st.font.name = BODY_FONT
        st.font.size = size
        st.font.bold = bold
        st.font.color.rgb = color
        st.font.italic = False
        st.paragraph_format.space_before = before
        st.paragraph_format.space_after = after
        st.paragraph_format.line_spacing = 1.3
        st.paragraph_format.keep_with_next = True
        srp = st.element.get_or_add_rPr()
        srf = srp.find(qn("w:rFonts"))
        if srf is None:
            srf = OxmlElement("w:rFonts")
            srp.append(srf)
        for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
            srf.set(qn(attr), BODY_FONT)

    # Style cho code inline/block
    try:
        mono = doc.styles["No Spacing"]
    except KeyError:
        mono = None
    return doc


def add_page_number_footer(doc):
    sec = doc.sections[0]
    footer = sec.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run()
    set_run_font(run, BODY_FONT)
    run.font.size = Pt(10)

    def fld(instr):
        f1 = OxmlElement("w:fldChar")
        f1.set(qn("w:fldCharType"), "begin")
        it = OxmlElement("w:instrText")
        it.set(qn("xml:space"), "preserve")
        it.text = instr
        f2 = OxmlElement("w:fldChar")
        f2.set(qn("w:fldCharType"), "separate")
        t = OxmlElement("w:t")
        t.text = "1"
        f3 = OxmlElement("w:fldChar")
        f3.set(qn("w:fldCharType"), "end")
        for el in (f1, it, f2, t, f3):
            run._r.append(el)

    fld(" PAGE ")


# --------------------------------------------------------------------------
# Ghi các khối
# --------------------------------------------------------------------------
def add_heading(doc, level, text):
    text = clean_text(text)
    p = doc.add_heading(level=min(level, 4))
    add_inline(p, text, size=doc.styles[f"Heading {min(level,4)}"].font.size, bold_all=True)
    for run in p.runs:
        run.bold = True
    STATS["h"] += 1
    return p


def add_paragraph(doc, text, indent_first=False, style=None):
    p = doc.add_paragraph(style=style)
    p.paragraph_format.line_spacing = 1.5
    p.paragraph_format.space_after = Pt(6)
    if indent_first:
        p.paragraph_format.first_line_indent = Cm(1.0)
    add_inline(p, text)
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    STATS["p"] += 1
    return p


def add_bullet(doc, text, level=0):
    style = "List Bullet" if level == 0 else f"List Bullet {min(level+1,3)}"
    try:
        p = doc.add_paragraph(style=style)
    except KeyError:
        p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.line_spacing = 1.4
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.left_indent = Cm(0.75 + 0.6 * level)
    add_inline(p, text)
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    STATS["bullets"] += 1
    return p


def add_numbered(doc, text, level=0):
    try:
        p = doc.add_paragraph(style="List Number")
    except KeyError:
        p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.line_spacing = 1.4
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.left_indent = Cm(0.75 + 0.6 * level)
    add_inline(p, text)
    STATS["bullets"] += 1
    return p


def add_quote(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(1.0)
    p.paragraph_format.line_spacing = 1.3
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(8)
    shade_paragraph(p, "F2F6FA")
    add_inline(p, text)
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    # Viền trái
    pPr = p._p.get_or_add_pPr()
    pbdr = OxmlElement("w:pBdr")
    left = OxmlElement("w:left")
    left.set(qn("w:val"), "single")
    left.set(qn("w:sz"), "18")
    left.set(qn("w:space"), "8")
    left.set(qn("w:color"), "1F4E79")
    pbdr.append(left)
    pPr.append(pbdr)
    STATS["p"] += 1


def add_code_block(doc, lines, lang=None):
    """Code block trong 1 bảng 1 ô có nền xám để giữ khối liền mạch."""
    if lang == "mermaid":
        # Đưa sơ đồ Mermaid ra dạng khung nguồn, giữ nguyên để render sau
        STATS["mermaid"] += 1
        cap = doc.add_paragraph()
        cap.paragraph_format.space_before = Pt(6)
        cap.paragraph_format.space_after = Pt(2)
        cap.paragraph_format.keep_with_next = True
        r = cap.add_run("[Sơ đồ Mermaid — xem bản .md để render, hoặc dán vào mermaid.live]")
        set_run_font(r, BODY_FONT)
        r.italic = True
        r.font.size = Pt(10)
        r.font.color.rgb = RGBColor(0x7F, 0x7F, 0x7F)

    table = doc.add_table(rows=1, cols=1)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(table, color="BFBFBF", size=4)
    set_cell_margins(table, top=80, bottom=80, left=120, right=120)
    cell = table.cell(0, 0)
    shade_cell(cell, "F7F7F7")
    cell.paragraphs[0]._p.getparent().remove(cell.paragraphs[0]._p)

    for i, ln in enumerate(lines):
        p = cell.add_paragraph()
        p.paragraph_format.line_spacing = 1.0
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
        run = p.add_run(ln if ln else " ")
        set_run_font(run, CODE_FONT)
        run.font.size = Pt(9)
        run.font.color.rgb = RGBColor(0x1F, 0x1F, 0x1F)
        # giữ khối code không tách dòng xấu
        p.paragraph_format.keep_together = True

    STATS["code"] += 1
    # khoảng trống sau block
    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_after = Pt(4)
    spacer.paragraph_format.line_spacing = 0.6


def split_table_row(line):
    """Tách dòng bảng, tôn trọng escape \\| và code `...`."""
    line = line.strip()
    if line.startswith("|"):
        line = line[1:]
    if line.endswith("|"):
        line = line[:-1]
    cells, buf, in_code = [], "", False
    i = 0
    while i < len(line):
        ch = line[i]
        if ch == "\\" and i + 1 < len(line) and line[i + 1] == "|":
            buf += "|"
            i += 2
            continue
        if ch == "`":
            in_code = not in_code
            buf += ch
            i += 1
            continue
        if ch == "|" and not in_code:
            cells.append(buf.strip())
            buf = ""
            i += 1
            continue
        buf += ch
        i += 1
    cells.append(buf.strip())
    return cells


def is_separator_row(cells):
    if not cells:
        return False
    return all(re.fullmatch(r":?-{2,}:?", c.replace(" ", "")) for c in cells)


def add_table(doc, rows):
    """rows: list of list[str], dòng 0 là header."""
    if not rows:
        return
    header = rows[0]
    body = rows[1:]
    ncols = max(len(r) for r in rows)

    table = doc.add_table(rows=1, cols=ncols)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = True
    set_table_borders(table, color="808080", size=4)
    set_cell_margins(table)

    # Header
    hdr = table.rows[0]
    set_repeat_header(hdr)
    for j in range(ncols):
        cell = hdr.cells[j]
        shade_cell(cell, "D9E2F3")
        p = cell.paragraphs[0]
        p.paragraph_format.line_spacing = 1.15
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.space_before = Pt(0)
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        txt = header[j] if j < len(header) else ""
        add_inline(p, txt, size=Pt(10.5), bold_all=True)
        for r in p.runs:
            r.bold = True

    # Body
    for row_data in body:
        row = table.add_row()
        prevent_row_split(row)
        for j in range(ncols):
            cell = row.cells[j]
            p = cell.paragraphs[0]
            p.paragraph_format.line_spacing = 1.15
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.space_before = Pt(0)
            txt = row_data[j] if j < len(row_data) else ""
            # Canh giữa cho cột đánh dấu
            if txt.strip() in ("✅", "—", "👁") or re.fullmatch(
                r"[✅—👁\s\*\*]*", txt.strip()
            ):
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            add_inline(p, txt, size=Pt(10.5))

    STATS["table"] += 1
    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_after = Pt(4)
    spacer.paragraph_format.line_spacing = 0.6


def add_toc_field(doc):
    """Chèn mục lục tự động của Word (cập nhật bằng F9 khi mở file)."""
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(12)
    run = p.add_run()
    set_run_font(run, BODY_FONT)
    run.font.size = BODY_SIZE

    f1 = OxmlElement("w:fldChar")
    f1.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = r' TOC \o "1-3" \h \z \u '
    f2 = OxmlElement("w:fldChar")
    f2.set(qn("w:fldCharType"), "separate")

    ph = OxmlElement("w:t")
    ph.text = "Nhấn chuột phải → Update Field (hoặc F9) để cập nhật mục lục."

    f3 = OxmlElement("w:fldChar")
    f3.set(qn("w:fldCharType"), "end")

    for el in (f1, instr, f2, ph, f3):
        run._r.append(el)


# --------------------------------------------------------------------------
# Parser Markdown -> DOCX
# --------------------------------------------------------------------------
def convert():
    doc = setup_document()
    lines = SRC.read_text(encoding="utf-8").splitlines()

    # Trang bìa
    title_p = doc.add_paragraph()
    title_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title_p.paragraph_format.space_before = Pt(120)
    title_p.paragraph_format.space_after = Pt(12)
    r = title_p.add_run(COVER["title"])
    set_run_font(r, BODY_FONT)
    r.bold = True
    r.font.size = Pt(28)
    r.font.color.rgb = RGBColor(0x0B, 0x3D, 0x91)

    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sub.paragraph_format.space_after = Pt(36)
    r = sub.add_run(COVER["subtitle"])
    set_run_font(r, BODY_FONT)
    r.bold = True
    r.font.size = Pt(20)
    r.font.color.rgb = RGBColor(0x00, 0x3A, 0x6B)

    for txt, sz, italic in (
        (COVER["line1"], 14, True),
        (COVER["line2"], 12, False),
    ):
        pp = doc.add_paragraph()
        pp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        pp.paragraph_format.space_after = Pt(8)
        rr = pp.add_run(txt)
        set_run_font(rr, BODY_FONT)
        rr.font.size = Pt(sz)
        rr.italic = italic
        rr.font.color.rgb = RGBColor(0x40, 0x40, 0x40)

    note = doc.add_paragraph()
    note.alignment = WD_ALIGN_PARAGRAPH.CENTER
    note.paragraph_format.space_before = Pt(200)
    rr = note.add_run(COVER["note"])
    set_run_font(rr, BODY_FONT)
    rr.font.size = Pt(11)
    rr.italic = True
    rr.font.color.rgb = RGBColor(0x59, 0x59, 0x59)

    doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
    add_page_number_footer(doc)

    i = 0
    n = len(lines)
    first_h1_seen = False

    while i < n:
        raw = lines[i]
        line = raw.rstrip()
        stripped = line.strip()

        # ---- Fence code ----
        if stripped.startswith("```"):
            lang = stripped[3:].strip().lower()
            i += 1
            buf = []
            while i < n and not lines[i].strip().startswith("```"):
                buf.append(lines[i].rstrip())
                i += 1
            i += 1  # bỏ fence đóng
            add_code_block(doc, buf, lang)
            continue

        # ---- Bảng ----
        if stripped.startswith("|") and stripped.count("|") >= 2:
            rows = []
            while i < n and lines[i].strip().startswith("|"):
                cells = split_table_row(lines[i])
                if not is_separator_row(cells):
                    rows.append(cells)
                i += 1
            add_table(doc, rows)
            continue

        # ---- Đường kẻ ngang ----
        if re.fullmatch(r"-{3,}|\*{3,}|_{3,}", stripped):
            i += 1
            continue

        # ---- Tiêu đề ----
        m = re.match(r"^(#{1,6})\s+(.*)$", stripped)
        if m:
            level = len(m.group(1))
            text = m.group(2)
            if level == 1:
                # H1 đầu tiên đã thay bằng trang bìa
                if not first_h1_seen:
                    first_h1_seen = True
                    i += 1
                    continue
                doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
                add_heading(doc, 1, text)
            elif level == 2:
                if text.strip().upper() == "MỤC LỤC":
                    # Trang mục lục: tiêu đề + mục lục tự động của Word.
                    # Bỏ qua danh sách liên kết trong file .md (đã có TOC động).
                    add_heading(doc, 2, text)
                    add_toc_field(doc)
                    i += 1
                    while i < n and (
                        not lines[i].strip()
                        or re.match(r"^\s*[-*+]\s+\[", lines[i])
                    ):
                        i += 1
                    continue
                # Mỗi mục lớn 2.x bắt đầu trang mới
                doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
                add_heading(doc, level, text)
            else:
                add_heading(doc, level, text)
            i += 1
            continue

        # ---- Trích dẫn ----
        if stripped.startswith(">"):
            buf = []
            while i < n and lines[i].strip().startswith(">"):
                buf.append(lines[i].strip()[1:].strip())
                i += 1
            text = " ".join(x for x in buf if x)
            if text:
                add_quote(doc, text)
            continue

        # ---- Danh sách ----
        mb = re.match(r"^(\s*)[-*+]\s+(.*)$", line)
        if mb:
            indent = len(mb.group(1))
            level = 0 if indent < 2 else (1 if indent < 4 else 2)
            add_bullet(doc, clean_text(mb.group(2)), level)
            i += 1
            continue

        mn = re.match(r"^(\s*)\d+[.)]\s+(.*)$", line)
        if mn:
            indent = len(mn.group(1))
            level = 0 if indent < 2 else 1
            add_numbered(doc, clean_text(mn.group(2)), level)
            i += 1
            continue

        # ---- Dòng trống ----
        if not stripped:
            i += 1
            continue

        # ---- Đoạn văn (gộp các dòng liền) ----
        buf = [stripped]
        i += 1
        while i < n:
            nxt = lines[i].strip()
            if (
                not nxt
                or nxt.startswith("#")
                or nxt.startswith("|")
                or nxt.startswith("```")
                or nxt.startswith(">")
                or re.match(r"^[-*+]\s+", nxt)
                or re.match(r"^\d+[.)]\s+", nxt)
                or re.fullmatch(r"-{3,}", nxt)
            ):
                break
            buf.append(nxt)
            i += 1
        add_paragraph(doc, clean_text(" ".join(buf)))

    doc.save(OUT)
    return doc


def parse_args(argv=None):
    """Nhận tham số tuỳ chọn. Không truyền gì => giữ nguyên hành vi cũ (Chương 2)."""
    parser = argparse.ArgumentParser(
        description="Chuyển một file Markdown sang .docx theo chuẩn trình bày đồ án.",
    )
    parser.add_argument(
        "--src",
        type=Path,
        default=DEFAULT_SRC,
        help=f"File Markdown nguồn (mặc định: {DEFAULT_SRC.name})",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=DEFAULT_OUT,
        help=f"File .docx đầu ra (mặc định: {DEFAULT_OUT.name})",
    )
    parser.add_argument("--title", default=COVER["title"], help="Dòng tiêu đề lớn trên trang bìa")
    parser.add_argument("--subtitle", default=COVER["subtitle"], help="Dòng phụ đề trên trang bìa")
    parser.add_argument("--line1", default=COVER["line1"], help="Dòng mô tả 1 trên trang bìa")
    parser.add_argument("--line2", default=COVER["line2"], help="Dòng mô tả 2 trên trang bìa")
    parser.add_argument("--note", default=COVER["note"], help="Ghi chú cuối trang bìa")
    return parser.parse_args(argv)


if __name__ == "__main__":
    args = parse_args()
    SRC = args.src
    OUT = args.out
    COVER["title"] = args.title
    COVER["subtitle"] = args.subtitle
    COVER["line1"] = args.line1
    COVER["line2"] = args.line2
    COVER["note"] = args.note

    if not SRC.exists():
        print(f"KHÔNG TÌM THẤY file nguồn: {SRC}")
        sys.exit(1)

    convert()
    print("SAVED:", OUT)
    print("STATS:", STATS)
    print("SIZE_BYTES:", OUT.stat().st_size)
