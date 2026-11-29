"""Formatting primitives for building the report DOCX to the study-template specification.

Spec (from the template's "Yêu cầu" block):
  - chapter title : UPPERCASE, bold, 16 pt (here rendered 16 pt to honour the spec)
  - level-1 heading (1.1.) : bold, 14 pt
  - level-2 heading (1.1.1.) : bold, 13 pt
  - level-3 heading : bold + italic, 13 pt
  - body : 13 pt, Times New Roman, justified, 1.5 line spacing, first-line indent 1 cm
  - tables : bordered, shaded header, bold header row, repeated across pages
  - code : Consolas in a light-grey bordered box
  - captions : bold 12 pt, table captions above, figure captions below
"""

from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

BODY_FONT = "Times New Roman"
CODE_FONT = "Consolas"
BODY_PT = 13

CM_PER_PT = 2.54 / 72.0

# Width of the text column, refreshed from the document's own section at build time so
# tables and figures exactly match the template's page margins.
CONTENT_WIDTH_CM = 15.5


def set_content_width(cm):
    global CONTENT_WIDTH_CM
    CONTENT_WIDTH_CM = cm
    return cm


def _dxa(cm):
    """Centimetres -> twips (1/20 pt)."""
    return int(round(cm / 2.54 * 1440))


def _set_table_grid(tbl, widths_cm):
    """Write tblW and tblGrid so Word/LibreOffice honour the intended column widths."""
    tblpr = tbl._tbl.tblPr
    for old in tblpr.findall(qn("w:tblW")):
        tblpr.remove(old)
    tblw = OxmlElement("w:tblW")
    tblw.set(qn("w:type"), "dxa")
    tblw.set(qn("w:w"), str(sum(_dxa(w) for w in widths_cm)))
    tblpr.append(tblw)

    for old in tblpr.findall(qn("w:tblLayout")):
        tblpr.remove(old)
    layout = OxmlElement("w:tblLayout")
    layout.set(qn("w:type"), "fixed")
    tblpr.append(layout)

    grid = tbl._tbl.find(qn("w:tblGrid"))
    if grid is None:
        grid = OxmlElement("w:tblGrid")
        tbl._tbl.insert(1, grid)
    for gc in list(grid.findall(qn("w:gridCol"))):
        grid.remove(gc)
    for w in widths_cm:
        gc = OxmlElement("w:gridCol")
        gc.set(qn("w:w"), str(_dxa(w)))
        grid.append(gc)


# --------------------------------------------------------------------------
# low-level XML helpers
# --------------------------------------------------------------------------
def set_run_font(run, name=BODY_FONT, size_pt=None):
    run.font.name = name
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.insert(0, rfonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rfonts.set(qn(attr), name)
    if size_pt is not None:
        run.font.size = Pt(size_pt)


def shade_paragraph(paragraph, fill):
    ppr = paragraph._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    ppr.append(shd)


def shade_cell(cell, fill):
    tcpr = cell._tc.get_or_add_tcPr()
    for old in tcpr.findall(qn("w:shd")):
        tcpr.remove(old)
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    tcpr.append(shd)


def set_cell_margins(table, top=40, start=80, bottom=40, end=80):
    tblpr = table._tbl.tblPr
    mar = OxmlElement("w:tblCellMar")
    for tag, val in (("w:top", top), ("w:start", start), ("w:bottom", bottom), ("w:end", end)):
        el = OxmlElement(tag)
        el.set(qn("w:w"), str(val))
        el.set(qn("w:type"), "dxa")
        mar.append(el)
    tblpr.append(mar)


def set_table_borders(table, sz=4, color="808080"):
    tblpr = table._tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        el = OxmlElement(f"w:{edge}")
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), str(sz))
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), color)
        borders.append(el)
    tblpr.append(borders)


def set_repeat_header(row):
    trpr = row._tr.get_or_add_trPr()
    hdr = OxmlElement("w:tblHeader")
    hdr.set(qn("w:val"), "true")
    trpr.append(hdr)


def set_outline_level(paragraph, level):
    """Give a paragraph a TOC outline level without changing its visual style.

    The report uses direct run formatting (Times New Roman 13/14/16 pt) rather than the
    template's built-in Heading styles, so the TOC field would otherwise collect nothing.
    """
    ppr = paragraph._p.get_or_add_pPr()
    for old in ppr.findall(qn("w:outlineLvl")):
        ppr.remove(old)
    el = OxmlElement("w:outlineLvl")
    el.set(qn("w:val"), str(level))
    ppr.append(el)


def set_keep_with_next(paragraph, on=True):
    paragraph.paragraph_format.keep_with_next = on


def set_keep_together(paragraph, on=True):
    paragraph.paragraph_format.keep_together = on


def add_field(paragraph, instr, size_pt=None, bold=False):
    """Insert a Word field (e.g. PAGE) so numbering stays live."""
    run = paragraph.add_run()
    set_run_font(run, size_pt=size_pt)
    run.bold = bold
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    instr_el = OxmlElement("w:instrText")
    instr_el.set(qn("xml:space"), "preserve")
    instr_el.text = instr
    fld_sep = OxmlElement("w:fldChar")
    fld_sep.set(qn("w:fldCharType"), "separate")
    placeholder = OxmlElement("w:t")
    placeholder.text = "1"
    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    run._r.append(fld_begin)
    run._r.append(instr_el)
    run._r.append(fld_sep)
    run._r.append(placeholder)
    run._r.append(fld_end)


# --------------------------------------------------------------------------
# inline markdown-ish runs:  **bold**  `code`  *italic*
# --------------------------------------------------------------------------
import re as _re

_INLINE = _re.compile(
    r"(\*\*[^*]+?\*\*|`[^`]+`|(?<![\w*])\*(?!\s)[^*]+?\*(?![\w*])|\[[^\]]+\]\([^)]+\))",
    _re.S,
)

# characters that need a font known to carry them on a Vietnamese Windows/Word install
_SYMBOL_MAP = {
    "✅": "●",
    "👁": "◉",
    "👤": "▸",
    "⚠": "!",
    "☰": "≡",
    "●": "●",
    "▾": "▾",
    "█": "█",
}
_EMOJI_RE = _re.compile("[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F]")


def normalise_symbols(text):
    """Replace emoji with typographic equivalents that print with Times New Roman."""
    for k, v in _SYMBOL_MAP.items():
        text = text.replace(k, v)
    text = _EMOJI_RE.sub("•", text)
    return text


def add_inline(paragraph, text, size_pt=BODY_PT, base_bold=False, base_italic=False, color=None):
    """Append text with **bold**, `code`, *italic* and [link](url) markers resolved to runs."""
    text = normalise_symbols(text.replace("\\|", "|"))
    for part in _INLINE.split(text):
        if not part:
            continue
        if part.startswith("**") and part.endswith("**") and len(part) > 4:
            run = paragraph.add_run(part[2:-2])
            set_run_font(run, size_pt=size_pt)
            run.bold = True
            run.italic = base_italic
        elif part.startswith("`") and part.endswith("`") and len(part) > 2:
            run = paragraph.add_run(part[1:-1])
            set_run_font(run, CODE_FONT, size_pt=max(size_pt - 1.5, 8))
            run.bold = base_bold
        elif part.startswith("[") and "](" in part and part.endswith(")"):
            m = _re.match(r"\[([^\]]+)\]\(([^)]+)\)", part)
            label = m.group(1)
            run = paragraph.add_run(label.replace("**", "").replace("`", ""))
            set_run_font(run, size_pt=size_pt)
            run.bold = base_bold
            run.italic = base_italic
        elif part.startswith("*") and part.endswith("*") and len(part) > 2:
            run = paragraph.add_run(part[1:-1])
            set_run_font(run, size_pt=size_pt)
            run.italic = True
            run.bold = base_bold
        else:
            run = paragraph.add_run(part)
            set_run_font(run, size_pt=size_pt)
            run.bold = base_bold
            run.italic = base_italic
        if color is not None:
            run.font.color.rgb = color


def strip_md(text):
    """Plain-text version of an inline-markdown string (for measuring)."""
    text = text.replace("**", "").replace("`", "")
    text = _re.sub(r"(?<![\w*])\*(?!\s)([^*]+?)\*(?![\w*])", r"\1", text)
    return text


# --------------------------------------------------------------------------
# builder
# --------------------------------------------------------------------------
class ReportBuilder:
    """Builds blocks into a document body, remembering them so they can be relocated."""

    def __init__(self, document):
        self.doc = document
        self.pending = []  # elements created, in order

    def _track(self, element):
        self.pending.append(element)
        return element

    # ---- paragraphs ------------------------------------------------------
    def body(self, text, *, indent_cm=1.0, align="justify", space_after=6,
             space_before=0, size_pt=BODY_PT, first_line=True, keep_next=False):
        p = self.doc.add_paragraph()
        pf = p.paragraph_format
        pf.line_spacing = 1.5
        pf.space_before = Pt(space_before)
        pf.space_after = Pt(space_after)
        pf.first_line_indent = Cm(indent_cm if first_line else 0)
        pf.alignment = {
            "justify": WD_ALIGN_PARAGRAPH.JUSTIFY,
            "left": WD_ALIGN_PARAGRAPH.LEFT,
            "center": WD_ALIGN_PARAGRAPH.CENTER,
            "right": WD_ALIGN_PARAGRAPH.RIGHT,
        }[align]
        if keep_next:
            pf.keep_with_next = True
        add_inline(p, text, size_pt=size_pt)
        return self._track(p)

    def list_item(self, text, *, marker="+", indent_cm=1.0, hanging_cm=0.6,
                  size_pt=BODY_PT, space_after=3):
        p = self.doc.add_paragraph()
        pf = p.paragraph_format
        pf.line_spacing = 1.5
        pf.space_before = Pt(0)
        pf.space_after = Pt(space_after)
        pf.left_indent = Cm(indent_cm)
        pf.first_line_indent = Cm(-hanging_cm)
        pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        run = p.add_run(f"{marker} ")
        set_run_font(run, size_pt=size_pt)
        add_inline(p, text, size_pt=size_pt)
        return self._track(p)

    def numbered(self, text, number, *, indent_cm=1.0, hanging_cm=0.6,
                 size_pt=BODY_PT, space_after=3):
        p = self.doc.add_paragraph()
        pf = p.paragraph_format
        pf.line_spacing = 1.5
        pf.space_before = Pt(0)
        pf.space_after = Pt(space_after)
        pf.left_indent = Cm(indent_cm)
        pf.first_line_indent = Cm(-hanging_cm)
        pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        run = p.add_run(f"{number}. ")
        set_run_font(run, size_pt=size_pt)
        add_inline(p, text, size_pt=size_pt)
        return self._track(p)

    def heading(self, level, text, *, chapter=False):
        spec = {1: (14, False, False), 2: (13, False, False), 3: (13, False, True)}[level]
        size_pt, _b, italic = spec
        p = self.doc.add_paragraph()
        pf = p.paragraph_format
        pf.line_spacing = 1.3
        pf.space_before = Pt(14 if level == 1 else 10)
        pf.space_after = Pt(6 if level == 1 else 4)
        pf.first_line_indent = Cm(0)
        pf.keep_with_next = True
        pf.alignment = WD_ALIGN_PARAGRAPH.LEFT
        run = p.add_run(_heading_text(text))
        set_run_font(run, size_pt=size_pt)
        run.bold = True
        run.italic = italic
        set_outline_level(p, {1: 1, 2: 2, 3: 3}[level])
        return self._track(p)

    def chapter_title(self, text, *, page_break=True):
        p = self.doc.add_paragraph()
        pf = p.paragraph_format
        pf.alignment = WD_ALIGN_PARAGRAPH.CENTER
        pf.space_before = Pt(0)
        pf.space_after = Pt(18)
        pf.line_spacing = 1.15
        pf.first_line_indent = Cm(0)
        pf.keep_with_next = True
        if page_break:
            pf.page_break_before = True
        run = p.add_run(text)
        set_run_font(run, size_pt=16)
        run.bold = True
        set_outline_level(p, 0)
        return self._track(p)

    def caption(self, text, *, above=True, size_pt=12):
        p = self.doc.add_paragraph()
        pf = p.paragraph_format
        pf.alignment = WD_ALIGN_PARAGRAPH.CENTER
        pf.space_before = Pt(6 if above else 3)
        pf.space_after = Pt(3 if above else 12)
        pf.line_spacing = 1.0
        pf.first_line_indent = Cm(0)
        pf.keep_with_next = above
        add_inline(p, text, size_pt=size_pt, base_bold=True)
        return self._track(p)

    def spacer(self, pt=6):
        p = self.doc.add_paragraph()
        pf = p.paragraph_format
        pf.space_before = Pt(0)
        pf.space_after = Pt(0)
        pf.line_spacing = 1.0
        pf.first_line_indent = Cm(0)
        run = p.add_run("")
        set_run_font(run, size_pt=2)
        return self._track(p)

    def code_block(self, text, *, size_pt=None, width_cm=None, max_lines=None):
        """Monospace block in a shaded box.

        When size_pt is None the font is chosen so the longest line fits the box:
        Consolas advance width is 0.55 em, so a line of L chars at s pt needs
        L * 0.55 * s / 72 * 2.54 cm.
        """
        lines = text.replace("\t", "    ").replace("\r", "").split("\n")
        if width_cm is None:
            width_cm = CONTENT_WIDTH_CM
        if max_lines is not None and len(lines) > max_lines:
            lines = lines[:max_lines] + ["…"]
        avail_cm = width_cm - 0.5  # cell margins
        longest = max((_display_len(l) for l in lines), default=1) or 1

        if size_pt is None:
            size_pt = avail_cm / (longest * 0.55 / 72 * 2.54)
            size_pt = max(6.5, min(10.0, size_pt))

        # hard-wrap lines that still cannot fit at the minimum size
        if longest * 0.55 * size_pt / 72 * 2.54 > avail_cm:
            per_line = max(int(avail_cm / (0.55 * size_pt / 72 * 2.54)), 20)
            wrapped = []
            for line in lines:
                if _display_len(line) <= per_line:
                    wrapped.append(line)
                else:
                    for k in range(0, len(line), per_line):
                        wrapped.append(line[k:k + per_line])
            lines = wrapped

        tbl = self.doc.add_table(rows=1, cols=1)
        tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
        tbl.autofit = False
        cell = tbl.cell(0, 0)
        cell.width = Cm(width_cm)
        _set_table_grid(tbl, [width_cm])
        shade_cell(cell, "F7F7F7")
        set_table_borders_light(tbl)
        set_cell_margins(tbl, top=60, start=100, bottom=60, end=100)
        first = True
        for line in lines:
            p = cell.paragraphs[0] if first else cell.add_paragraph()
            first = False
            pf = p.paragraph_format
            pf.line_spacing = 1.0
            pf.space_before = Pt(0)
            pf.space_after = Pt(0)
            pf.first_line_indent = Cm(0)
            pf.alignment = WD_ALIGN_PARAGRAPH.LEFT
            run = p.add_run(line.replace("\u00a0", " ") if line else " ")
            set_run_font(run, CODE_FONT, size_pt=size_pt)
        self._track(tbl._tbl)
        return tbl

    # ---- tables ----------------------------------------------------------
    def table(self, rows, *, header=True, size_pt=11, widths=None, total_cm=None,
              align_first_left=True, header_fill="DCE6F1"):
        if total_cm is None:
            total_cm = CONTENT_WIDTH_CM
        cols = len(rows[0])
        tbl = self.doc.add_table(rows=len(rows), cols=cols)
        tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
        tbl.autofit = False
        set_table_borders(tbl, sz=4, color="808080")
        set_cell_margins(tbl)

        if widths is None:
            widths = auto_widths(rows, cols, total_cm)
        else:
            scale = total_cm / sum(widths)
            widths = [w * scale for w in widths]

        _set_table_grid(tbl, widths)

        # centre a column only when every cell in it is short (markers, codes, numbers)
        centre_cols = set()
        for c in range(cols):
            vals = [strip_md(r[c]) for r in rows[1:] if c < len(r)]
            if vals and max(len(v) for v in vals) <= 12:
                centre_cols.add(c)
        if not align_first_left:
            centre_cols.add(0)

        for r_idx, row in enumerate(rows):
            tr = tbl.rows[r_idx]
            for c_idx in range(cols):
                cell = tr.cells[c_idx]
                cell.width = Cm(widths[c_idx])
                cell.vertical_alignment = (
                    WD_ALIGN_VERTICAL.CENTER if (header and r_idx == 0) else WD_ALIGN_VERTICAL.TOP
                )
                p = cell.paragraphs[0]
                pf = p.paragraph_format
                pf.line_spacing = 1.15
                pf.space_before = Pt(0)
                pf.space_after = Pt(0)
                pf.first_line_indent = Cm(0)
                if (header and r_idx == 0) or c_idx in centre_cols:
                    pf.alignment = WD_ALIGN_PARAGRAPH.CENTER
                else:
                    pf.alignment = WD_ALIGN_PARAGRAPH.LEFT
                text = row[c_idx] if c_idx < len(row) else ""
                is_head = header and r_idx == 0
                add_inline(p, text, size_pt=size_pt, base_bold=is_head)
                if is_head:
                    shade_cell(cell, header_fill)
            if header and r_idx == 0:
                set_repeat_header(tr)
        self._track(tbl._tbl)
        return tbl

    # ---- images ----------------------------------------------------------
    def image(self, path, *, width_cm=None, max_height_cm=22.0, caption=None):
        if width_cm is None:
            width_cm = CONTENT_WIDTH_CM
        aspect = image_aspect(path)
        width = width_cm
        if aspect * width > max_height_cm:
            width = max_height_cm / aspect
        p = self.doc.add_paragraph()
        pf = p.paragraph_format
        pf.alignment = WD_ALIGN_PARAGRAPH.CENTER
        pf.space_before = Pt(6)
        pf.space_after = Pt(2)
        pf.first_line_indent = Cm(0)
        pf.keep_with_next = bool(caption)
        run = p.add_run()
        run.add_picture(str(path), width=Cm(width))
        self._track(p)
        if caption:
            self.caption(caption, above=False)
        return p


def set_table_borders_light(tbl, color="BFBFBF"):
    tblpr = tbl._tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        el = OxmlElement(f"w:{edge}")
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), "4")
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), color)
        borders.append(el)
    tblpr.append(borders)


def _is_short_col(rows, c_idx):
    vals = [strip_md(r[c_idx]) for r in rows[1:] if c_idx < len(r)]
    if not vals:
        return False
    longest = max(len(v) for v in vals)
    return longest <= 12


def auto_widths(rows, cols, total_cm):
    """Column widths proportional to content length, with sane min/max."""
    raw = []
    for c in range(cols):
        lengths = [len(strip_md(r[c])) for r in rows if c < len(r)]
        avg = sum(lengths) / len(lengths) if lengths else 1
        longest = max(lengths) if lengths else 1
        raw.append(max(avg * 0.7 + min(longest, 60) * 0.3, 3.0))
    if cols >= 6:
        # many narrow columns: flatten the spread so nothing gets squeezed to 1 cm
        med = sorted(raw)[len(raw) // 2]
        raw = [0.55 * med + 0.45 * w for w in raw]
    total = sum(raw)
    widths = [w / total * total_cm for w in raw]
    # enforce a minimum of 1.35 cm by borrowing from the widest columns
    min_cm = 1.35
    for _ in range(40):
        deficit = sum(max(0.0, min_cm - w) for w in widths)
        if deficit <= 1e-6:
            break
        donors = [i for i, w in enumerate(widths) if w > min_cm + 0.2]
        if not donors:
            break
        pool = sum(widths[i] - min_cm for i in donors)
        widths = [max(w, min_cm) for w in widths]
        for i in donors:
            widths[i] -= deficit * (widths[i] - min_cm) / pool
    scale = total_cm / sum(widths)
    return [w * scale for w in widths]


def _heading_text(text):
    """Headings are plain bold text: drop inline markdown markers."""
    t = normalise_symbols(text)
    t = t.replace("**", "").replace("`", "")
    t = _re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", t)
    return t


def _display_len(s):
    """Length of a code line in character cells (tabs already expanded)."""
    return len(str(s))


def image_aspect(path):
    from PIL import Image

    with Image.open(path) as im:
        return im.height / im.width