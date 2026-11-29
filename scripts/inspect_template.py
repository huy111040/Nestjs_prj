"""Inspect template internals: cover area XML, drawings, textboxes, fields, footer, styles defaults."""
import sys, re, zipfile
from docx import Document
from docx.oxml.ns import qn

path = sys.argv[1]
doc = Document(path)

with zipfile.ZipFile(path) as z:
    styles = z.read('word/styles.xml').decode('utf-8')
    footer = z.read('word/footer1.xml').decode('utf-8')
    header = z.read('word/header1.xml').decode('utf-8')
    theme = z.read('word/theme/theme1.xml').decode('utf-8')
    docxml = z.read('word/document.xml').decode('utf-8')

print("=== docDefaults ===")
m = re.search(r'<w:docDefaults>.*?</w:docDefaults>', styles, re.S)
print(m.group(0) if m else 'none')

print("\n=== style: normal / Headings ===")
for sid in ['normal', 'Heading1', 'Heading2', 'Heading3', 'Heading4', 'Footer', 'Header']:
    m = re.search(r'<w:style [^>]*w:styleId="%s".*?</w:style>' % sid, styles, re.S)
    if m:
        print(re.sub(r'\s+', ' ', m.group(0))[:1200])
        print('---')

print("\n=== FOOTER xml ===")
print(re.sub(r'\s+', ' ', footer)[:2500])

print("\n=== HEADER xml ===")
print(re.sub(r'\s+', ' ', header)[:2500])

print("\n=== settings (updateFields?) ===")
with zipfile.ZipFile(path) as z:
    s = z.read('word/settings.xml').decode('utf-8')
print('updateFields' in s, re.sub(r'\s+',' ',s)[:600])

print("\n=== theme fonts ===")
for key in ['majorFont', 'minorFont']:
    m = re.search(r'<a:%s>.*?<a:latin typeface="([^"]*)"' % key, theme, re.S)
    print(key, m.group(1) if m else None)

print("\n=== drawings / textboxes / fields in document ===")
print("drawing count:", docxml.count('<w:drawing>'))
print("pict count:", docxml.count('<w:pict>'))
print("txbxContent count:", docxml.count('txbxContent'))
print("fldChar count:", docxml.count('fldChar'))
print("instrText count:", docxml.count('instrText'))
print("sectPr count:", docxml.count('<w:sectPr'))

print("\n=== body children order (first 60) ===")
body = doc.element.body
for i, ch in enumerate(list(body)[:60]):
    tag = ch.tag.split('}')[-1]
    txt = ''
    if tag == 'p':
        txt = ''.join(t.text or '' for t in ch.iter(qn('w:t')))[:70]
        has_draw = 'w:drawing' in ch.xml or 'w:pict' in ch.xml
        print(i, tag, 'draw=%s' % has_draw, repr(txt))
    else:
        print(i, tag, repr(txt))

print("\n=== tail children (last 25) ===")
kids = list(body)
for i, ch in enumerate(kids[-25:]):
    tag = ch.tag.split('}')[-1]
    txt = ''.join(t.text or '' for t in ch.iter(qn('w:t')))[:70]
    print(len(kids) - 25 + i, tag, repr(txt))

print("\n=== rels for images ===")
with zipfile.ZipFile(path) as z:
    rels = z.read('word/_rels/document.xml.rels').decode('utf-8')
for m in re.finditer(r'<Relationship [^>]*>', rels):
    if 'image' in m.group(0) or 'oleObject' in m.group(0):
        print(m.group(0))