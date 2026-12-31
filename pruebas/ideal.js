// Perfil ideal: el organizador crea el estudio (atributos), cada consumidor da su agrado y, por atributo, la intensidad
// percibida y la ideal; el análisis muestra el desvío del ideal (t pareada), el mapa con los ideales, la consistencia y
// las penalidades; resultados, informe y la versión en inglés.
const { chromium } = require('playwright');
const { DIR, afirmar } = require('./comun');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 }, acceptDownloads: true }); ctx.setDefaultTimeout(10000);
  const ruta = c => c.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  await ruta(ctx);
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push('admin: ' + e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }

  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="ideal"]');
  afirmar(await p.locator('[data-info-ideal]').count() === 1, 'el formulario explica la técnica');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'Perfil ideal jugos'); await p.fill('textarea.h-40', 'Jugo A\nJugo B\nJugo C\nJugo D');
  const n = p.locator('input[type=number]'); await n.nth(0).fill('1'); await n.nth(1).fill('4'); await n.nth(2).fill('8');
  await p.fill('textarea.h-56', 'Dulzor\nAcidez\nFrutado');
  await p.screenshot({ path: 'ideal_formulario.png', fullPage: true });
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  const cods = await p.evaluate(id => { const st = JSON.parse(localStorage.getItem('__falso')); const o = {};
    st.docs[`estudios/${id}/privado/diseno`].filas.forEach(t => { const [, V, , C, N] = t.split('|'); o[`${V}|${C}`] = N; }); return o; }, eid);

  // productos (dulzor, acidez, frutado) y un ideal común con variaciones; el agrado baja con la distancia al ideal
  const perfil = { 'Jugo A': [8, 3, 6], 'Jugo B': [4, 7, 5], 'Jugo C': [6, 5, 8], 'Jugo D': [3, 3, 3] };
  const ideal = [6, 4, 8];
  for (let k = 1; k <= 8; k++) {
    const v = 'V' + k, q = await ctx.newPage(); q.on('pageerror', e => err.push(v + ': ' + e.message)); await q.setViewportSize({ width: 420, height: 900 });
    await q.goto('http://app/index.html?e=' + eid); await q.click(`button:text-is("${v}")`); await q.click('[data-sesion="S1"]');
    for (let i = 0; i < 4; i++) {
      await q.waitForSelector('[data-eval-ideal]');
      if (k === 1 && i === 0) {
        afirmar(await q.locator('[data-atributo-ideal] [data-escala-ideal]').count() === 6, 'dos escalas por atributo: la muestra y el ideal');
        await q.click('text=/Enviar y continuar/');
        afirmar(/Falta indicar cuánto te gusta/.test(await q.textContent('body')), 'no deja seguir sin el agrado');
      }
      const prod = cods[`${v}|${(await q.textContent('.text-4xl')).trim()}`];
      const ru = (x, s) => { const r = Math.max(0, Math.min(10, Math.round((x + Math.sin(k * 3 + i + s) * 0.6) * 10) / 10)); return r === 5 ? 5.1 : r; };   // 5 = la posición de la barra sin tocar
      const y = perfil[prod].map((x, j) => ru(x, j)), z = ideal.map((x, j) => ru(x + (k % 3 - 1) * 0.5, j + 5));
      const dist = Math.sqrt(y.reduce((s, x, j) => s + (x - z[j]) ** 2, 0));
      await q.click(`[data-agrado="${Math.max(1, Math.min(9, Math.round(9 - dist * 0.9)))}"]`);
      if (k === 1 && i === 0) {
        await q.click('text=/Enviar y continuar/');
        afirmar(/Falta marcar \(la muestra y tu ideal\): Dulzor, Acidez, Frutado/.test(await q.textContent('body')), 'tampoco sin marcar las escalas');
        await q.screenshot({ path: 'ideal_panelista.png' });
      }
      await q.$$eval('[data-escala-ideal] input[type=range]', (els, vs) => els.forEach((el, j) => {
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, String(vs[j])); el.dispatchEvent(new Event('input', { bubbles: true })); }), y.flatMap((x, j) => [x, z[j]]));
      await q.click('text=/Enviar y continuar|Finalizar sesión/'); await q.waitForTimeout(120);
    }
    await q.waitForSelector('text=/completada/'); await q.waitForTimeout(300); await q.close();
  }

  await p.click('button:text-is("Análisis en vivo")'); await p.waitForSelector('[data-analisis-ideal]');
  const primero = (await p.locator('[data-agrado-ideal] tbody tr').first().textContent());
  afirmar(primero.startsWith('Jugo C'), 'el más aceptado es el más cercano al ideal (Jugo C)');
  afirmar(/^-[\d,]+\*/.test((await p.textContent('[data-celda-ideal="Frutado|Jugo D"]')).trim()), 'al Jugo D le falta frutado (desvío negativo y significativo)');
  afirmar(/^[\d,]+\*/.test((await p.textContent('[data-celda-ideal="Acidez|Jugo B"]')).trim()), 'al Jugo B le sobra acidez');
  afirmar(await p.locator('[data-mapa-ideal] circle').count() >= 4 + 8, 'mapa con los productos y el ideal de cada consumidor');
  afirmar((await p.textContent('[data-mapa-ideal]')).includes('★'), 'y el ideal medio');
  afirmar(/En 8 de 8 consumidores/.test(await p.textContent('[data-consistencia-ideal]')), 'consistencia: el agrado baja con la distancia al ideal');
  afirmar(await p.locator('[data-penalidades-ideal] tbody tr').count() > 0, 'tabla de penalidades');
  await p.selectOption('[data-prod-ideal]', 'Jugo D'); afirmar(await p.locator('[data-barras-ideal] rect').count() === 3, 'perfil de desvíos del producto elegido');
  await p.screenshot({ path: 'ideal_analisis.png', fullPage: true });
  await p.click('button:text-is("Resultados")'); await p.waitForSelector('[data-resultados-ideal]');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-descargar-ideal]')]);
  const lin = require('fs').readFileSync(await dl.path(), 'utf8').trim().split(/\r?\n/);
  afirmar(lin.length === 1 + 32 && lin[0].includes('Dulzor_ideal'), `CSV con agrado, percibido e ideal (${lin.length - 1} filas)`);
  await p.goto('http://app/index.html#admin/informe/' + eid); await p.waitForSelector('text=/Desviación del ideal/');
  afirmar(/Jugo D: le falta .*Frutado/.test(await p.textContent('body')), 'el informe dice qué le falta o le sobra a cada producto');

  const ctxEn = await b.newContext({ locale: 'en-US', viewport: { width: 1250, height: 950 } }); ctxEn.setDefaultTimeout(10000); await ruta(ctxEn);
  const ls = await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))));
  const e = await ctxEn.newPage(); e.on('pageerror', x => err.push('en: ' + x.message));
  await e.goto('http://app/index.html'); await e.evaluate(t => { const o = JSON.parse(t); localStorage.clear(); Object.entries(o).forEach(([k, v]) => localStorage.setItem(k, v)); }, ls);
  await e.goto(`http://app/index.html#admin/e/${eid}/analisis`); await e.reload(); await e.waitForSelector('[data-analisis-ideal]');
  const ES = /\b(de|del|la|las|los|que|con|una|para|por|productos?|consumidores|agrado|ideales|cuánto)\b/i;
  const malos = (await e.$$eval('[data-analisis-ideal] h3, [data-analisis-ideal] p, [data-analisis-ideal] th, [data-analisis-ideal] label', es => es.map(x => x.textContent))).filter(x => ES.test(x.replace(/Jugo [A-D]|Dulzor|Acidez|Frutado/g, '')));
  afirmar(!malos.length, 'el análisis está en inglés' + (malos.length ? ': ' + malos.slice(0, 3).join(' || ') : ''));
  await ctxEn.close();

  console.log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
