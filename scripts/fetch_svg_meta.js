// Fetch the SVG version of each mermaid block, extract viewBox + font sizes,
// then compute the Word display scale needed to keep diagram text legible.
const fs = require('fs');
const path = require('path');

const blocksDir = process.argv[2];
const outDir = process.argv[3];

fs.mkdirSync(outDir, { recursive: true });

async function postSvg(code) {
  for (let a = 0; a < 5; a++) {
    try {
      const r = await fetch('https://kroki.io/mermaid/svg', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain', 'User-Agent': 'erp-doc-builder/1.0' },
        body: code,
        signal: AbortSignal.timeout(60000),
      });
      if (r.status === 200) return await r.text();
      await new Promise((s) => setTimeout(s, 2000 * (a + 1)));
    } catch (e) {
      await new Promise((s) => setTimeout(s, 2000 * (a + 1)));
    }
  }
  return null;
}

(async () => {
  const files = fs.readdirSync(blocksDir).filter((f) => f.endsWith('.txt')).sort();
  const rows = [];
  for (const f of files) {
    const n = parseInt(f.match(/(\d+)/)[1], 10);
    const code = fs.readFileSync(path.join(blocksDir, f), 'utf8');
    const svg = await postSvg(code);
    if (!svg) {
      rows.push({ n, ok: false });
      console.log(JSON.stringify({ n, ok: false }));
      continue;
    }
    fs.writeFileSync(path.join(outDir, `diagram_${String(n).padStart(2, '0')}.svg`), svg, 'utf8');
    const vb = svg.match(/viewBox="([^"]+)"/);
    const [vx, vy, vw, vh] = vb ? vb[1].split(/\s+/).map(Number) : [0, 0, 0, 0];
    // collect font sizes (mermaid puts font-size on <text> or via style)
    const sizes = [...svg.matchAll(/font-size:\s*([\d.]+)px/g)].map((m) => Number(m[1]));
    const svgWMatch = svg.match(/<svg[^>]*?\swidth="([\d.]+)(?:px)?"/);
    const svgW = svgWMatch ? [Number(svgWMatch[1])] : [];
    const maxFont = sizes.length ? Math.max(...sizes) : 16;
    const minFont = sizes.length ? Math.min(...sizes) : 16;
    rows.push({
      n,
      ok: true,
      viewBox: [vw, vh],
      svgWidth: svgW[0] || null,
      maxFont,
      minFont,
      textCount: (svg.match(/<text/g) || []).length,
      svgBytes: svg.length,
    });
    console.log(JSON.stringify(rows[rows.length - 1]));
  }
  fs.writeFileSync(path.join(outDir, 'svg_meta.json'), JSON.stringify(rows, null, 2), 'utf8');
})();