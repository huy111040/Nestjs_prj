// Render every redrawn diagram in _tmp_mermaid/final to PNG (white background).
const fs = require('fs');
const path = require('path');

const BLOCKS = path.join('_tmp_mermaid', 'final');
const OUT = path.join('_tmp_assets', 'final_png');
fs.mkdirSync(OUT, { recursive: true });

async function post(code) {
  for (let a = 0; a < 6; a++) {
    try {
      const r = await fetch('https://kroki.io/mermaid/png', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: code,
        signal: AbortSignal.timeout(60000),
      });
      if (r.status === 200) return { ok: true, buf: Buffer.from(await r.arrayBuffer()) };
      const err = 'HTTP ' + r.status + ': ' + (await r.text()).slice(0, 160);
      if (r.status === 400) return { ok: false, error: err }; // syntax error, no retry
      last = err;
    } catch (e) {
      last = e.cause?.code || e.message;
    }
    await new Promise((s) => setTimeout(s, 2000 * (a + 1)));
  }
  return { ok: false, error: last };
}

let last = '';
(async () => {
  const files = fs.readdirSync(BLOCKS).filter((f) => f.endsWith('.txt')).sort();
  const manifest = [];
  for (const f of files) {
    if (f.startsWith('calib')) continue; // calibration scratch figure
    const stem = path.basename(f, '.txt');
    const code = fs.readFileSync(path.join(BLOCKS, f), 'utf8');
    const res = await post(code);
    if (res.ok) {
      fs.writeFileSync(path.join(OUT, stem + '.png'), res.buf);
      manifest.push({ stem, ok: true, bytes: res.buf.length });
      console.log('OK ', stem, res.buf.length, 'bytes');
    } else {
      manifest.push({ stem, ok: false, error: res.error });
      console.log('ERR', stem, res.error);
    }
  }
  fs.writeFileSync(
    path.join('_tmp_assets', 'final_png_manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  );
  console.log(`\n${manifest.filter((m) => m.ok).length}/${manifest.length} rendered`);
})();