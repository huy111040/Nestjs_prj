"""Analyse PDF pages by drawing operators (reliable even when fonts are subsetted).

For each page it reports:
  - number of text-showing operators (Tj/TJ)      -> is there text at all?
  - number of image draws (Do) and inline images  -> are there figures?
  - number of path/paint operators                 -> table rules, boxes
  - page area covered estimate is not attempted; the goal is spotting blank pages
    and pages that contain only the footer page number.
"""

import re
import sys
import zlib


def objects(data):
    for m in re.finditer(rb"(\d+)\s+(\d+)\s+obj\b", data):
        start = m.end()
        end = data.find(b"endobj", start)
        if end < 0:
            continue
        body = data[start:end]
        sm = re.search(rb"stream\r?\n", body)
        stream = None
        if sm:
            sstart = sm.end()
            eend = body.find(b"endstream", sstart)
            stream = body[sstart:eend] if eend >= 0 else body[sstart:]
        yield int(m.group(1)), body, stream


def decompress(stream, head):
    if stream is None:
        return b""
    if b"/FlateDecode" in head:
        for trim in (0, 1, 2, 3):
            chunk = stream[: len(stream) - trim] if trim else stream
            try:
                return zlib.decompress(chunk)
            except zlib.error:
                continue
        # try skipping an incomplete tail progressively
        for cut in range(4, 64, 4):
            try:
                return zlib.decompressobj().decompress(stream[: len(stream) - cut])
            except zlib.error:
                continue
        return b""
    return stream


def main(path):
    data = open(path, "rb").read()

    streams = {}
    for num, head, stream in objects(data):
        if stream is not None:
            streams[num] = decompress(stream, head)

    pages = []
    for num, head, _ in objects(data):
        if re.search(rb"/Type\s*/Page\b", head) and b"/Pages" not in head:
            # /Contents may be a single ref or an array of refs
            single = re.search(rb"/Contents\s+(\d+)\s+0\s+R", head)
            array = re.search(rb"/Contents\s*\[(.*?)\]", head, re.S)
            refs = []
            if array:
                refs = [int(x) for x in re.findall(rb"(\d+)\s+0\s+R", array.group(1))]
            elif single:
                refs = [int(single.group(1))]
            pages.append(refs)

    print(f"{len(pages)} page objects, {len(streams)} streams")
    blanks, number_only, empty_figs = [], [], []
    rows = []
    for idx, refs in enumerate(pages, start=1):
        content = b"".join(streams.get(r, b"") for r in refs)
        n_tj = len(re.findall(rb"\bT[Jj]\b", content))
        n_tj_ops = len(re.findall(rb"\]\s*TJ|\)\s*Tj", content))
        n_do = len(re.findall(rb"/\w+\s+Do\b", content))
        n_bi = len(re.findall(rb"\bBI\b", content))
        n_paint = len(re.findall(rb"\b(?:S|s|f|F|f\*|B|b)\b", content))
        n_len = len(content)
        rows.append((idx, n_tj_ops, n_do, n_bi, n_paint, n_len))
        if n_tj_ops == 0 and n_do == 0 and n_bi == 0 and n_paint < 5:
            blanks.append(idx)
        elif n_tj_ops <= 2 and n_paint < 20 and n_do == 0 and n_bi == 0:
            number_only.append(idx)

    print("\npage  textops  images  inlineimg  paint  stream_len")
    for r in rows:
        print(f"{r[0]:4d}  {r[1]:7d}  {r[2]:6d}  {r[3]:9d}  {r[4]:5d}  {r[5]:10d}")

    print(f"\ncompletely blank pages: {blanks}")
    print(f"footer-only pages     : {number_only}")
    print(f"pages with images     : {[r[0] for r in rows if r[2] or r[3]]}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))