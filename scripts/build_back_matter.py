"""Fill the template's remaining sections: conclusion, references and the auto TOC."""

import re
from pathlib import Path

from docx.oxml.ns import qn
from docx.shared import Cm, Pt

from docx_kit import ReportBuilder

ROOT = Path(r"D:\CNTT\NestJs Project")


def fill_conclusion(doc):
    """Fill the two conclusion blocks under Phần 3, each after its own heading."""
    body = doc.element.body

    def find(needle, start=0):
        kids = list(body)
        for i in range(start, len(kids)):
            ch = kids[i]
            if ch.tag == qn("w:p"):
                t = " ".join("".join(x.text or "" for x in ch.iter(qn("w:t"))).split())
                if t == needle:
                    return i
        return -1

    i_head = find("Phần 3. KẾT LUẬN")
    i_good = find("Những vấn đề đạt được", i_head)
    i_limit = find("Những vấn đề còn hạn chế", i_head)
    if min(i_head, i_good, i_limit) < 0:
        print("conclusion anchors not found:", i_head, i_good, i_limit)
        return False

    # drop the '…' placeholder paragraphs sitting under each heading
    for ch in list(body):
        if ch.tag == qn("w:p"):
            t = "".join(x.text or "" for x in ch.iter(qn("w:t"))).strip()
            if t in ("…", "….", "……", ".."):
                body.remove(ch)

    b = ReportBuilder(doc)

    # ---- achievements, inserted right after 'Những vấn đề đạt được' ----
    start = len(b.pending)
    build_achievements(b)
    achievements = _flush(b, start)
    anchor = _paragraph_at(body, "Những vấn đề đạt được")
    for el in achievements:
        anchor.addnext(el)
        anchor = el

    # ---- limitations, inserted right after 'Những vấn đề còn hạn chế' ----
    start = len(b.pending)
    build_limitations(b)
    limitations = _flush(b, start)
    anchor = _paragraph_at(body, "Những vấn đề còn hạn chế")
    for el in limitations:
        anchor.addnext(el)
        anchor = el
    return True


def _flush(b, start):
    """Turn builder output into body elements without leaving it duplicated at the end."""
    els = []
    for obj in b.pending[start:]:
        el = obj._p if hasattr(obj, "_p") else obj
        els.append(el)
        parent = el.getparent()
        if parent is not None:
            parent.remove(el)
        b.pending.remove(obj)
    return els


def _paragraph_at(body, text):
    kids = list(body)
    for ch in kids:
        if ch.tag == qn("w:p"):
            t = " ".join("".join(x.text or "" for x in ch.iter(qn("w:t"))).split())
            if t == text:
                return ch
    raise KeyError(text)


def build_achievements(b: ReportBuilder):
    b.body(
        "Sau quá trình phân tích, thiết kế và hiện thực, đề tài đã đạt được những kết quả chính sau:",
        indent_cm=0.0,
    )
    for item in [
        "**Hoàn thành một ứng dụng web chạy được** trên nền NestJS 11, TypeORM và MySQL, có bộ dữ liệu "
        "mẫu đầy đủ để trình diễn ngay sau khi cài đặt.",
        "**Số hoá trọn vẹn chuỗi cung ứng nội bộ** từ nhập kho, đề nghị cấp hàng, xuất kho, nhận hàng, bán "
        "hàng đến trả hàng; mỗi bước đều có chứng từ, có người thao tác và có lịch sử.",
        "**Thiết kế được 18 bảng dữ liệu** chia thành bốn nhóm (danh mục, tồn kho, chứng từ và hạ tầng), "
        "kèm từ điển dữ liệu, khoá ngoại với hành vi xoá có biện luận và phân tích chuẩn hoá có kiểm soát.",
        "**Bảo đảm toàn vẹn tồn kho** nhờ điểm ghi sổ tập trung `adjustStock`, kiểm tra tồn kho không âm và "
        "chạy trong transaction; phát hiện được chênh lệch giữa số tồn hiện tại và tổng lịch sử giao dịch.",
        "**Phân quyền hai lớp** gồm route (deny-by-default với `RolesGuard`) và tầng dữ liệu (ép phạm vi "
        "theo token), nhờ đó người dùng cửa hàng không xem được dữ liệu của cửa hàng khác kể cả khi gọi "
        "thẳng API.",
        "**Hoàn thành bộ báo cáo** gồm dashboard tổng hợp, doanh thu theo cửa hàng, xu hướng doanh thu, cơ "
        "cấu nhóm hàng và top sản phẩm, phục vụ trực tiếp cho công tác quản trị chuỗi.",
        "**Xây dựng được bộ kiểm thử** gồm unit test cho các hàm tính toán và các kịch bản end-to-end cho "
        "luồng kho, luồng bán hàng và ma trận phân quyền bốn vai trò.",
        "**Rèn luyện được kỹ năng làm việc nhóm** theo quy trình: phân tích yêu cầu → thiết kế → hiện thực → "
        "kiểm thử → viết tài liệu, cùng với việc sử dụng Git để quản lý phiên bản mã nguồn.",
    ]:
        b.list_item(item, indent_cm=0.9, hanging_cm=0.5)


def build_limitations(b: ReportBuilder):
    b.body(
        "Bên cạnh kết quả đạt được, đề tài còn một số hạn chế và vấn đề cần tiếp tục hoàn thiện:",
        indent_cm=0.0,
    )
    for item in [
        "**Chưa quản lý lô hàng và hạn sử dụng theo từng lô**: hệ thống mới ghi nhận lý do trả là \"hết hạn\" "
        "mà chưa có bảng lô để cảnh báo hàng cận hạn và xuất kho theo nguyên tắc hết hạn trước (FEFO).",
        "**Chưa có nghiệp vụ mua hàng**: chưa quản lý nhà cung cấp, đơn mua hàng và công nợ; phiếu nhập kho "
        "hiện chỉ ghi nhận số lượng thực nhập.",
        "**Chưa hỗ trợ in ấn và xuất báo cáo**: phiếu xuất, phiếu nhập và hoá đơn bán chưa xuất được PDF hoặc "
        "Excel để bàn giao cho bộ phận kế toán.",
        "**Chưa đối soát theo ca làm việc**: hệ thống chưa có khái niệm ca bán hàng và chấm công nên chưa đối "
        "soát được doanh thu của từng ca và từng nhân viên theo thời gian.",
        "**Chưa tối ưu cho khối lượng dữ liệu lớn**: một số báo cáo còn dùng truy vấn tổng hợp trực tiếp trên "
        "toàn bộ phiếu; khi số phiếu tăng lên vài trăm nghìn dòng sẽ cần bảng tổng hợp định kỳ hoặc cache.",
        "**Bộ kiểm thử chưa đạt độ phủ cao**: chưa có kiểm thử thành phần cho các service phức tạp, chưa thử "
        "tải và chưa kiểm thử bảo mật tự động (quét phụ thuộc, kiểm thử xâm nhập).",
    ]:
        b.list_item(item, indent_cm=0.9, hanging_cm=0.5)


REFERENCES = [
    "Tài liệu bài giảng môn học: Bài 01 – Giới thiệu và cài đặt NestJS đến Bài 14 – GraphQL API trong "
    "NestJS, ThS. Nguyễn Văn Khương biên soạn.",
    "NestJS Documentation, “First steps”, https://docs.nestjs.com/first-steps (truy cập 24/11/2026).",
    "NestJS Documentation, “Controllers”, “Providers”, “Modules”, “Middleware”, “Exception filters”, "
    "“Interceptors”, “Guards”, “Pipes”, https://docs.nestjs.com (truy cập 24/11/2026).",
    "GitHub, “nestjs/nest – A progressive Node.js framework” (dữ liệu thống kê kho mã nguồn), "
    "https://github.com/nestjs/nest (truy cập 24/11/2026).",
    "npm, “Download stats – @nestjs/core”, https://api.npmjs.org/downloads/point/last-week/@nestjs/core "
    "(truy cập 24/11/2026).",
    "IETF RFC 7519, “JSON Web Token (JWT)”, https://www.rfc-editor.org/rfc/rfc7519 (truy cập 24/11/2026).",
    "TypeORM Documentation, “Entities”, “Relations”, “Transactions”, https://typeorm.io (truy cập "
    "24/11/2026).",
    "GraphQL Foundation, “GraphQL Specification”, https://graphql.org (truy cập 24/11/2026).",
    "Mermaid Documentation, “Flowcharts”, “Sequence diagrams”, “Entity relationship diagrams”, "
    "https://mermaid.js.org (truy cập 24/11/2026).",
    "OWASP Foundation, “Password Storage Cheat Sheet” và “JSON Web Token for Java Cheat Sheet”, "
    "https://cheatsheetseries.owasp.org (truy cập 24/11/2026).",
]


def tidy_tail(doc):
    """Remove the template's stale MỤC LỤC heading and split the merged lecturer-comment title.

    The template ends with a 'MỤC LỤC' heading plus a paragraph that merges
    '(Tạo mục lục tự động)' and 'NHẬN XÉT CỦA GIẢNG VIÊN'. Since the report has a real
    TOC page at the front, the stale heading is dropped and the lecturer-comment page is
    put on its own page.
    """
    body = doc.element.body
    from docx.text.paragraph import Paragraph
    from docx.enum.text import WD_ALIGN_PARAGRAPH

    stale_removed = 0
    for ch in list(body):
        if ch.tag != qn("w:p"):
            continue
        para = Paragraph(ch, body)
        text = " ".join(para.text.split())
        if text == "MỤC LỤC":
            body.remove(ch)
            stale_removed += 1
            continue
        if text.startswith("(Tạo mục lục tự động)NHẬN XÉT"):
            para.text = ""
            for r in list(para.runs):
                r._r.getparent().remove(r._r)
            para.alignment = WD_ALIGN_PARAGRAPH.CENTER
            para.paragraph_format.page_break_before = True
            para.paragraph_format.space_before = Pt(0)
            para.paragraph_format.space_after = Pt(12)
            run = para.add_run("NHẬN XÉT CỦA GIẢNG VIÊN")
            run.bold = True
            run.font.size = Pt(16)
            run.font.name = "Times New Roman"

    print(f"tidy_tail: removed {stale_removed} stale MỤC LỤC heading(s), lecturer page split")
    return True


def fill_references(doc):
    """Add the reference list after the 'TÀI LIỆU THAM KHẢO' heading."""
    body = doc.element.body
    kids = list(body)

    idx = -1
    for i, ch in enumerate(kids):
        if ch.tag == qn("w:p"):
            t = " ".join("".join(x.text or "" for x in ch.iter(qn("w:t"))).split())
            if t == "TÀI LIỆU THAM KHẢO":
                idx = i
                break
    if idx < 0:
        print("references heading not found")
        return False

    b = ReportBuilder(doc)
    for n, ref in enumerate(REFERENCES, start=1):
        p = b.body(f"[{n}] {ref}", indent_cm=0.0, align="justify", space_after=3)
        p.paragraph_format.left_indent = Cm(0.75)
        p.paragraph_format.first_line_indent = Cm(-0.75)
        p.paragraph_format.line_spacing = 1.3
    created = [el._p if hasattr(el, "_p") else el for el in b.pending]

    anchor = list(body)[idx]
    ref = anchor
    for el in created:
        ref.addnext(el)
        ref = el
    return True