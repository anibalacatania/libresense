// Genera los manuales en PDF: manual/LibreSense-manual.pdf (castellano, p1…p5.html) y
// manual/LibreSense-manual-en.pdf (inglés, en/p1…p5.html con la cabecera en/_cabecera.html). Necesita playwright y la fuente Inter.
// Uso: node manual/fuente/generar_pdf.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const pie = t => `<div style="width:100%;font-size:7.5pt;color:#9ca3af;font-family:Inter,sans-serif;padding:0 18mm;display:flex;justify-content:space-between"><span>LibreSense · ${t}</span><span class="pageNumber"></span></div>`;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const partes = [1, 2, 3, 4, 5];
  const versiones = [
    { html: 'manual.html', pdf: 'LibreSense-manual.pdf', pie: 'Manual de uso', texto: () => partes.map(i => fs.readFileSync(path.join(__dirname, `p${i}.html`), 'utf8')).join('') },
    { html: 'manual_en.html', pdf: 'LibreSense-manual-en.pdf', pie: 'User manual',
      texto: () => fs.readFileSync(path.join(__dirname, 'en', '_cabecera.html'), 'utf8') + partes.map(i => fs.readFileSync(path.join(__dirname, 'en', `p${i}.html`), 'utf8')).join('') },
  ];
  for (const v of versiones) {
    // une las partes en un solo HTML junto a img/
    fs.writeFileSync(path.join(__dirname, v.html), v.texto());
    await p.goto('file://' + path.join(__dirname, v.html), { waitUntil: 'networkidle' });
    await p.pdf({ path: path.join(__dirname, '..', v.pdf), format: 'A4', printBackground: true, preferCSSPageSize: true,
      displayHeaderFooter: true, headerTemplate: '<div></div>', footerTemplate: pie(v.pie) });
    console.log(v.pdf);
  }
  await b.close();
})();
