// Render every mermaid block in docs/chuong-2-phan-tich-thiet-ke.md to PNG through Kroki.
// Usage: node render_diagrams.js <blocksDir> <outDir> <manifestPath>
const fs = require('fs');
const path = require('path');

const blocksDir = process.argv[2];
const outDir = process.argv[3];
const manifestPath = process.argv[4];

fs.mkdirSync(outDir, { recursive: true });

const files = fs.readdirSync(blocksDir).filter((f) => f.endsWith('.txt')).sort();

async function post(code) {
  const delays = [1500, 3500, 7000, 12000];
  let last = '';
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const r = await fetch('https://kroki.io/mermaid/png', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain', 'User-Agent': 'erp-doc-builder/1.0' },
        body: code,
        signal: AbortSignal.timeout(60000),
      });
      if (r.status === 200) {
        const buf = Buffer.from(await r.arrayBuffer());
        return { ok: true, buf };
      }
      last = 'HTTP ' + r.status + ' ' + (await r.text()).slice(0, 200);
    } catch (e) {
      last = e.cause?.code || e.message;
    }
    await new Promise((res) => setTimeout(res, delays[Math.min(attempt, delays.length - 1)]));
  }
  return { ok: false, error: last };
}

(async () => {
  const manifest = [];
  for (const f of files) {
    const code = fs.readFileSync(path.join(blocksDir, f), 'utf8');
    const n = parseInt(f.match(/(\d+)/)[1], 10);
    const res = await post(code);
    const rec = {
      n,
      file: f,
      kind: code.trim().split('\n')[0].trim(),
      lines: code.split('\n').length,
      ok: res.ok,
      error: res.error || '',
      bytes: res.ok ? res.buf.length : 0,
    };
    if (res.ok) {
      const target = path.join(outDir, `diagram_${String(n).padStart(2, '0')}.png`);
      fs.writeFileSync(target, res.buf);
    }
    manifest.push(rec);
    console.log(JSON.stringify(rec));
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  const ok = manifest.filter((m) => m.ok).length;
  console.log(`TOTAL ${manifest.length} blocks, ok=${ok}`);
})();