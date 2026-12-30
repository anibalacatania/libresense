// Posicionamiento sensorial polarizado (PSP): dos estudios, con escala (polos también como muestras ciegas) y triádico.
// El organizador carga los polos (A, B, C), la planilla de servicio los lista, el panelista compara cada muestra con los
// polos; el análisis hace AFM (escala) o correspondencias (triádico); resultados e informe.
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

  const polos = ['Joven', 'Crianza', 'Cabernet'];
  const crear = async (nombre, modo, ciegos) => {
    await p.goto('http://app/index.html#admin'); await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="psp"]');
    await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', nombre); await p.fill('textarea.h-40', 'M1\nM2\nM3');
    const n = p.locator('input[type=number]'); await n.nth(0).fill('1'); await n.nth(1).fill(ciegos ? '6' : '3'); await n.nth(2).fill('3');
    await p.fill('[data-polos-txt]', 'Joven\nCrianza');
    await p.click('button:has-text("Generar vista previa")');
    afirmar(/de 3 a 8 polos/.test(await p.textContent('[data-resumen-armado]')), 'pide al menos 3 polos');
    await p.fill('[data-polos-txt]', polos.join('\n'));
    afirmar((await p.textContent('[data-letras-polos]')).includes('A = Joven · B = Crianza · C = Cabernet'), 'muestra la letra de cada polo');
    await p.click(`[data-psp-modo="${modo}"]`); if (ciegos) await p.check('[data-psp-ciegos]');
    if (ciegos) await p.screenshot({ path: 'psp_formulario.png', fullPage: true });
    await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
    const eid = (await p.evaluate(() => location.hash)).split('/')[2];
    const cods = await p.evaluate(id => { const st = JSON.parse(localStorage.getItem('__falso')); const o = {};
      st.docs[`estudios/${id}/privado/diseno`].filas.forEach(t => { const [, V, , C, N] = t.split('|'); o[`${V}|${C}`] = N; }); return o; }, eid);
    return { eid, cods };
  };
  // distancia (0–10) de cada producto a cada polo
  const dist = { M1: [2, 7, 8], M2: [8, 3, 5], M3: [7, 6, 2], 'Joven (polo A)': [0.5, 8, 8], 'Crianza (polo B)': [8, 0.5, 6], 'Cabernet (polo C)': [8, 6, 0.5] };

  // ---------- con escala y polos ciegos
  const E = await crear('PSP con escala', 'escala', true);
  await p.click('button:text-is("Planilla de servicio")'); await p.waitForSelector('[data-servicio-polos]');
  afirmar((await p.textContent('[data-servicio-polos]')).includes('Crianza'), 'la planilla de servicio lista los polos con su letra');
  afirmar((await p.textContent('body')).includes('Joven (polo A)'), 'los polos ciegos aparecen con su código en la planilla');
  for (const v of ['V1', 'V2', 'V3']) {
    const q = await ctx.newPage(); q.on('pageerror', e => err.push(v + ': ' + e.message)); await q.setViewportSize({ width: 420, height: 900 });
    await q.goto('http://app/index.html?e=' + E.eid); await q.click(`button:text-is("${v}")`); await q.click('[data-sesion="S1"]');
    for (let i = 0; i < 6; i++) {
      await q.waitForSelector('[data-psp="escala"]');
      if (v === 'V1' && i === 0) {
        afirmar(await q.locator('[data-polo-escala]').count() === 3, 'el panelista ve una escala por polo (A, B, C)');
        await q.click('text=/Enviar y continuar/');
        afirmar(/Falta marcar la referencia: A, B, C/.test(await q.textContent('body')), 'no deja enviar sin marcar las tres');
        await q.screenshot({ path: 'psp_escala.png' });
      }
      const prod = E.cods[`${v}|${(await q.textContent('.text-4xl')).trim()}`];
      const vals = dist[prod].map((d, k) => Math.max(0, Math.min(10, Math.round((d + Math.sin(i + k + v.charCodeAt(1)) * 0.6) * 10) / 10)));
      await q.$$eval('[data-polo-escala] input[type=range]', (els, vs) => els.forEach((el, k) => {
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, String(vs[k])); el.dispatchEvent(new Event('input', { bubbles: true })); }), vals);
      await q.click('text=/Enviar y continuar|Finalizar sesión/'); await q.waitForTimeout(120);
    }
    await q.waitForSelector('text=/completada/'); await q.waitForTimeout(400); await q.close();
  }
  await p.click('button:text-is("Análisis en vivo")'); await p.waitForSelector('[data-analisis-psp="escala"]');
  afirmar(await p.locator('[data-mapa-psp] svg').count() === 1, 'mapa de consenso (AFM)');
  const filaCiega = await p.locator('[data-tabla-psp] tr', { hasText: 'Joven (polo A)' }).textContent();
  afirmar(/A$/.test(filaCiega.trim()), 'el polo A servido a ciegas queda más parecido a A');
  afirmar((await p.textContent('[data-tabla-psp]')).includes('ANOVA'), 'ANOVA por polo');
  await p.screenshot({ path: 'psp_analisis_escala.png', fullPage: true });
  await p.click('button:text-is("Resultados")'); await p.waitForSelector('[data-resultados-psp]');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-descargar-psp]')]);
  const lin = require('fs').readFileSync(await dl.path(), 'utf8').trim().split(/\r?\n/);
  afirmar(lin.length === 1 + 18 && /,A,B,C$/.test(lin[0]), `CSV con una fila por evaluación y una columna por polo (${lin.length - 1})`);

  // ---------- triádico
  const T = await crear('PSP triádico', 'triadica', false);
  for (const v of ['V1', 'V2', 'V3']) {
    const q = await ctx.newPage(); q.on('pageerror', e => err.push(v + ': ' + e.message)); await q.setViewportSize({ width: 420, height: 900 });
    await q.goto('http://app/index.html?e=' + T.eid); await q.click(`button:text-is("${v}")`); await q.click('[data-sesion="S1"]');
    for (let i = 0; i < 3; i++) {
      await q.waitForSelector('[data-psp="triadica"]');
      const prod = T.cods[`${v}|${(await q.textContent('.text-4xl')).trim()}`], d = dist[prod];
      const mas = 'ABC'[d.indexOf(Math.min(...d))], menos = 'ABC'[d.indexOf(Math.max(...d))];
      await q.click(`[data-polo="mas-${mas}"]`);
      if (v === 'V1' && i === 0) {
        afirmar(await q.isDisabled(`[data-polo="menos-${mas}"]`), 'no puede elegir el mismo polo como más y menos parecido');
        await q.click('text=/Enviar y continuar/');
        afirmar(/Elegí a qué referencia se parece más y a cuál menos/.test(await q.textContent('body')), 'pide las dos respuestas');
        await q.screenshot({ path: 'psp_triadica.png' });
      }
      await q.click(`[data-polo="menos-${menos}"]`);
      await q.click('text=/Enviar y continuar|Finalizar sesión/'); await q.waitForTimeout(120);
    }
    await q.waitForSelector('text=/completada/'); await q.waitForTimeout(400); await q.close();
  }
  await p.click('button:text-is("Análisis en vivo")'); await p.waitForSelector('[data-analisis-psp="triadica"]');
  const fila = await p.locator('[data-tabla-psp] tr', { hasText: 'M1' }).locator('td').allTextContents();
  afirmar(fila[2] === '3' && fila[7] === '3', 'tabla: M1, 3 veces más parecida a A y 3 menos parecida a C');
  afirmar(/χ² = /.test(await p.textContent('[data-analisis-psp]')), 'análisis de correspondencias con χ²');
  await p.screenshot({ path: 'psp_analisis_triadica.png', fullPage: true });
  await p.goto('http://app/index.html#admin/informe/' + T.eid); await p.waitForSelector('text=/Polos: A \\(Joven\\)/');
  afirmar(true, 'el informe lista los polos y resume el análisis');

  // en inglés
  const ctxEn = await b.newContext({ locale: 'en-US', viewport: { width: 1250, height: 950 } }); ctxEn.setDefaultTimeout(10000); await ruta(ctxEn);
  const ls = await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))));
  const e = await ctxEn.newPage(); e.on('pageerror', x => err.push('en: ' + x.message));
  await e.goto('http://app/index.html'); await e.evaluate(t => { const o = JSON.parse(t); localStorage.clear(); Object.entries(o).forEach(([k, v]) => localStorage.setItem(k, v)); }, ls);
  const ES = /\b(de|del|la|las|los|que|con|una|para|por|muestras?|panelistas?|polos?|distancia|igual|parecida)\b/i;
  for (const [id, m] of [[E.eid, 'escala'], [T.eid, 'triadica']]) {
    await e.goto(`http://app/index.html#admin/e/${id}/analisis`); await e.reload(); await e.waitForSelector(`[data-analisis-psp="${m}"]`);
    const txt = (await e.textContent(`[data-analisis-psp="${m}"]`)).replace(/\((Joven|Crianza|Cabernet)\)|(Joven|Crianza|Cabernet) \(polo [ABC]\)|“\(polo [AB]\)”/g, '');
    const malos = txt.split(/(?<=[.:)])\s+/).filter(x => ES.test(x));
    afirmar(!malos.length, `el análisis (${m}) está en inglés` + (malos.length ? ': ' + malos.slice(0, 3).join(' | ') : ''));
  }
  await ctxEn.close();

  console.log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
