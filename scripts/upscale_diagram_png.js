// Re-render a redrawn diagram at a higher pixel density.
//
// Kroki's PNG is 1:1 with the SVG viewBox in CSS px, so a figure that fills 22 cm of
// page height only gets ~78 dpi. Multiplying the diagram's own font size and spacing
// keeps the layout identical on paper while tripling the pixel count (~235 dpi).
//
// Usage: node upscale_diagram_png.js <stem> [factor]

const fs = require('fs');
const path = require('path');

const stem = process.argv[2];
const factor = Number(process.argv[3] || 3);

const src = path.join('_tmp_mermaid', 'final', stem + '.txt');
let code = fs.readFileSync(src, 'utf8');

code = code.replace(/("fontSize"\s*:\s*")(\d+)(px")/g, (m, a, n, b) => a + Math.round(Number(n) * factor) + b);
code = code.replace(
  /("(?:nodeSpacing|rankSpacing|padding|actorMargin|messageMargin|boxMargin|diagramMarginX|diagramMarginY|noteMargin|labelBoxWidth|labelBoxHeight)"\s*:\s*)(\d+)/g,
  (m, a, n) => a + Math.round(Number(n) * factor)
);

const outDir = path.join('_tmp_assets', 'final_png_hi');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(path.join('_tmp_mermaid', 'final_hi'), { recursive: true });

async function post(body) {
  let last = '';
  for (let a = 0; a < 6; a++) {
    try {
      const r = await fetch('https://kroki.io/mermaid/png', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body,
        signal: AbortSignal.timeout(90000),
      });
      if (r.status === 200) return { ok: true, buf: Buffer.from(await r.arrayBuffer()) };
      const err = 'HTTP ' + r.status + ': ' + (await r.text()).slice(0, 160);
      if (r.status === 400) return { ok: false, error: err };
      last = err;
    } catch (e) {
      last = e.cause?.code || e.message;
    }
    await new Promise((s) => setTimeout(s, 2000 * (a + 1)));
  }
  return { ok: false, error: last };
}

(async () => {
  const res = await post(code);
  if (!res.ok) {
    console.log('ERR', stem, res.error);
    process.exit(1);
  }
  fs.writeFileSync(path.join(outDir, stem + '.png'), res.buf);
  fs.writeFileSync(path.join('_tmp_mermaid', 'final_hi', stem + '.txt'), code, { encoding: 'utf8' });
  console.log('OK', stem, res.buf.length, 'bytes');
})();