"""Markdown reader for the report chapters.

Parses the project markdown into a flat list of blocks:

    ("h1"|"h2"|"h3"|"h4", text)
    ("p", text)                  - a paragraph (inline markdown kept for the renderer)
    ("bullets", [text, ...])
    ("numbers", [text, ...])
    ("code", text, lang)         - fenced block that is not mermaid
    ("mermaid", code)            - fenced mermaid block
    ("table", rows)              - rows[0] is the header
    ("quote", text)              - > blockquote (paragraph text, markers stripped)

Inline markdown (**, `, *) is preserved inside text so the renderer can style runs.
"""

import re

FENCE = re.compile(r"^\s*```")


def _split_table(line):
    """Split a pipe-table row, honouring escaped pipes \\| and inline code spans."""
    line = line.strip()
    if line.startswith("|"):
        line = line[1:]
    if line.endswith("|") and not line.endswith("\\|"):
        line = line[:-1]
    cells, buf, in_code = [], [], False
    i = 0
    while i < len(line):
        ch = line[i]
        if ch == "\\" and i + 1 < len(line) and line[i + 1] == "|":
            buf.append("|")
            i += 2
            continue
        if ch == "`":
            in_code = not in_code
            buf.append(ch)
            i += 1
            continue
        if ch == "|" and not in_code:
            cells.append("".join(buf).strip())
            buf = []
            i += 1
            continue
        buf.append(ch)
        i += 1
    cells.append("".join(buf).strip())
    return cells


def _is_separator(line):
    s = line.strip()
    return bool(re.fullmatch(r"\|?[\s:|-]+\|?", s)) and "-" in s


def parse_markdown(text):
    lines = text.replace("\r\n", "\n").split("\n")
    blocks = []
    i = 0
    n = len(lines)
    while i < n:
        line = lines[i]
        stripped = line.strip()

        # blank
        if not stripped:
            i += 1
            continue

        # horizontal rule
        if re.fullmatch(r"-{3,}|\*{3,}|_{3,}", stripped):
            i += 1
            continue

        # fence
        if FENCE.match(line):
            lang = stripped[3:].strip()
            j = i + 1
            buf = []
            while j < n and not FENCE.match(lines[j]):
                buf.append(lines[j])
                j += 1
            code = "\n".join(buf)
            blocks.append(("mermaid", code) if lang == "mermaid" else ("code", code, lang))
            i = j + 1
            continue

        # heading
        m = re.match(r"^(#{1,6})\s+(.*)$", stripped)
        if m:
            level = len(m.group(1))
            blocks.append((f"h{min(level, 4)}", m.group(2).strip()))
            i += 1
            continue

        # blockquote (may span several > lines; treat each contiguous run as one paragraph set)
        if stripped.startswith(">"):
            buf = []
            while i < n and lines[i].strip().startswith(">"):
                buf.append(re.sub(r"^\s*>\s?", "", lines[i]).strip())
                i += 1
            joined = " ".join(x for x in buf if x)
            if joined:
                blocks.append(("quote", joined))
            continue

        # table
        if "|" in line and i + 1 < n and _is_separator(lines[i + 1]) and "|" in lines[i + 1]:
            header = _split_table(line)
            j = i + 2
            rows = [header]
            while j < n and lines[j].strip().startswith("|"):
                rows.append(_split_table(lines[j]))
                j += 1
            width = len(header)
            rows = [r + [""] * (width - len(r)) if len(r) < width else r[:width] for r in rows]
            blocks.append(("table", rows))
            i = j
            continue

        # lists (ul or ol); nested items are flattened but keep indentation info
        m_ul = re.match(r"^(\s*)[-*+]\s+(.*)$", line)
        m_ol = re.match(r"^(\s*)(\d+)[.)]\s+(.*)$", line)
        if m_ul or m_ol:
            ordered = bool(m_ol)
            items = []
            while i < n:
                cur = lines[i]
                mu = re.match(r"^(\s*)[-*+]\s+(.*)$", cur)
                mo = re.match(r"^(\s*)(\d+)[.)]\s+(.*)$", cur)
                if mu:
                    depth = len(mu.group(1)) // 2
                    items.append((depth, mu.group(2).strip()))
                elif mo:
                    depth = len(mo.group(1)) // 2
                    items.append((depth, mo.group(3).strip()))
                elif cur.strip() and not cur.strip().startswith(("|", "```", "#", ">")):
                    # continuation line of the previous item
                    if items:
                        depth, txt = items[-1]
                        items[-1] = (depth, txt + " " + cur.strip())
                    else:
                        break
                else:
                    break
                i += 1
            blocks.append(("numbers" if ordered else "bullets", items))
            continue

        # paragraph: gather until blank / block start
        buf = [stripped]
        j = i + 1
        while j < n:
            cur = lines[j]
            cs = cur.strip()
            if (
                not cs
                or FENCE.match(cur)
                or re.match(r"^#{1,6}\s", cs)
                or cs.startswith(">")
                or re.match(r"^(\s*)([-*+]|\d+[.)])\s+", cur)
                or ("|" in cur and j + 1 < n and _is_separator(lines[j + 1]))
            ):
                break
            buf.append(cs)
            j += 1
        blocks.append(("p", " ".join(buf)))
        i = j

    return blocks


def plain(text):
    """Strip inline markdown for measurement / TOC purposes."""
    t = text.replace("`", "")
    t = t.replace("**", "")
    t = re.sub(r"(?<![\w*])\*(?!\s)([^*]+?)\*(?![\w*])", r"\1", t)
    t = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", t)
    return t