const { chromium } = require('playwright');
const { DIR } = require('./comun');
const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 }, acceptDownloads: true }); ctx.setDefaultTimeout(15000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
  const crear = async (tec, nombre, attrs, extra) => {
    await p.goto('http://app/index.html#admin'); await p.click('text=+ Nuevo estudio'); await p.click(`[data-tecnica="${tec}"]`);
    await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', nombre); await p.fill('textarea.h-40', 'Malbec A\nMalbec B\nMalbec C');
    const n = p.locator('input[type=number]'); await n.nth(0).fill('2'); await n.nth(1).fill('3'); await n.nth(2).fill('4');
    await p.fill('textarea.h-56', attrs);
    await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
    return (await p.evaluate(() => location.hash)).split('/')[2];
  };
  const inyectar = (eid, fn) => p.evaluate(([eid, fnTxt]) => {
    const st = JSON.parse(localStorage.getItem('__falso')); const f = new Function('return ' + fnTxt)();
    let sem = 11; const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
    st.docs[`estudios/${eid}/privado/diseno`].filas.map(l => l.split('|')).forEach(([S, V, O, C, vino]) => {
      st.docs[`estudios/${eid}/respuestas/${V}_${S}_${O}`] = { Sesion: S, Valuador: V, Orden: Number(O), CodigoProducto: C, valores: f(V, vino, rnd), ts: new Date().toISOString() }; });
    localStorage.setItem('__falso', JSON.stringify(st));
  }, [eid, fn.toString()]);
  const revisar = async (eid, nombre) => {
    await p.goto(`http://app/index.html#admin/e/${eid}`); await p.reload(); await p.click('[data-abrir-informe]'); await p.waitForSelector('[data-informe] article h2');
    const txt = (await p.textContent('[data-informe] article')).replace(/\s+/g, ' ');
    console.log(`== ${nombre}: figuras ${await p.locator('[data-informe] figure').count()} · tablas ${await p.locator('[data-informe] table').count()} ·`, txt.slice(0, 50), '…', txt.slice(txt.indexOf('3. Resultados'), txt.indexOf('3. Resultados') + 200));
    await p.screenshot({ path: `informe_${nombre}.png`, fullPage: true });
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-informe-word]')]);
    const ruta = `informe_${nombre}.docx`; await dl.saveAs(ruta); console.log('   word:', dl.suggestedFilename(), fs.statSync(ruta).size, 'bytes');
  };
  const eA = await crear('descriptiva', 'QDA informe', 'Frutado\nMadera\nAcidez');
  await inyectar(eA, (V, vino, rnd) => { const m = { 'Malbec A': [8, 2, 5], 'Malbec B': [5, 6, 4], 'Malbec C': [2, 8, 7] }[vino]; const o = {}; ['Frutado', 'Madera', 'Acidez'].forEach((a, i) => { o[a] = V === 'V4' ? Math.round(rnd() * 100) / 10 : Math.round((m[i] + (rnd() - 0.5)) * 10) / 10; }); return o; });
  await revisar(eA, 'adc');
  const eT = await crear('tds', 'TDS informe', 'Frutado\nMadera\nAmargo');
  await inyectar(eT, (V, vino, rnd) => ({ dur: 30, t: [1 + rnd(), 8 + rnd() * 3, 18 + rnd() * 3], a: vino === 'Malbec A' ? ['Frutado', 'Madera', 'Amargo'] : ['Madera', 'Frutado', 'Amargo'] }));
  await revisar(eT, 'tds');
  const eJ = await crear('jar', 'JAR informe', 'Dulzor\nAcidez');
  await inyectar(eJ, (V, vino, rnd) => { const d = rnd() < 0.4; return { Aceptabilidad: d ? 4 : 7, Dulzor: d ? 5 : 3, Acidez: rnd() < 0.5 ? 2 : 3 }; });
  await revisar(eJ, 'jar');
  console.log('• errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
