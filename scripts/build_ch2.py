"""Build chapter 2 (Phân tích thiết kế chương trình) from the project markdown.

Block order and headings come from docs/chuong-2-phan-tich-thiet-ke.md; each table and
figure gets an automatic "Bảng 2.x" / "Hình 2.x" caption so the chapter reads as a
report rather than a set of loose tables.
"""

import json
import re
from pathlib import Path

from docx.shared import Cm

from docx_kit import ReportBuilder
from md_reader import parse_markdown

ROOT = Path(r"D:\CNTT\NestJs Project")
MD = ROOT / "docs" / "chuong-2-phan-tich-thiet-ke.md"
FIG_DIR = ROOT / "_tmp_assets" / "figs"
REDRAWN_DIR = ROOT / "_tmp_mermaid" / "final"

# mermaid block order -> (redrawn file, caption)
# Files in _tmp_mermaid/final are the redrawn, print-legible versions rendered into figs/.
DIAGRAMS = [
    dict(key=1, file="d01_nhom_doi_tuong.png", caption="Hình 2.1. Các nhóm đối tượng nghiệp vụ của hệ thống"),
    dict(key=2, file=None, kind="class", caption="Hình 2.2. Mẫu thiết kế chung của một chứng từ (header + line items)"),
    dict(key=3, file="d03_usecase.png", caption="Hình 2.3. Sơ đồ use case tổng quát của hệ thống"),
    dict(key=4, file="d04_luong_cap_hang.png", caption="Hình 2.4. Luồng cấp hàng từ kho trung tâm đến cửa hàng"),
    dict(key=5, file="d05_luong_tra_hang.png", caption="Hình 2.5. Luồng trả hàng từ cửa hàng về kho"),
    dict(key=6, file="d06_luong_ban_hang.png", caption="Hình 2.6. Luồng bán hàng tại quầy"),
    dict(key=7, file=None, kind="state", caption="Hình 2.7. Sơ đồ trạng thái của đề nghị cấp hàng"),
    dict(key=8, file=None, kind="state", caption="Hình 2.8. Sơ đồ trạng thái của phiếu xuất kho"),
    dict(key=9, file=None, kind="state", caption="Hình 2.9. Sơ đồ trạng thái của phiếu trả hàng"),
    dict(key=10, file=None, kind="state", caption="Hình 2.10. Sơ đồ trạng thái của phiếu bán hàng"),
    dict(key=11, file="d11_erd.png", caption="Hình 2.11. Sơ đồ ERD của cơ sở dữ liệu"),
    dict(key=12, file="d12_kien_truc.png", caption="Hình 2.12. Kiến trúc ba tầng của hệ thống"),
    dict(key=13, file="d13_tang_xu_ly.png", caption="Hình 2.13. Chuỗi xử lý một request trong ứng dụng"),
    dict(key=14, file="d14_jwt.png", caption="Hình 2.14. Luồng xác thực bằng JWT và httpOnly cookie"),
]

# Table captions keyed by the 1-based order of pipe tables in the markdown.
TABLE_CAPTIONS = {
    1: "Bảng 2.1. Các vấn đề của quy trình quản lý vật tư thủ công",
    2: "Bảng 2.2. Bốn vai trò (tác nhân) của hệ thống",
    3: "Bảng 2.3. Danh sách yêu cầu chức năng",
    4: "Bảng 2.4. Danh sách yêu cầu phi chức năng",
    5: "Bảng 2.5. Thuộc tính của thực thể User",
    6: "Bảng 2.6. Thuộc tính của thực thể Location",
    7: "Bảng 2.7. Thuộc tính của thực thể Category",
    8: "Bảng 2.8. Thuộc tính của thực thể Unit",
    9: "Bảng 2.9. Thuộc tính của thực thể Product",
    10: "Bảng 2.10. Thuộc tính của thực thể ProductUnit",
    11: "Bảng 2.11. Ví dụ cấu hình quy đổi đơn vị tính và giá bán",
    12: "Bảng 2.12. Thuộc tính của thực thể Inventory",
    13: "Bảng 2.13. Thuộc tính của thực thể InventoryTransaction",
    14: "Bảng 2.14. Ánh xạ loại giao dịch với nghiệp vụ và dấu của số lượng",
    15: "Bảng 2.15. Quy ước chung cho mọi loại chứng từ",
    16: "Bảng 2.16. Tiền tố mã của từng loại chứng từ",
    17: "Bảng 2.17. Thuộc tính của bảng stock_imports",
    18: "Bảng 2.18. Thuộc tính của bảng stock_import_items",
    19: "Bảng 2.19. Thuộc tính của bảng requisitions",
    20: "Bảng 2.20. Thuộc tính của bảng requisition_items",
    21: "Bảng 2.21. Thuộc tính của bảng deliveries",
    22: "Bảng 2.22. Thuộc tính của bảng delivery_items",
    23: "Bảng 2.23. Thuộc tính của bảng returns",
    24: "Bảng 2.24. Các giá trị của enum ReturnReason",
    25: "Bảng 2.25. Thuộc tính của bảng sales",
    26: "Bảng 2.26. Thuộc tính của bảng sale_items",
    27: "Bảng 2.27. Ánh xạ đối tượng nghiệp vụ với bảng dữ liệu",
    28: "Bảng 2.28. Ma trận phân quyền chi tiết theo vai trò",
    29: "Bảng 2.29. Các nhóm quyền dùng chung",
    30: "Bảng 2.30. Phân quyền lớp thứ hai tại tầng dữ liệu",
    31: "Bảng 2.31. Danh sách chức năng nhóm A — Xác thực và tài khoản",
    32: "Bảng 2.32. Danh sách chức năng nhóm B — Quản lý danh mục",
    33: "Bảng 2.33. Danh sách chức năng nhóm C — Kho và tồn kho",
    34: "Bảng 2.34. Danh sách chức năng nhóm D — Cấp hàng",
    35: "Bảng 2.35. Danh sách chức năng nhóm E — Trả hàng",
    36: "Bảng 2.36. Danh sách chức năng nhóm F — Bán hàng",
    37: "Bảng 2.37. Danh sách chức năng nhóm G — Báo cáo và thống kê",
    38: "Bảng 2.38. Các trạng thái của đề nghị cấp hàng",
    39: "Bảng 2.39. Danh sách API xác thực",
    40: "Bảng 2.40. Danh sách API quản lý tài khoản",
    41: "Bảng 2.41. Danh sách API quản lý kho và cửa hàng",
    42: "Bảng 2.42. Danh sách API quản lý nhóm hàng",
    43: "Bảng 2.43. Danh sách API quản lý đơn vị tính",
    44: "Bảng 2.44. Danh sách API quản lý sản phẩm",
    45: "Bảng 2.45. Danh sách API tra cứu tồn kho",
    46: "Bảng 2.46. Danh sách API phiếu nhập kho",
    47: "Bảng 2.47. Danh sách API đề nghị cấp hàng",
    48: "Bảng 2.48. Danh sách API phiếu xuất kho",
    49: "Bảng 2.49. Danh sách API phiếu trả hàng",
    50: "Bảng 2.50. Danh sách API phiếu bán hàng",
    51: "Bảng 2.51. Danh sách API báo cáo và thống kê",
    52: "Bảng 2.52. Quy ước thiết kế cơ sở dữ liệu",
    53: "Bảng 2.53. Từ điển dữ liệu bảng users",
    54: "Bảng 2.54. Từ điển dữ liệu bảng locations",
    55: "Bảng 2.55. Từ điển dữ liệu bảng categories",
    56: "Bảng 2.56. Từ điển dữ liệu bảng units",
    57: "Bảng 2.57. Từ điển dữ liệu bảng products",
    58: "Bảng 2.58. Từ điển dữ liệu bảng product_units",
    59: "Bảng 2.59. Từ điển dữ liệu bảng inventories",
    60: "Bảng 2.60. Từ điển dữ liệu bảng inventory_transactions",
    61: "Bảng 2.61. Từ điển dữ liệu bảng stock_imports",
    62: "Bảng 2.62. Từ điển dữ liệu bảng stock_import_items",
    63: "Bảng 2.63. Từ điển dữ liệu bảng requisitions",
    64: "Bảng 2.64. Từ điển dữ liệu bảng requisition_items",
    65: "Bảng 2.65. Từ điển dữ liệu bảng deliveries",
    66: "Bảng 2.66. Từ điển dữ liệu bảng delivery_items",
    67: "Bảng 2.67. Từ điển dữ liệu bảng returns",
    68: "Bảng 2.68. Từ điển dữ liệu bảng return_items",
    69: "Bảng 2.69. Từ điển dữ liệu bảng sales",
    70: "Bảng 2.70. Từ điển dữ liệu bảng sale_items",
    71: "Bảng 2.71. Tổng hợp khóa ngoại và hành vi xoá",
    72: "Bảng 2.72. Các enum nghiệp vụ của hệ thống",
    73: "Bảng 2.73. Mức độ chuẩn hoá của cơ sở dữ liệu",
    74: "Bảng 2.74. Biện luận cho các ngoại lệ chuẩn hoá có kiểm soát",
    75: "Bảng 2.75. Chỉ mục và ràng buộc của các bảng",
    76: "Bảng 2.76. Dữ liệu khởi tạo các địa điểm",
    77: "Bảng 2.77. Dữ liệu khởi tạo các tài khoản",
    78: "Bảng 2.78. Các công nghệ sử dụng trong hệ thống",
    79: "Bảng 2.79. Các thành phần trong chuỗi xử lý request",
    80: "Bảng 2.80. Danh sách các module backend",
    81: "Bảng 2.81. Đặc điểm thiết kế của thủ tục ghi sổ tồn kho",
    82: "Bảng 2.82. Các nghiệp vụ gọi thủ tục ghi sổ tồn kho",
    83: "Bảng 2.83. Ưu điểm và lưu ý của cơ chế sinh mã chứng từ",
    84: "Bảng 2.84. Các nghiệp vụ sử dụng transaction",
    85: "Bảng 2.85. Các quyết định bảo mật trong xác thực",
    86: "Bảng 2.86. Các module JavaScript dùng chung phía client",
    87: "Bảng 2.87. Điều hướng mặc định theo vai trò",
    88: "Bảng 2.88. Quy ước lập trình của dự án",
    89: "Bảng 2.89. Danh sách các trang giao diện",
    90: "Bảng 2.90. Đặc điểm của giao diện",
    91: "Bảng 2.91. Thành phần màn hình đăng nhập",
    92: "Bảng 2.92. Chi tiết nghiệp vụ màn hình bán hàng",
    93: "Bảng 2.93. Các chỉ số trên dashboard",
    94: "Bảng 2.94. Bảng tổng hợp quy tắc nghiệp vụ",
    95: "Bảng 2.95. Bảng mã lỗi HTTP",
    96: "Bảng 2.96. Ví dụ thông báo lỗi người dùng nhận được",
    97: "Bảng 2.97. Danh sách các bài kiểm thử",
    98: "Bảng 2.98. Các quyết định thiết kế then chốt",
    99: "Bảng 2.99. Hướng phát triển tiếp theo",
}

# captions for code/config blocks that deserve one (keyed by 1-based code block order)
CODE_CAPTIONS = {
    7: "Cấu trúc thư mục dự án",
    10: "Mã nguồn thủ tục ghi sổ tồn kho tập trung",
    11: "Hàm quy đổi số lượng về đơn vị cơ bản",
    12: "Hàm làm tròn tiền và tính doanh thu",
    15: "Hàm sinh mã chứng từ tự động",
    16: "Nghiệp vụ duyệt phiếu xuất trong một transaction",
    24: "Các lệnh build, kiểm thử và nạp dữ liệu mẫu",
}

TABLE_SIZE = {
    # 7-column data dictionaries are dense: shrink to keep them on one page width
    7: 9.5,
    6: 9.5,
    5: 10.0,
    4: 10.5,
    3: 11.0,
    2: 11.5,
}


def _table_font(cols):
    return TABLE_SIZE.get(cols, 11.0)


def _first_sentence(text, limit=140):
    t = re.sub(r"^\s*(#+\s*)", "", text)
    t = re.sub(r"[*`]", "", t)
    t = t.strip()
    for sep in (". ", " — ", ": "):
        idx = t.find(sep)
        if 20 < idx < limit:
            return t[: idx + 1].strip()
    return (t[:limit].rstrip() + "…") if len(t) > limit else t


def _pick_fig(src, spec):
    """Prefer a redrawn figure; fall back to the auto-rendered one."""
    if spec.get("file"):
        p = FIG_DIR / spec["file"]
        if p.exists() and p.stat().st_size > 2000:
            return p
    fallback = f"diagram_{spec['key']:02d}.png"
    p = FIG_DIR / fallback
    return p if p.exists() else None


def build_ch2(b: ReportBuilder, ch2_figs_out: list, page_break=True):
    blocks = parse_markdown(MD.read_text(encoding="utf-8"))

    table_no = 0
    code_no = 0
    diagram_no = 0

    # first h1 is the chapter title itself
    started = False
    skip_toc = False

    for idx, blk in enumerate(blocks):
        kind = blk[0]

        if kind == "h1":
            started = True
            title = blk[1]
            if not title.upper().startswith("CHƯƠNG"):
                title = "CHƯƠNG 2: " + title
            b.chapter_title(title, page_break=page_break)
            continue

        if not started:
            continue

        # drop the markdown's own TOC (the report has a real field-based TOC)
        if kind == "h2" and blk[1].strip().upper() in ("MỤC LỤC",):
            skip_toc = True
            continue
        if skip_toc:
            if kind == "h2":
                skip_toc = False
            else:
                continue

        if kind == "quote":
            # the opening quote block carries the topic/tech statement
            b.body(blk[1], indent_cm=0.5, size_pt=12, align="justify")
            continue

        if kind == "h2":
            b.heading(1, blk[1])
            continue
        if kind == "h3":
            b.heading(2, blk[1])
            continue
        if kind == "h4":
            b.heading(3, blk[1])
            continue

        if kind == "p":
            b.body(blk[1])
            continue

        if kind == "bullets":
            for depth, txt in blk[1]:
                if "[" in txt and "](" in txt:
                    # TOC-style bullet (should not happen after the TOC skip)
                    pass
                b.list_item(txt, indent_cm=0.9 + 0.6 * depth, hanging_cm=0.5,
                            size_pt=13 if depth == 0 else 12.5)
            continue

        if kind == "numbers":
            for k, (depth, txt) in enumerate(blk[1], start=1):
                b.numbered(txt, k, indent_cm=1.0 + 0.6 * depth, hanging_cm=0.55)
            continue

        if kind == "table":
            table_no += 1
            rows = blk[1]
            cols = len(rows[0])
            caption = TABLE_CAPTIONS.get(table_no)
            if caption:
                b.caption(caption)
            b.table(rows, size_pt=_table_font(cols), total_cm=15.5)
            b.spacer(4)
            continue

        if kind == "code":
            code_no += 1
            code, lang = blk[1], blk[2]
            caption = CODE_CAPTIONS.get(code_no)
            if caption:
                b.caption(caption, above=True, size_pt=11)
            # diagram-like ASCII layouts are wide; let the kit pick a size
            is_art = lang in ("text", "") and any(ch in code for ch in "┌│├└┐┘─")
            b.code_block(code, size_pt=None if is_art else 9.5)
            b.spacer(4)
            continue

        if kind == "mermaid":
            diagram_no += 1
            spec = DIAGRAMS[diagram_no - 1] if diagram_no <= len(DIAGRAMS) else None
            fig = _pick_fig(blk[1], spec) if spec else None
            if fig is None:
                continue
            if spec.get("kind") == "class":
                width_cm = 8.0
                max_h = 20.0
            else:
                width_cm = 15.5
                max_h = 20.0
            b.image(fig, width_cm=width_cm, max_height_cm=max_h, caption=spec["caption"])
            ch2_figs_out.append((spec["caption"], str(fig)))
            continue

    return {"tables": table_no, "codes": code_no, "diagrams": diagram_no}