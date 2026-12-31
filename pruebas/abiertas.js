// Preguntas abiertas: descripción libre (6 panelistas, 3 vinos), revisión de términos (unir, renombrar, excluir,
// guardar), χ² por celda, mapa, resultados e informe; "qué gustó / qué no" con agrado; y "hasta 4 palabras".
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
  const crear = async (nombre, modo, nPan, agrado = false) => {
    await p.goto('http://app/index.html#admin'); await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="abierta"]');
    await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', nombre); await p.fill('textarea.h-40', 'Malbec\nCabernet\nTorrontés');
    const n = p.locator('input[type=number]'); await n.nth(0).fill('1'); await n.nth(1).fill('3'); await n.nth(2).fill(String(nPan));
    await p.click(`[data-ab-modo="${modo}"]`); if (agrado) await p.check('[data-ab-agrado]');
    if (modo === 'libre') await p.screenshot({ path: 'abiertas_formulario.png', fullPage: true });
    await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
    const eid = (await p.evaluate(() => location.hash)).split('/')[2];
    const cods = await p.evaluate(id => { const st = JSON.parse(localStorage.getItem('__falso')); const o = {};
      st.docs[`estudios/${id}/privado/diseno`].filas.forEach(t => { const [, V, , C, N] = t.split('|'); o[`${V}|${C}`] = N; }); return o; }, eid);
    return { eid, cods };
  };
  const responder = async (E, v, fn) => {
    const q = await ctx.newPage(); q.on('pageerror', e => err.push(v + ': ' + e.message)); await q.setViewportSize({ width: 420, height: 900 });
    await q.goto('http://app/index.html?e=' + E.eid); await q.click(`button:text-is("${v}")`); await q.click('[data-sesion="S1"]');
    for (let i = 0; i < 3; i++) {
      await q.waitForSelector('[data-abierta]');
      await fn(q, E.cods[`${v}|${(await q.textContent('.text-4xl')).trim()}`], i);
      await q.click('text=/Enviar y continuar|Finalizar sesión/'); await q.waitForTimeout(120);
    }
    await q.waitForSelector('text=/completada/'); await q.waitForTimeout(400); await q.close();
  };

  // ---------- 1. descripción libre
  const textos = {
    Malbec: ['Muy frutado, un poco ácido', 'Frutal y ácido', 'fruta roja, demasiado ácido', 'Frutado. Suave', 'frutos rojos, acidez', 'Frutado con algo de madera'],
    Cabernet: ['Madera y amargo', 'amaderado, tánico', 'Notas de madera, amargor', 'madera tostada, amargo', 'Muy amargo', 'madera'],
    'Torrontés': ['Floral, dulce', 'flores blancas y dulzor', 'Floral, muy dulce', 'dulce, sedoso', 'Aroma floral', 'nada'],
  };
  const E = await crear('Comentarios libres', 'libre', 6);
  for (let k = 1; k <= 6; k++) await responder(E, 'V' + k, async (q, prod, i) => {
    if (k === 1 && i === 0) {
      await q.click('text=/Enviar y continuar/');
      afirmar(/Escribí algo sobre la muestra/.test(await q.textContent('body')), 'la respuesta es obligatoria');
      await q.screenshot({ path: 'abiertas_panelista.png' });
    }
    await q.fill('[data-texto-libre]', textos[prod][k - 1]);
  });
  await p.click('button:text-is("Análisis en vivo")'); await p.waitForSelector('[data-analisis-abiertas]');
  const grupo = async n => (await p.locator(`[data-grupo="${n}"]`).count()) ? (await p.textContent(`[data-grupo="${n}"]`)) : '';
  const fr = await grupo('Frutado');
  afirmar(/frutal/.test(fr) && /fruta roja|frutos rojos/.test(await grupo('Frutos rojos') + await grupo('Fruta roja')), 'agrupa frutado / frutal y fruta roja / frutos rojos: ' + fr.replace(/\s+/g, ' ').slice(0, 80));
  afirmar(/acidez/.test(await grupo('Ácido')) && (await grupo('Demasiado ácido')) !== '', '“acidez” va con “ácido”, y “demasiado ácido” queda aparte');
  afirmar(/amargor/.test(await grupo('Amargo')) && /dulzor/.test(await grupo('Dulce')), 'amargo / amargor y dulce / dulzor juntos');
  // unir "Frutos rojos" con "Frutado", renombrar, excluir "Suave"
  const fr2 = (await p.locator('[data-grupo="Frutos rojos"]').count()) ? 'Frutos rojos' : 'Fruta roja';
  await p.check(`[data-grupo="Frutado"] input[type=checkbox]`); await p.check(`[data-grupo="${fr2}"] input[type=checkbox]`); await p.click('[data-unir-terminos]');
  afirmar(/frutos rojos|fruta roja/.test(await grupo('Frutado')) && (await p.locator(`[data-grupo="${fr2}"]`).count()) === 0, 'unir dos términos');
  await p.click('[data-grupo="Frutado"] [data-renombrar]'); await p.fill('[data-renombrar-input]', 'Fruta'); await p.press('[data-renombrar-input]', 'Enter');
  afirmar((await p.locator('[data-grupo="Fruta"]').count()) === 1, 'renombrar un término');
  await p.click('[data-grupo="Madera"] >> text=/^excluir$/');
  await p.selectOption('[data-minimo]', '2');
  afirmar(!(await p.textContent('[data-tabla-abiertas]')).includes('Madera'), 'un término excluido sale de la tabla');
  const celda = await p.textContent('[data-celda="Fruta|Malbec"]');
  afirmar(/\+\*/.test(celda), 'χ² por celda: “Fruta” caracteriza al Malbec (' + celda + ')');
  afirmar(/\+\*/.test(await p.textContent('[data-celda="Floral|Torrontés"]')), 'y “Floral” al Torrontés');
  afirmar(/χ² global = /.test(await p.textContent('[data-chi2-abiertas]')), 'χ² global');
  afirmar(await p.locator('[data-mapa-abiertas] svg').count() === 1, 'mapa de correspondencias');
  await p.click('[data-guardar-terminos]'); await p.waitForSelector('text=/Términos guardados/');
  await p.screenshot({ path: 'abiertas_analisis.png', fullPage: true });
  await p.reload(); await p.waitForSelector('[data-analisis-abiertas]');
  afirmar((await p.locator('[data-grupo="Fruta"]').count()) === 1 && (await p.textContent('[data-grupo="Madera"]')).includes('volver a incluir'), 'los cambios quedan guardados');
  await p.click('button:text-is("Resultados")'); await p.waitForSelector('[data-resultados-abiertas]');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-descargar-comentarios]')]);
  const lin = require('fs').readFileSync(await dl.path(), 'utf8').trim().split(/\r?\n/);
  afirmar(lin.length === 1 + 18, `CSV con los 18 comentarios originales (${lin.length - 1})`);
  await p.goto('http://app/index.html#admin/informe/' + E.eid); await p.waitForSelector('text=/se describió más que los demás como/');
  afirmar((await p.textContent('body')).includes('Malbec: se describió más que los demás como Fruta'), 'el informe dice qué caracteriza a cada producto');

  // ---------- 2. qué gustó / qué no, con agrado
  const G = await crear('Gustó y no gustó', 'gusta', 2, true);
  for (const v of ['V1', 'V2']) await responder(G, v, async (q, prod, i) => {
    if (v === 'V1' && i === 0) {
      await q.fill('[data-texto-gusta]', 'frutado'); await q.click('text=/Enviar y continuar/');
      afirmar(/Falta indicar cuánto te gusta/.test(await q.textContent('body')), 'pide el agrado');
    }
    await q.click('[data-agrado="7"]'); await q.fill('[data-texto-gusta]', prod === 'Malbec' ? 'frutado' : 'floral'); await q.fill('[data-texto-nogusta]', prod === 'Cabernet' ? 'amargo' : 'nada');
  });
  await p.goto(`http://app/index.html#admin/e/${G.eid}/analisis`); await p.reload(); await p.waitForSelector('[data-analisis-abiertas]');
  await p.selectOption('[data-vista-abiertas]', 'ambas'); await p.selectOption('[data-minimo]', '1');
  const t2 = await p.textContent('[data-tabla-abiertas]');
  afirmar(t2.includes('+ Frutado') && t2.includes('− Amargo'), 'juntando las dos preguntas, los términos llevan + (gustó) y − (no gustó)');
  afirmar((await p.textContent('[data-analisis-abiertas]')).includes('Aceptabilidad (1 a 9)'), 'muestra la aceptabilidad');

  // ---------- 3. hasta 4 palabras
  const W = await crear('Cuatro palabras', 'palabras', 1);
  await responder(W, 'V1', async (q, prod, i) => {
    if (i === 0) afirmar(await q.locator('[data-palabra]').count() === 4, 'cuatro casilleros para palabras');
    await q.fill('[data-palabra="1"]', 'frutado'); await q.fill('[data-palabra="3"]', 'ácido');
  });
  const val = await p.evaluate(id => Object.entries(JSON.parse(localStorage.getItem('__falso')).docs).filter(([k]) => k.startsWith(`estudios/${id}/respuestas/`)).map(([, d]) => d.valores.texto)[0], W.eid);
  afirmar(val === 'frutado; ; ácido', 'las palabras se guardan separadas por punto y coma (' + val + ')');

  // en inglés
  const ctxEn = await b.newContext({ locale: 'en-US', viewport: { width: 1250, height: 950 } }); ctxEn.setDefaultTimeout(10000); await ruta(ctxEn);
  const ls = await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))));
  const e = await ctxEn.newPage(); e.on('pageerror', x => err.push('en: ' + x.message));
  await e.goto('http://app/index.html'); await e.evaluate(t => { const o = JSON.parse(t); localStorage.clear(); Object.entries(o).forEach(([k, v]) => localStorage.setItem(k, v)); }, ls);
  await e.goto(`http://app/index.html#admin/e/${E.eid}/analisis`); await e.reload(); await e.waitForSelector('[data-analisis-abiertas]');
  const ES = /\b(de|del|la|las|los|que|con|una|para|por|productos?|términos?|comentarios|veces|guardar)\b/i;
  const sec = await e.$$eval('[data-analisis-abiertas] > section', ss => ss.slice(0, 3).map(s => [...s.querySelectorAll('h3, p, label, button')].map(x => x.textContent).join(' | ')));
  const malos = sec.join(' | ').split(' | ').filter(x => ES.test(x.replace(/“[^”]*”|\([^)]*\)/g, '')));
  afirmar(!malos.length, 'el análisis está en inglés' + (malos.length ? ': ' + malos.slice(0, 3).join(' || ') : ''));
  await ctxEn.close();

  console.log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
