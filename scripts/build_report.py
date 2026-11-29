"""Assemble the final report from the study template + completed chapters 1 and 2."""

import json
import sys
from pathlib import Path

from docx import Document
from docx.oxml.ns import qn
from docx.table import Table
from docx.text.paragraph import Paragraph

ROOT = Path(r"D:\CNTT\NestJs Project")
sys.path.insert(0, str(ROOT / "scripts"))

from build_ch1 import build_ch1  # noqa: E402
from build_ch2 import build_ch2  # noqa: E402
from build_opening import build_opening, update_cover  # noqa: E402
from build_back_matter import fill_conclusion, fill_references, tidy_tail  # noqa: E402
from docx_kit import ReportBuilder, set_content_width  # noqa: E402
from toc import add_toc, enable_update_fields  # noqa: E402

TEMPLATE = ROOT / "docs" / "Mẫu báo cáo tiểu luận Lập trình mã nguồn mở Nestjs 2.docx"
# Python's write access is limited to the workspace root and the scratch dirs, so the
# document is written there and then copied into docs/ by the shell.
OUTPUT = ROOT / "_tmp_out" / "Bao_cao_tieu_luan_NestJS_Hoan_chinh.docx"

# template body children we key on
START_MARK = "1. Lý do chọn đề tài"  # first paragraph of Phần 1's content
END_MARK = "Phần 3. KẾT LUẬN"


def norm(text):
    return " ".join(text.split())


def find_child_index(body, needle, start=0):
    needle = norm(needle)
    for i, ch in enumerate(list(body)):
        if i < start:
            continue
        if ch.tag == qn("w:p"):
            t = norm("".join(x.text or "" for x in ch.iter(qn("w:t"))))
            if t == needle:
                return i
    return -1


def build():
    doc = Document(TEMPLATE)
    body = doc.element.body
    kids = list(body)

    # match the template's own page geometry so tables/figures use the full text column
    sec = doc.sections[0]
    content_cm = (sec.page_width - sec.left_margin - sec.right_margin) / 360000
    set_content_width(content_cm)
    print(f"text column: {content_cm:.2f} cm")

    # ---- locate the placeholder span -------------------------------------
    # structure: | 'Phần 1. MỞ ĐẦU' | ...4 section headings + '…..' dummies... |
    #            'Phần 2. NỘI DUNG NGHIÊN CỨU' | 'CHƯƠNG 1: …' ... 'Yêu cầu: ' ... | 'Phần 3. KẾT LUẬN'
    i_phan1 = find_child_index(body, "Phần 1. MỞ ĐẦU")
    i_phan2 = find_child_index(body, "Phần 2. NỘI DUNG NGHIÊN CỨU", start=i_phan1)
    i_phan3 = find_child_index(body, END_MARK, start=i_phan2)
    if min(i_phan1, i_phan2, i_phan3) < 0:
        raise SystemExit(f"anchors not found: p1={i_phan1} p2={i_phan2} p3={i_phan3}")

    print(f"Phần 1 at {i_phan1}, Phần 2 at {i_phan2}, Phần 3 at {i_phan3}")

    # keep 'Phần 1. MỞ ĐẦU' and 'Phần 2. NỘI DUNG NGHIÊN CỨU' (headings, the latter has
    # the page break); drop every placeholder between them, and between Phần 2 and Phần 3.
    to_delete = []
    for i in range(i_phan1 + 1, i_phan3):
        if i == i_phan2:
            continue
        to_delete.append(kids[i])
    for ch in to_delete:
        body.remove(ch)
    print(f"removed {len(to_delete)} placeholder children")

    # ---- build the new content, appended at the end of the body ----------
    b = ReportBuilder(doc)
    build_opening(b)
    figs = []
    build_ch1(b, page_break=False)   # 'Phần 2' paragraph already forces a page break
    build_ch2(b, figs, page_break=True)
    created = [el._p if hasattr(el, "_p") else el for el in b.pending]
    print(f"created {len(created)} elements")

    # ---- move the opening right after 'Phần 1. MỞ ĐẦU', the rest after Phần 2 ---------
    # Opening block ends right before chapter 1's title paragraph.
    idx_title = next(
        i for i, el in enumerate(created)
        if el.tag == qn("w:p")
        and "".join(t.text or "" for t in el.iter(qn("w:t"))).strip().upper().startswith("CHƯƠNG 1")
    )
    opening, rest = created[:idx_title], created[idx_title:]

    anchor1 = list(body)[i_phan1]
    ref = anchor1
    for el in opening:
        ref.addnext(el)
        ref = el

    # the body may have shifted: re-locate 'Phần 2' rather than trusting the old index
    i_phan2_now = find_child_index(body, "Phần 2. NỘI DUNG NGHIÊN CỨU")
    anchor2 = list(body)[i_phan2_now]
    ref = anchor2
    for el in rest:
        ref.addnext(el)
        ref = el

    print("elements in body:", len(list(body)))
    return doc, figs


def add_toc_page(doc):
    """Put the auto TOC on its own page, between the cover section and Phần 1."""
    body = doc.element.body
    i_phan1 = find_child_index(body, "Phần 1. MỞ ĐẦU")
    if i_phan1 < 0:
        print("cannot place TOC: Phần 1 not found")
        return False

    # python-docx appends new paragraphs *before* the trailing sectPr, so the new
    # elements occupy [old_len-1 : old_len-1+n]. (id() on lxml proxies is unstable.)
    old_len = len(list(body))
    add_toc(doc, levels="1-3")
    new_len = len(list(body))
    added = new_len - old_len
    new_els = list(body)[old_len - 1: old_len - 1 + added]
    assert all(el.tag == qn("w:p") for el in new_els), "unexpected elements from add_toc"

    # Phần 1 must start on a fresh page; the template's leading page-break paragraph was
    # removed with the placeholders, so set it on the heading itself.
    phan1 = list(body)[i_phan1]
    if phan1.tag == qn("w:p"):
        from docx.text.paragraph import Paragraph

        Paragraph(phan1, body).paragraph_format.page_break_before = True

    for el in new_els:
        phan1.addprevious(el)
    print(f"TOC placed before Phần 1 ({len(new_els)} elements)")
    return True


def main():
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    doc, figs = build()

    filled_refs = fill_references(doc)
    filled_concl = fill_conclusion(doc)
    # tidy the template tail *before* adding the TOC page, otherwise it would also
    # remove the freshly added "MỤC LỤC" heading (both are plain paragraphs with that text)
    tidy_tail(doc)
    add_toc_page(doc)
    update_cover(doc)
    enable_update_fields(doc)

    doc.save(OUTPUT)
    print("saved", OUTPUT)
    print(f"references filled: {filled_refs}, conclusion filled: {filled_concl}")


if __name__ == "__main__":
    main()