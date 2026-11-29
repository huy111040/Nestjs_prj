"""Extract text per page from a PDF without external libraries.

Handles the common case LibreOffice produces: Flate-compressed content streams with
Tj/TJ text operators and a ToUnicode-less simple encoding. Falls back to reporting the
page's raw operator count when text cannot be decoded, so callers can at least see
whether a page is empty.
"""

import re
import sys
import zlib


def iter_objects(data):
    """Yield (obj_number, dict_bytes, stream_bytes_or_None) for every indirect object."""
    for m in re.finditer(rb"(\d+)\s+(\d+)\s+obj\b", data):
        start = m.end()
        end = data.find(b"endobj", start)
        if end < 0:
            continue
        body = data[start:end]
        stream = None
        sm = re.search(rb"stream\r?\n", body)
        if sm:
            sstart = sm.end()
            eend = body.find(b"endstream", sstart)
            stream = body[sstart:eend] if eend >= 0 else body[sstart:]
        yield int(m.group(1)), body, stream


def decode_stream(stream, dict_bytes):
    if stream is None:
        return None
    if b"/FlateDecode" in dict_bytes:
        for trim in (0, 1, 2):
            try:
                return zlib.decompress(stream[: len(stream) - trim] if trim else stream)
            except zlib.error:
                continue
        return None
    return stream


def text_from_content(content):
    """Pull readable strings out of a PDF content stream."""
    if content is None:
        return ""
    out = []
    # (text) Tj   and   [(a)(b)] TJ  and  <hex> Tj
    for m in re.finditer(rb"\((?:[^()\\]|\\.)*\)", content):
        raw = m.group(0)[1:-1]
        raw = raw.replace(rb"\(", b"(").replace(rb"\)", b")").replace(rb"\\", b"\\")
        out.append(raw)
    for m in re.finditer(rb"<([0-9A-Fa-f\s]+)>\s*Tj", content):
        hexs = re.sub(rb"\s+", b"", m.group(1))
        try:
            out.append(bytes.fromhex(hexs.decode()))
        except ValueError:
            pass
    return b" ".join(out)


def main(path):
    data = open(path, "rb").read()

    # page objects, in order of appearance
    pages = []
    for num, dict_bytes, _ in iter_objects(data):
        if b"/Type" in dict_bytes and b"/Page" in dict_bytes and b"/Pages" not in dict_bytes:
            cm = re.search(rb"/Contents\s+(\d+)\s+0\s+R", dict_bytes)
            pages.append((num, int(cm.group(1)) if cm else None))

    contents = {}
    for num, dict_bytes, stream in iter_objects(data):
        if stream is not None:
            contents[num] = decode_stream(stream, dict_bytes)

    print(f"{len(pages)} pages found")
    empty = []
    for idx, (pnum, cnum) in enumerate(pages, start=1):
        raw = contents.get(cnum) if cnum is not None else None
        txt = text_from_content(raw)
        # try to interpret as latin-1; Vietnamese diacritics may not survive
        try:
            s = txt.decode("utf-8")
        except UnicodeDecodeError:
            s = txt.decode("latin-1")
        s = re.sub(r"\s+", " ", s).strip()
        if len(s) < 5:
            empty.append(idx)
        first = s[:90]
        print(f"p{idx:03d}: len={len(s):5d} {first!r}")

    print(f"\npages with almost no text: {empty}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))