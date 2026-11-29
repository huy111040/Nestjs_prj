"""Dump the cover paragraph XML and template tail/table details."""
import sys, re, zipfile
from docx import Document
from docx.oxml.ns import qn

path = sys.argv[1]
doc = Document(path)

body = doc.element.body
kids = list(body)

print("=== COVER paragraph (index 1) full XML ===")
p = kids[1]
print(re.sub(r'><', '>\n<', p.xml)[:12000])

print("\n=== SDT (index 44) text ===")
sdt = kids[44]
print(''.join(t.text or '' for t in sdt.iter(qn('w:t')))[:2000])

print("\n=== tables XML sample (first table) ===")
if doc.tables:
    t = doc.tables[0]
    print(re.sub(r'><', '>\n<', t._tbl.tblPr.xml))
    print("--- first row ---")
    print(re.sub(r'><', '>\n<', t.rows[0]._tr.xml)[:6000])

print("\n=== section props ===")
print(re.sub(r'><', '>\n<', kids[-1].xml))