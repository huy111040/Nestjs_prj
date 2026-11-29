"""Assemble the final report: study template + completed chapter 1 + chapter 2.

Strategy: keep the template package intact (cover page, header/footer, styles, page
setup, the auto TOC field) and replace only the placeholder block between
"Phần 1. MỞ ĐẦU" and "Phần 3. KẾT LUẬN" with the finished opening section,
chapter 1 and chapter 2. Chapter 3's placeholder line is renumbered and left for a
later stage.

Run:
    python scripts/build_report.py            # writes docs/<report>.docx
"""

import copy
import json
import re
import shutil
import sys
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt

ROOT = Path(r"D:\CNTT\NestJs Project")
sys.path.insert(0, str(ROOT / "scripts"))

from build_ch1 import build_ch1  # noqa: E402
from build_ch2 import build_ch2  # noqa: E402
from docx_kit import (  # noqa: E402
    BODY_FONT,
    ReportBuilder,
    add_field,
    add_inline,
    set_run_font,
    strip_md,
)

TEMPLATE = ROOT / "docs" / "Mẫu báo cáo tiểu luận Lập trình mã nguồn mở Nestjs 2.docx"
OUTPUT = ROOT / "docs" / "Bao_cao_tieu_luan_NestJS_Hoan_chinh.docx"


# --------------------------------------------------------------------------
# cover page
# --------------------------------------------------------------------------
COVER_FIELDS = {
    "TRƯỜNG": "TRƯỜNG ĐẠI HỌC SƯ PHẠM HÀ NỘI",
    "KHOA": "KHOA CÔNG NGHỆ THÔNG TIN",
    "Tên đề tài:": None,  # handled specially
    "Giảng viên:": "Giảng viên: ThS. Nguyễn Văn Khương",
}

TOPIC = (
    "Xây dựng Website ERP quản lý vật tư giữa kho trung tâm "
    "và các cửa hàng cho chuỗi tạp hoá bằng NestJS"
)


def _set_paragraph_text(paragraph, new_text):
    """Replace a paragraph's text, keeping the formatting of its first run."""
    runs = paragraph.runs
    if not runs:
        run = paragraph.add_run(new_text)
        return
    runs[0].text = new_text
    for r in runs[1:]:
        r.text = ""


def update_cover(doc):
    """Fill the cover page text inside the template's text boxes.

    The template keeps the cover in a drawing group: school / faculty / report type /
    topic (to be written uppercase at 20 pt) / lecturer / student list / place-date.
    """
    from docx.oxml.ns import qn as _qn
    from docx.shared import Pt as _Pt

    replacements = 0
    for txbx in doc.element.body.iter(_qn("w:txbxContent")):
        paras = list(txbx.iter(_qn("w:p")))
        for p in paras:
            para = _wrap_p(doc, p)
            text = "".join(t.text or "" for t in p.iter(_qn("w:t")))
            stripped = text.strip()
            if not stripped:
                continue
            if stripped.startswith("TRƯỜNG"):
                _set_paragraph_text(para, "TRƯỜNG ĐẠI HỌC SƯ PHẠM HÀ NỘI")
                replacements += 1
            elif stripped.startswith("KHOA"):
                _set_paragraph_text(para, "KHOA CÔNG NGHỆ THÔNG TIN")
                replacements += 1
            elif stripped.startswith("Tên đề tài"):
                _set_paragraph_text(para, "Tên đề tài:")
                para.runs[0].bold = True
                replacements += 1
            elif stripped.startswith("(Viết hoa"):
                # this placeholder line carries the topic itself: uppercase, bold, 20 pt
                _set_paragraph_text(para, TOPIC.upper())
                run = para.runs[0]
                run.bold = True
                run.font.size = _Pt(20)
                para.alignment = 1
                replacements += 1
            elif stripped == "…":
                # the spare ellipsis under the topic; blank it out
                _set_paragraph_text(para, "")
                replacements += 1
    return replacements


def _wrap_p(doc, p_element):
    from docx.text.paragraph import Paragraph

    return Paragraph(p_element, doc.element.body)


# --------------------------------------------------------------------------
# opening section (Phần 1) — written for this report
# --------------------------------------------------------------------------
def build_opening(b: ReportBuilder):
    b.heading(1, "1. Lý do chọn đề tài")
    b.body(
        "Trong những năm gần đây, chuyển đổi số đã trở thành yêu cầu bắt buộc với các doanh nghiệp bán lẻ, "
        "kể cả những chuỗi cửa hàng tạp hoá quy mô vừa và nhỏ. Một chuỗi tạp hoá điển hình vận hành theo mô "
        "hình **một kho trung tâm và nhiều cửa hàng bán lẻ**: hàng hoá được nhập về kho, phân bổ cho từng cửa "
        "hàng, bán cho khách và cuối cùng là thu hồi hàng lỗi hoặc hàng tồn. Khi toàn bộ quy trình này được "
        "ghi chép thủ công bằng sổ sách hoặc tệp Excel, người quản lý gần như không có cách nào biết chắc "
        "số lượng hàng đang nằm ở đâu, cửa hàng nào bán chạy mặt hàng nào và vì sao chênh lệch tồn kho xuất "
        "hiện."
    )
    b.body(
        "Bài toán đặt ra là cần một hệ thống **quản lý vật tư tập trung** cho phép theo dõi dòng chảy hàng "
        "hoá từ kho đến cửa hàng theo từng chứng từ, mọi biến động tồn kho đều có thể truy vết và mỗi vai "
        "trò trong chuỗi chỉ được thao tác đúng phần việc của mình. Đây là bài toán điển hình của một hệ "
        "thống hoạch định nguồn lực doanh nghiệp (ERP) thu nhỏ, đủ phức tạp để rèn luyện kỹ năng phân tích, "
        "thiết kế và lập trình một ứng dụng web hoàn chỉnh."
    )
    b.body(
        "Về công nghệ, nhóm chọn **NestJS** – framework mã nguồn mở trên nền Node.js – làm nền tảng phía máy "
        "chủ. NestJS cung cấp kiến trúc module rõ ràng, cơ chế tiêm phụ thuộc và hệ sinh thái tích hợp sẵn, "
        "phù hợp với một dự án nhiều nghiệp vụ, nhiều vai trò và cần tính nhất quán cao về dữ liệu. Việc "
        "lựa chọn một framework mã nguồn mở cũng giúp nhóm chủ động về chi phí, được cộng đồng lớn hỗ trợ và "
        "có thể triển khai trên nhiều nền tảng khác nhau."

    )
    b.heading(1, "2. Mục tiêu của đề tài")
    b.body("Đề tài hướng tới những mục tiêu cụ thể sau:")
    for i, item in enumerate([
        "**Xây dựng được một ứng dụng web hoàn chỉnh** phục vụ nghiệp vụ quản lý vật tư giữa kho trung tâm "
        "và các cửa hàng, chạy được trên môi trường thực tế và có dữ liệu mẫu để trình diễn.",
        "**Số hoá toàn bộ chuỗi cung ứng nội bộ**: nhập kho, đề nghị cấp hàng, xuất kho, nhận hàng, bán "
        "hàng, trả hàng – mỗi bước đều có chứng từ và lịch sử.",
        "**Bảo đảm toàn vẹn dữ liệu tồn kho**: không cho phép tồn kho âm, mọi thay đổi tồn kho phải đi qua "
        "một điểm ghi sổ duy nhất và nằm trong một transaction.",
        "**Phân quyền theo vai trò và theo phạm vi dữ liệu**: mỗi người dùng chỉ thấy và thao tác đúng phần "
        "dữ liệu của mình, kể cả khi gọi trực tiếp API.",
        "**Cung cấp báo cáo tổng hợp** về doanh thu, cơ cấu nhóm hàng, sản phẩm bán chạy và hàng sắp hết để "
        "hỗ trợ quyết định kinh doanh.",
        "**Rèn luyện quy trình làm việc nhóm** gồm phân tích yêu cầu, thiết kế cơ sở dữ liệu, hiện thực, "
        "kiểm thử và viết tài liệu kỹ thuật.",
    ], start=1):
        b.numbered(item, i, indent_cm=1.0, hanging_cm=0.6)

    b.heading(1, "3. Đối tượng và phạm vi nghiên cứu")
    b.body(
        "**Đối tượng nghiên cứu** của đề tài gồm hai nhóm. Thứ nhất là nghiệp vụ quản lý vật tư của một "
        "chuỗi tạp hoá: dòng chảy hàng hoá giữa kho và cửa hàng, cách lập chứng từ, cách kiểm soát tồn kho "
        "và cách tổng hợp báo cáo. Thứ hai là framework mã nguồn mở NestJS cùng các thư viện đi kèm "
        "(TypeORM, Passport/JWT, class-validator, Winston) và cách vận dụng chúng để hiện thực nghiệp vụ "
        "trên."
    )
    b.body(
        "**Phạm vi nghiên cứu** được giới hạn như sau: hệ thống phục vụ một chuỗi gồm **01 kho trung tâm và "
        "03 cửa hàng**; người dùng được chia thành bốn vai trò (quản trị viên, quản lý kho, quản lý cửa "
        "hàng, nhân viên bán hàng). Các nghiệp vụ thuộc phạm vi gồm quản lý danh mục (địa điểm, nhóm hàng, "
        "đơn vị tính, sản phẩm, tài khoản), nhập kho, đề nghị cấp hàng, xuất kho, nhận hàng, bán hàng, trả "
        "hàng và báo cáo tổng hợp. Những nội dung **ngoài phạm vi** gồm quản lý nhà cung cấp và công nợ, "
        "hoá đơn điện tử, kết nối thiết bị bán hàng (máy in hoá đơn, máy quét mã vạch), thanh toán trực "
        "tuyến, quản lý lô hàng và hạn sử dụng theo từng lô, quản lý ca làm việc và chấm công."
    )

    b.heading(1, "4. Phương pháp nghiên cứu")
    b.body("Đề tài sử dụng kết hợp các phương pháp sau:")
    for item in [
        "**Phương pháp nghiên cứu tài liệu**: đọc tài liệu bài giảng của môn học, tài liệu chính thức của "
        "NestJS và tài liệu của các thư viện liên quan; tổng hợp thành cơ sở lý thuyết ở chương 1.",
        "**Phương pháp khảo sát nghiệp vụ**: tìm hiểu quy trình quản lý vật tư thực tế của chuỗi tạp hoá, "
        "ghi nhận các điểm bất cập của cách làm thủ công để chuyển thành yêu cầu chức năng.",
        "**Phương pháp phân tích – thiết kế hệ thống**: mô hình hoá đối tượng nghiệp vụ, xây dựng use case, "
        "ma trận phân quyền, sơ đồ trạng thái chứng từ và thiết kế cơ sở dữ liệu theo các dạng chuẩn.",
        "**Phương pháp thực nghiệm**: cài đặt chương trình, chạy bộ dữ liệu mẫu, kiểm thử các luồng nghiệp "
        "vụ và các trường hợp biên (tồn kho không đủ, huỷ phiếu, giao thiếu hàng) để xác nhận thiết kế.",
        "**Phương pháp so sánh, đối chiếu**: so sánh NestJS với Node.js thuần và với một số framework phổ "
        "biến khác để biện luận cho lựa chọn công nghệ.",
    ]:
        b.list_item(item, indent_cm=0.9, hanging_cm=0.5)