"""Insert a Word TOC field so the report has an updatable table of contents."""

from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt

from docx_kit import set_run_font


def add_toc(document, levels="1-3", placeholder_note=None):
    """Add a 'MỤC LỤC' page with a TOC field; Word/LibreOffice fills it on update."""
    heading = document.add_paragraph()
    hf = heading.paragraph_format
    hf.alignment = 1  # centre
    hf.first_line_indent = None
    hf.left_indent = None
    hf.space_before = 0
    hf.space_after = Pt(12)
    hf.line_spacing = 1.15
    hf.page_break_before = True
    hr = heading.add_run("MỤC LỤC")
    set_run_font(hr, size_pt=16)
    hr.bold = True

    p = document.add_paragraph()
    pf = p.paragraph_format
    pf.first_line_indent = None
    pf.left_indent = None
    pf.space_after = Pt(6)
    pf.line_spacing = 1.3

    # the field itself sits in its own paragraph so Word replaces it cleanly
    run = p.add_run()
    set_run_font(run, size_pt=13)

    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")

    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = f' TOC \\o "{levels}" \\h \\z \\u '

    fld_sep = OxmlElement("w:fldChar")
    fld_sep.set(qn("w:fldCharType"), "separate")

    placeholder = OxmlElement("w:t")
    placeholder.text = placeholder_note or "Nhấn F9 (hoặc chuột phải → Update Field) để cập nhật mục lục."

    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")

    run._r.append(fld_begin)
    run._r.append(instr)
    run._r.append(fld_sep)
    run._r.append(placeholder)
    run._r.append(fld_end)
    return heading


def enable_update_fields(document):
    """Ask Word to refresh fields (TOC, page numbers) when the file is opened."""
    settings = document.settings.element
    if settings.find(qn("w:updateFields")) is None:
        el = OxmlElement("w:updateFields")
        el.set(qn("w:val"), "true")
        settings.append(el)