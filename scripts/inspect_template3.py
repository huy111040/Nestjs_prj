"""Inspect template page breaks, cover text, and the placeholder block to be replaced."""
import re
import sys
import zipfile
from docx import Document
from docx.oxml.ns import qn

path = sys.argv[1]
doc = Document(path)
body = doc.element.body
kids = list(body)

print("=== page breaks / lastRendered ===")
with zipfile.ZipFile(path) as z:
    xml = z.read('word/document.xml').decode('utf-8')
print('w:br type=page:', len(re.findall(r'<w:br w:type="page"\s*/>', xml)))
print('lastRenderedPageBreak:', xml.count('lastRenderedPageBreak'))
print('pageBreakBefore:', xml.count('<w:pageBreakBefore'))

print("\n=== all text incl. textboxes (cover) ===")
for i, ch in enumerate(kids):
    if ch.tag.endswith('}p'):
        t = ''.join(x.text or '' for x in ch.iter(qn('w:t')))
        if t.strip():
            print(i, repr(t))
print("\n=== text inside textboxes (txbxContent) ===")
for i, tb in enumerate(body.iter(qn('w:txbxContent'))):
    t = ' / '.join(''.join(x.text or '' for x in p.iter(qn('w:t'))) for p in tb.iter(qn('w:p')))
    print(i, repr(t))

print("\n=== index map around Phần 2 / chapters ===")
for i, ch in enumerate(kids):
    tag = ch.tag.split('}')[-1]
    if tag == 'p':
        t = ''.join(x.text or '' for x in ch.iter(qn('w:t')))
        if any(k in t for k in ['Phần 2', 'CHƯƠNG', 'Yêu cầu', 'Phần 3', 'Tên chương', 'Nội dung:', 'Font chữ']):
            print(i, tag, repr(t[:80]))
    else:
        print(i, tag)

print("\n=== images in header/footer ===")
with zipfile.ZipFile(path) as z:
    for n in z.namelist():
        if n.startswith('word/media/'):
            print(' ', n, z.getinfo(n).file_size)