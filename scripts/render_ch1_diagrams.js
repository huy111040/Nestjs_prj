// Render the two chapter-1 diagrams (drawn for this report) through Kroki.
const fs = require('fs');

async function render(codeFile, outFile) {
  const code = fs.readFileSync(codeFile, 'utf8');
  for (let a = 0; a < 5; a++) {
    try {
      const r = await fetch('https://kroki.io/mermaid/png', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: code,
        signal: AbortSignal.timeout(60000),
      });
      if (r.status === 200) {
        fs.writeFileSync(outFile, Buffer.from(await r.arrayBuffer()));
        console.log(outFile, 'OK', fs.statSync(outFile).size);
        return;
      }
      console.log(outFile, 'HTTP', r.status, (await r.text()).slice(0, 200));
    } catch (e) {
      console.log(outFile, 'ERR', e.cause?.code || e.message);
    }
    await new Promise((s) => setTimeout(s, 2000 * (a + 1)));
  }
}

(async () => {
  await render('_tmp_mermaid/blocks/ch1_architecture.txt', '_tmp_assets/ch1_diagrams/hinh_1_1.png');
  await render('_tmp_mermaid/blocks/ch1_lifecycle.txt', '_tmp_assets/ch1_diagrams/hinh_1_2.png');
})();