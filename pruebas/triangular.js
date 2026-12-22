const { chromium } = require('playwright');
const { afirmar } = require('./comun');
const { DIR } = require('./comun');
const log = (...a) => console.log('•', ...a);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1300, height: 950 } }); ctx.setDefaultTimeout(8000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push('admin: ' + e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="triangular"]'); await p.waitForSelector('[data-calculadora]');
  const calc = (await p.textContent('[data-calculadora] b.text-lg')).trim(); log('calculadora (α .05, β .2, pd 30 %):', calc);
  afirmar(calc === '40', 'calculadora de panelistas: 40 para α = 0,05, β = 0,2, pd = 30 %');
  await p.fill('input[placeholder^="Ej: Corcho"]', 'Levaduras 2026');
  await p.fill('textarea.h-28', 'Malbec testigo ; Malbec levadura X\nMalbec testigo ; Malbec levadura Y');
  await p.fill('input[type=number]', '24');
  await p.click('button:has-text("Generar vista previa")'); await p.waitForSelector('[data-vista-previa]');
  log('vista previa:', (await p.textContent('[data-vista-previa]')).replace(/\s+/g, ' '));
  await p.screenshot({ path: 'tri_form.png', fullPage: true });
  await p.click('text=Crear y publicar la prueba'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  await p.click('button:text-is("Planilla de servicio")'); await p.waitForSelector('[data-servicio-triangular]');
  log('planilla, primera fila:', (await p.textContent('[data-servicio-triangular] tbody tr')).replace(/\s+/g, ' '));
  // un panelista por la interfaz (V1): elige siempre la 3ª copa en la tríada 1 y la correcta en la 2
  const q = await ctx.newPage(); await q.setViewportSize({ width: 400, height: 860 }); q.on('pageerror', e => err.push('panelista: ' + e.message));
  await q.goto('http://app/index.html?e=' + eid); await q.click('button:text-is("V1")');
  log('sesiones del panelista:', (await q.textContent('button:has-text("Sesión 1")')).replace(/\s+/g, ' '));
  await q.locator('text=Comenzar →').first().click(); await q.waitForSelector('[data-triada]');
  await q.click('text=/Enviar y continuar/'); log('sin elegir →', await q.textContent('p.bg-red-500\\/90'));
  const copas = await q.$$eval('[data-copa]', e => e.map(x => x.dataset.copa)); await q.click(`[data-copa="${copas[2]}"]`);
  await q.fill('textarea[placeholder^="¿En qué"]', 'más frutado'); await q.screenshot({ path: 'tri_movil.png', fullPage: true });
  await q.click('text=/Enviar y continuar/'); await q.waitForSelector('text=/Tríada 2 de 2/');
  const c2 = await q.$$eval('[data-copa]', e => e.map(x => x.dataset.copa)); await q.click(`[data-copa="${c2[0]}"]`);
  await q.click('text=/Finalizar sesión/'); log('fin:', await q.textContent('h1')); await q.waitForTimeout(800); await q.close();
  // simular el resto: par 1 con 15 de 24 aciertos (diferencia), par 2 con 8 de 24 (azar)
  await p.evaluate(() => { const st = JSON.parse(localStorage.getItem('__falso'));
    const k = Object.keys(st.docs).find(k => /^estudios\/[^/]+$/.test(k) && st.docs[k].nombre === 'Levaduras 2026');
    const filas = st.docs[k + '/privado/diseno'].filas.map(t => t.split('|'));
    const tri = {}; filas.forEach(([S, V, O, C, N, R]) => { const t = Math.ceil(O / 3); const x = tri[V + '|' + t] = tri[V + '|' + t] || { V, t, par: +R, copas: [] }; x.copas.push({ C, N }); });
    let c1 = 0, c2 = 0;
    Object.values(tri).filter(x => x.V !== 'V1').forEach(x => {
      const cnt = {}; x.copas.forEach(c => { cnt[c.N] = (cnt[c.N] || 0) + 1; }); const dist = x.copas.find(c => cnt[c.N] === 1).C; const otra = x.copas.find(c => c.C !== dist).C;
      const acierta = x.par === 1 ? (c1++ < 14) : (c2++ < 7);
      const el = acierta ? dist : otra;
      st.docs[`${k}/respuestas/${x.V}_S1_${x.t}`] = { Sesion: 'S1', Valuador: x.V, Orden: x.t, CodigoProducto: el, valores: { elegida: el }, ts: new Date().toISOString() };
      const pr = st.docs[`${k}/progreso/${x.V}`] || {}; pr.S1 = [...new Set([...(pr.S1 || []), x.t])]; st.docs[`${k}/progreso/${x.V}`] = pr; });
    localStorage.setItem('__falso', JSON.stringify(st)); });
  await p.reload(); await p.click('button:text-is("Análisis en vivo")'); await p.waitForSelector('[data-par="1"]');
  for (const i of [1, 2]) log(`par ${i}:`, (await p.textContent(`[data-par="${i}"] .grid`)).replace(/\s+/g, ' '), '\n    →', (await p.textContent(`[data-par="${i}"] [data-conclusion]`)).replace(/\s+/g, ' '));
  const t1 = (await p.textContent('[data-par="1"]')).replace(/\s+/g, ' '), t2 = (await p.textContent('[data-par="2"]')).replace(/\s+/g, ' ');
  // V1 elige al azar la 3.ª copa del par 1 (puede acertar o no): 14 o 15 aciertos; p binomial exacta con p0 = 1/3
  const n1 = +t1.match(/Aciertos ?(\d+) de 24/)[1], p1 = { 14: '0,01*', 15: '0,003**' }[n1];
  afirmar(p1 && t1.includes(p1) && /Mínimo para α = 0.05 ?13/.test(t1) && /Hay diferencia perceptible/.test(t1), `par 1: ${n1} de 24, mínimo 13, p = ${p1} (binomial 1/3), hay diferencia`);
  const n2 = +t2.match(/Aciertos ?(\d+) de 24/)[1], p2 = { 7: '0,737', 8: '0,576' }[n2];
  afirmar(p2 && t2.includes(p2) && /No se demostró diferencia/.test(t2), `par 2: ${n2} de 24, p = ${p2} (binomial 1/3), sin diferencia`);
  await p.screenshot({ path: 'tri_analisis.png', fullPage: true });
  await p.click('button:text-is("Resultados")'); await p.waitForSelector('text=/tríadas respondidas/'); const tr = await p.textContent('text=/tríadas respondidas/'); log('resultados:', tr); afirmar(/48 tríadas respondidas de 48/.test(tr), 'resultados: 48 de 48 tríadas');
  log('V1 en resultados:', (await p.$$eval('tbody tr', e => e.slice(0, 2).map(x => x.textContent.replace(/\s+/g, ' ')))).join(' ; '));
  await p.click('button:text-is("Progreso")'); await p.waitForTimeout(300); log('progreso V1:', (await p.textContent('[data-panelista="V1"]')).replace(/\s+/g, ' '));
  log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
