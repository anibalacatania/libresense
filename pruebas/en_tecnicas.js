const { chromium } = require('playwright');
const fs = require('fs');
const { DIR } = require('./comun');
const { ids, estado } = JSON.parse(fs.readFileSync(require('./comun').ESTADO_EN, 'utf8'));
const ES = /\b(de|del|la|las|los|que|con|una|muestras?|sesi[oó]n|toc[aá]|eleg[ií]|prob[aá]|marc[aá]|enviar|siguiente|volver|panelista|cu[aá]nto|gusta|falta|t[eé]rminos|descriptores|hoja|grupo|ficha|jurado|ordenar|anot[aá]|palabras|nombre|c[oó]digo|pregunta|obligatoria|empezar|listo)\b/i;
(async () => {
  const b = await chromium.launch(); const err = [];
  const ctx = await b.newContext({ locale: 'en-US', viewport: { width: 430, height: 950 } });
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const q = await ctx.newPage(); q.on('pageerror', e => err.push(e.message));
  await q.goto('http://app/index.html'); await q.evaluate(s => { localStorage.setItem('__falso', s); }, JSON.stringify(estado));
  const texto = async () => (await q.evaluate(() => document.body.innerText)).replace(/\n+/g, ' ¦ ');
  const sospechosos = t => t.split(' ¦ ').filter(x => ES.test(x) && !/prueba|Producto|Testigo|Nuevo|Frutal|Tostado|Dulce|Ácido|Amargo|Aroma|Boca|Sí|¿Te gustó|Puntaje|Elegí$/.test(x));
  const clic = async (sel) => { const e = await q.$(sel); if (e) { await e.click().catch(() => {}); await q.waitForTimeout(350); return true; } return false; };
  const informe = {};
  for (const [k, eid] of Object.entries(ids)) {
    await q.goto('http://app/index.html?e=' + eid); await q.waitForTimeout(700);
    const pasos = [];
    pasos.push(await texto());
    if (await q.$('input[aria-label="Access code"]')) { await q.fill('input[aria-label="Access code"]', 'ABC123'); await clic('button:has-text("Enter"), button[type=submit]'); pasos.push(await texto()); }
    if (await q.$('#nombre-panelista')) { await clic('button:has-text("Start")'); pasos.push(await texto()); await q.fill('#nombre-panelista', 'Ana Test'); await clic('button:has-text("Start")'); pasos.push(await texto()); }
    else if (k !== 'form') { await clic('button:text-is("V1")'); pasos.push(await texto()); }
    if (k === 'form') { await clic('[data-enviar-formulario]'); pasos.push(await texto()); }
    else {
      await clic('[data-sesion]'); pasos.push(await texto());
      if (k === 'cataideal') { await clic('button:has-text("Send and start")'); pasos.push(await texto()); }
      // intentar enviar vacío y avanzar
      for (const s of ['button:has-text("Send and continue")', 'button:has-text("Finish session")', 'button:has-text("Rank the samples")', 'button:has-text("Done")', 'button:has-text("Review and send")', 'button:has-text("Next")']) await clic(s);
      pasos.push(await texto());
    }
    await q.screenshot({ path: `en_${k}.png`, fullPage: true });
    informe[k] = [...new Set(pasos.flatMap(sospechosos))];
  }
  for (const [k, v] of Object.entries(informe)) console.log(`\n== ${k}: ${v.length ? v.join(' || ') : '(ok)'}`);
  console.log('\nerrores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
