// Probe Kroki for a scale/resolution parameter so diagrams print crisply.
const fs = require('fs');

async function tryUrl(url, label) {
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'graph TD; A[NestJS]-->B[Module];',
      signal: AbortSignal.timeout(30000),
    });
    if (r.status !== 200) { console.log(label, 'HTTP', r.status, (await r.text()).slice(0, 120)); return; }
    const buf = Buffer.from(await r.arrayBuffer());
    fs.writeFileSync(`_tmp_assets/agent_test/probe_${label}.png`, buf);
    console.log(label, 'OK', buf.length, 'bytes');
  } catch (e) {
    console.log(label, 'ERR', e.cause?.code || e.message);
  }
}

(async () => {
  fs.mkdirSync('_tmp_assets/agent_test', { recursive: true });
  await tryUrl('https://kroki.io/mermaid/png', 'plain');
  await tryUrl('https://kroki.io/mermaid/png?scale=3', 'scale3');
  await tryUrl('https://kroki.io/mermaid/png?dpi=300', 'dpi300');
})();