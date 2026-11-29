"""Kiểm tra file .docx đã tạo: cấu trúc, nội dung, định dạng cơ bản.

Dùng:
    python verify_docx.py [đường_dẫn_file.docx]
Không truyền tham số => kiểm tra bản DOCX Chương 2 như trước.
"""
import sys
from pathlib import Path

from docx import Document

DEFAULT_DOCX = Path(
    r"D:\CNTT\NestJs Project\docs\Chuong-2-Phan-Tich-Thiet-Ke-Chuong-Trinh.docx"
)

DOCX = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_DOCX
if not DOCX.exists():
    print(f"KHÔNG TÌM THẤY file: {DOCX}")
    sys.exit(1)
print("Đang kiểm tra:", DOCX.name)

doc = Document(str(DOCX))

print("=== THÔNG TIN CHUNG ===")
print("Số đoạn văn:", len(doc.paragraphs))
print("Số bảng   :", len(doc.tables))
sec = doc.sections[0]
print(f"Khổ giấy  : {sec.page_width.cm:.1f} x {sec.page_height.cm:.1f} cm")
print(f"Lề        : trên {sec.top_margin.cm:.1f} / dưới {sec.bottom_margin.cm:.1f} / "
      f"trái {sec.left_margin.cm:.1f} / phải {sec.right_margin.cm:.1f} cm")

print("\n=== CÁC TIÊU ĐỀ (Heading) ===")
heads = [(p.style.name, p.text.strip()) for p in doc.paragraphs
         if p.style.name.startswith("Heading") and p.text.strip()]
for st, t in heads[:200]:
    lvl = st.replace("Heading ", "H")
    print(f"{lvl:>3} | {t[:95]}")

print("\n=== KIỂM TRA BẢNG ===")
bad = 0
for i, tb in enumerate(doc.tables):
    ncols = len(tb.columns)
    for r in tb.rows:
        if len(r.cells) < ncols:
            bad += 1
print("Bảng có cột lệch:", bad)
print("Tổng số dòng bảng:", sum(len(tb.rows) for tb in doc.tables))

# Bảng mẫu: bảng lớn nhất
biggest = max(doc.tables, key=lambda t: len(t.rows))
print(f"Bảng lớn nhất: {len(biggest.rows)} dòng x {len(biggest.columns)} cột")
print("Header:", [c.text.strip()[:28] for c in biggest.rows[0].cells])

print("\n=== KIỂM TRA NỘI DUNG SÓT MARKDOWN ===")
import re
full = "\n".join(p.text for p in doc.paragraphs)
for tb in doc.tables:
    for r in tb.rows:
        for c in r.cells:
            full += "\n" + c.text
leftover = {
    "** (bold)": full.count("**"),
    "` (backtick)": full.count("`"),
    "heading #": len(re.findall(r"^#{1,6} ", full, re.M)),
    "pipe table |": len([l for l in full.splitlines() if l.strip().startswith("|")]),
    "](": full.count("]("),
}
for k, v in leftover.items():
    print(f"  {k:15} -> {v}")

print("\n=== KIỂM TRA TIẾNG VIỆT ===")
viet = sum(1 for ch in full if ord(ch) > 127)
print("Ký tự ngoài ASCII:", viet, "->", "OK" if viet > 5000 else "CẢNH BÁO")
print("Đầu văn bản:", repr(doc.paragraphs[0].text[:60]))

print("\n=== CÁC MỤC LỚN (Heading 2) CÓ MẶT ===")
h2 = [t for st, t in heads if st == "Heading 2"]
if not h2:
    print("  CẢNH BÁO: không thấy Heading 2 nào")
for t in h2:
    print(f"  OK  {t[:80]}")

print("\n=== FONT/PARAGRAPH KIỂM TRA ===")
n = doc.styles["Normal"]
print("Style Normal:", n.font.name, n.font.size.pt if n.font.size else None,
      "line_spacing=", n.paragraph_format.line_spacing)
