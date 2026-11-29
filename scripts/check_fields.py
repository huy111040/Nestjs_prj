import re
import zipfile

path = r"D:\CNTT\NestJs Project\_tmp_out\Bao_cao_tieu_luan_NestJS_Hoan_chinh.docx"
z = zipfile.ZipFile(path)

settings = z.read("word/settings.xml").decode("utf-8")
print("updateFields present:", "updateFields" in settings)
m = re.search(r"<w:updateFields[^>]*/>", settings)
print("element:", m.group(0) if m else None)

doc = z.read("word/document.xml").decode("utf-8")
print("TOC instructions:", re.findall(r"<w:instrText[^>]*>([^<]*TOC[^<]*)</w:instrText>", doc))
print("outlineLvl elements:", doc.count("<w:outlineLvl"))

# does the TOC use heading styles or direct outline levels? Word's TOC \o uses outline levels
# which we set directly, so it works. Confirm the count of paragraphs carrying them.
print("w:val levels used:", sorted(set(re.findall(r'<w:outlineLvl w:val="(\d+)"', doc))))

print("\nmedia files:", len([n for n in z.namelist() if n.startswith("word/media/")]))
tot = sum(z.getinfo(n).file_size for n in z.namelist() if n.startswith("word/media/"))
print(f"media total: {tot/1024/1024:.2f} MB")
print("docx size:", round(len(open(path, "rb").read()) / 1024 / 1024, 2), "MB")