// Perfil de libre elección: el organizador crea el estudio (sin lista fija de descriptores); cada panelista arma su lista
// antes de la primera muestra (y la puede cambiar hasta enviarla), puntúa cada muestra de 0 a 10 con ella; el análisis
// hace el GPA (mapa de consenso, permutaciones, panelistas) y Resultados muestra las listas y descarga los datos.
const { chromium } = require('playwright');
const { DIR, afirmar } = require('./comun');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 }, acceptDownloads: true }); ctx.setDefaultTimeout(10000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push('admin: ' + e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }

  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="libre"]');
  afirmar(await p.locator('[data-info-libre]').count() === 1, 'el formulario explica la técnica');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'Libre elección Malbec'); await p.fill('textarea.h-40', 'Malbec\nCabernet\nSyrah\nBonarda');
  const n = p.locator('input[type=number]'); await n.nth(0).fill('1'); await n.nth(1).fill('4'); await n.nth(2).fill('3');
  await p.fill('textarea.h-32', '# Aroma\nFrutos rojos\nVainilla\n# Boca\nAstringencia');
  await p.screenshot({ path: 'libre_formulario.png', fullPage: true });
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  const codigos = await p.evaluate(id => { const st = JSON.parse(localStorage.getItem('__falso')); const o = {};
    st.docs[`estudios/${id}/privado/diseno`].filas.forEach(t => { const [S, V, , C, N] = t.split('|'); o[`${V}|${C}`] = N; }); return o; }, eid);

  // cada panelista: sus palabras, que dependen de dos dimensiones latentes (fruta y taninos), con su propio uso de la escala
  const lat = { Malbec: [8, 6], Cabernet: [4, 9], Syrah: [6, 4], Bonarda: [9, 2] };
  const panel = {
    V1: { desc: ['Frutado', 'Astringente', 'Color oscuro'], f: ([fr, ta]) => [fr, ta, (fr + ta) / 2] },
    V2: { desc: ['Fruta roja', 'Taninos'], f: ([fr, ta]) => [2 + fr * 0.5, 1 + ta * 0.6] },
    V3: { desc: ['Dulzor', 'Aspereza', 'Madera'], f: ([fr, ta]) => [fr * 0.9, ta, 10 - fr] },
  };
  for (const [v, cfg] of Object.entries(panel)) {
    const q = await ctx.newPage(); q.on('pageerror', e => err.push(v + ': ' + e.message)); await q.setViewportSize({ width: 420, height: 900 });
    await q.goto('http://app/index.html?e=' + eid); await q.click(`button:text-is("${v}")`); await q.click('[data-sesion="S1"]');
    await q.waitForSelector('[data-descriptores-libre]');
    if (v === 'V1') {
      afirmar(await q.isDisabled('[data-listo-descriptores]'), 'sin descriptores no puede empezar');
      await q.fill('[data-nuevo-descriptor]', 'Frutado'); await q.press('[data-nuevo-descriptor]', 'Enter');
      afirmar(await q.isDisabled('[data-listo-descriptores]'), 'con uno solo tampoco (mínimo 2)');
      await q.fill('[data-nuevo-descriptor]', 'frutado'); await q.press('[data-nuevo-descriptor]', 'Enter');
      afirmar(/ya está en tu lista/.test(await q.textContent('[data-aviso-libre]')), 'avisa si repite un descriptor');
      await q.click('text=Lista de ayuda'); await q.click('button:has-text("+ Vainilla")');
      afirmar(await q.locator('[data-descriptor-propio="Vainilla"]').count() === 1, 'puede tomar palabras de la lista de ayuda');
      await q.click('[data-descriptor-propio="Vainilla"] >> text=✕');
      for (const d of cfg.desc.slice(1)) { await q.fill('[data-nuevo-descriptor]', d); await q.press('[data-nuevo-descriptor]', 'Enter'); }
      await q.fill('[data-descriptor-propio="Astringente"] input', 'en boca, al final');
      await q.screenshot({ path: 'libre_descriptores.png', fullPage: true });
      await q.click('[data-listo-descriptores]'); await q.waitForSelector('text=Evaluación de Atributos');
      // vuelve a la lista de sesiones: todavía puede cambiar la lista
      await q.click('text=Salir de la sesión'); await q.waitForSelector('[data-mis-descriptores]');
      afirmar((await q.textContent('[data-mis-descriptores]')).includes('Frutado · Astringente · Color oscuro'), 'en sus sesiones ve su lista');
      afirmar(await q.locator('[data-cambiar-descriptores]').count() === 1, 'antes de enviar la primera muestra puede cambiarla');
      await q.click('[data-sesion="S1"]');
    } else {
      for (const d of cfg.desc) { await q.fill('[data-nuevo-descriptor]', d); await q.press('[data-nuevo-descriptor]', 'Enter'); }
      await q.click('[data-listo-descriptores]');
    }
    for (let i = 0; i < 4; i++) {
      await q.waitForSelector('text=Evaluación de Atributos');
      const nombres = await q.$$eval('label.text-white.font-semibold', e => e.map(x => x.textContent.trim()));
      if (i === 0) afirmar(JSON.stringify(nombres) === JSON.stringify(cfg.desc), `${v} puntúa con su propia lista (${nombres.join(', ')})`);
      const cod = (await q.textContent('.text-4xl')).trim(), prod = codigos[`${v}|${cod}`];
      const vals = cfg.f(lat[prod]).map(x => Math.max(0, Math.min(10, Math.round((x + (Math.sin(i * 7 + v.charCodeAt(1)) * 0.4)) * 10) / 10)));
      await q.$$eval('input[type=range]', (els, vs) => els.forEach((el, k) => {
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, String(vs[k])); el.dispatchEvent(new Event('input', { bubbles: true })); }), vals);
      await q.click('text=/Enviar y continuar|Finalizar sesión/'); await q.waitForTimeout(150);
    }
    await q.waitForSelector('text=/completada/');
    if (v === 'V1') { await q.click('text=Ver mis sesiones'); await q.waitForSelector('[data-mis-descriptores]');
      afirmar(await q.locator('[data-cambiar-descriptores]').count() === 0, 'después de enviar muestras ya no puede cambiar la lista'); }
    await q.waitForTimeout(500); await q.close();
  }

  // análisis
  await p.reload(); await p.click('button:text-is("Análisis en vivo")'); await p.waitForSelector('[data-analisis-libre]');
  await p.waitForSelector('text=/prueba de permutaciones: p =/', { timeout: 20000 });
  const cons = await p.textContent('[data-consenso-gpa]');
  afirmar(/Consenso: \d+,?\d* % de la variación/.test(cons.replace('.', ',')), 'muestra el % de consenso: ' + cons.trim());
  afirmar(await p.locator('[data-panelistas-gpa] tbody tr').count() === 3, 'tabla con los 3 panelistas (factor de escala y residuo)');
  afirmar(await p.locator('[data-mapa-gpa] circle').count() === 4, 'el mapa tiene los 4 productos');
  const dim1 = await p.textContent('[data-dim-gpa="1"]').catch(() => '');
  afirmar(/V\d: /.test(dim1), 'lista los descriptores de cada panelista que describen la Dim 1');
  await p.screenshot({ path: 'libre_analisis.png', fullPage: true });

  // resultados
  await p.click('button:text-is("Resultados")'); await p.waitForSelector('[data-listas-libre]');
  afirmar(await p.locator('[data-listas-libre] > div').count() === 3, 'muestra la lista de descriptores de cada panelista');
  afirmar((await p.textContent('[data-listas-libre]')).includes('en boca, al final'), 'con las aclaraciones que escribieron');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-descargar-libre]')]);
  const txt = require('fs').readFileSync(await dl.path(), 'utf8').trim().split(/\r?\n/);
  afirmar(txt.length === 1 + 4 * (3 + 2 + 3), `el CSV tiene una fila por puntaje (${txt.length - 1})`);
  await p.screenshot({ path: 'libre_resultados.png', fullPage: true });

  // informe automático: resumen del GPA
  await p.goto('http://app/index.html#admin/informe/' + eid); await p.waitForSelector('text=/Análisis Procrustes Generalizado \\(GPA\\) de 3 panelistas/');
  afirmar(true, 'el informe automático resume el GPA');
  await p.screenshot({ path: 'libre_informe.png', fullPage: true });

  // en inglés: el análisis y la pantalla de descriptores, sin textos en castellano
  const ctxEn = await b.newContext({ locale: 'en-US', viewport: { width: 1250, height: 950 } }); ctxEn.setDefaultTimeout(10000);
  await ctxEn.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const ls = await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))));
  const e = await ctxEn.newPage(); e.on('pageerror', x => err.push('en: ' + x.message));
  await e.goto('http://app/index.html'); await e.evaluate(t => { const o = JSON.parse(t); localStorage.clear(); Object.entries(o).forEach(([k, v]) => localStorage.setItem(k, v)); }, ls);
  await e.goto('http://app/index.html#admin/e/' + eid + '/analisis'); await e.reload(); await e.waitForSelector('[data-analisis-libre]');
  await e.waitForSelector('text=/permutation test: p =/', { timeout: 20000 });
  const ES = /\b(de|del|la|las|los|que|con|una|para|por|panelistas?|descriptores|productos|consenso|mapa|residuo|escala)\b/i;
  const malos = (await e.textContent('[data-analisis-libre]')).split(/(?<=[.:)])\s+/).filter(x => ES.test(x.replace(/V\d: [^\d]+/g, '')));
  afirmar(!malos.length, 'el análisis está en inglés' + (malos.length ? ': ' + malos.slice(0, 3).join(' | ') : ''));
  await e.screenshot({ path: 'libre_analisis_en.png', fullPage: true });
  await e.goto('http://app/index.html?e=' + eid); await e.click('button:text-is("V3")').catch(() => {});
  await ctxEn.close();

  console.log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
