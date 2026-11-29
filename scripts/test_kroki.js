const fs = require('fs');

async function post(code, label) {
  const url = 'https://kroki.io/mermaid/png';
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: code,
      signal: AbortSignal.timeout(45000),
    });
    const buf = Buffer.from(await r.arrayBuffer());
    console.log(label, '=>', r.status, 'bytes', buf.length);
    if (r.status !== 200) {
      console.log('   body:', buf.toString('utf8').slice(0, 300));
    } else {
      fs.writeFileSync(process.argv[2] + '/' + label + '.png', buf);
    }
  } catch (e) {
    console.log(label, 'ERR', e.cause?.code || e.message);
  }
}

(async () => {
  await post('graph TD; A[NestJS]-->B[Module]; B-->C[Controller];', 'ascii_simple');
  await post('graph TD\n  A["Kho trung tâm"] --> B["Cửa hàng 1"]\n  A --> C["Cửa hàng 2"]', 'viet_simple');
  await post(fs.readFileSync(process.argv[3], 'utf8'), 'viet_block1');
})();