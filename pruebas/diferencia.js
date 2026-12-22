const { chromium } = require('playwright');
const { DIR } = require('./comun');
const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 } }); ctx.setDefaultTimeout(10000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
  const q = await ctx.newPage(); q.on('pageerror', e => err.push('P: ' + e.message));
  for (const tipo of ['duotrio', 'tetrada', 'igualdif']) {
    await p.goto('http://app/index.html#admin'); await p.click('text=+ Nuevo estudio'); await p.click(`[data-tecnica="${tipo}"]`);
    await p.fill('input[placeholder="Ej: Corcho natural vs técnico"]', 'Prueba ' + tipo);
    await p.fill('textarea.h-28', 'Testigo ; Levadura X\nTestigo ; Levadura Y');
    await p.fill('input[type=number]', '4');
    await p.click('button:has-text("Generar vista previa")');
    console.log(`== ${tipo}:`, (await p.textContent('[data-vista-previa]')).replace(/\s+/g, ' ').slice(0, 140));
    if (tipo === 'tetrada') await p.screenshot({ path: 'dif_form.png', fullPage: true });
    await p.click('text=Crear y publicar la prueba'); await p.waitForSelector('text=sesiones completadas');
    const eid = (await p.evaluate(() => location.hash)).split('/')[2];
    await p.click('button:text-is("Planilla de servicio")'); await p.waitForSelector('[data-servicio-diferencia]');
    // la clave de cada juego para responder bien
    const filas = await p.$$eval('[data-servicio-diferencia] tbody tr', trs => trs.map(tr => [...tr.querySelectorAll('td')].map(td => td.innerText.trim())));
    if (tipo === 'duotrio') await p.screenshot({ path: 'dif_servicio.png' });
    let pan = null; const clave = {};
    filas.forEach(c => { if (c.length > (tipo === 'igualdif' ? 5 : tipo === 'tetrada' ? 7 : 6)) pan = c.shift(); (clave[pan] = clave[pan] || []).push(c); });
    for (const [vi, v] of ['V1', 'V2', 'V3', 'V4'].entries()) {
      await q.goto('http://app/index.html?e=' + eid); await q.click(`button:text-is("${v}")`); await q.click('[data-sesion="S1"]');
      const juegos = clave[v];
      for (const [ji, c] of juegos.entries()) {
        await q.waitForSelector(`[data-juego="${tipo}"]`);
        if (vi === 0 && ji === 0) { await q.click('button:has-text("Enviar y continuar")'); console.log('   aviso sin responder:', await q.isVisible('.bg-red-500\\/90')); await q.screenshot({ path: `dif_pan_${tipo}.png` }); }
        const bien = vi < 3;   // V1–V3 aciertan, V4 se equivoca
        const k = c[c.length - 1];
        if (tipo === 'duotrio') { const cods = [c[3].split(' ')[0], c[4].split(' ')[0]]; const ok = k; await q.click(`[data-copa="${bien ? ok : cods.find(x => x !== ok)}"]`); }
        if (tipo === 'tetrada') { const [g1] = k.split(' / '); const [x, y] = g1.split('+'); const cods = c.slice(2, 6).map(t => t.split(' ')[0]);
          if (bien) { await q.click(`[data-copa="${x}"]`); await q.click(`[data-copa="${y}"]`); } else { const z = cods.find(t => t !== x && t !== y); await q.click(`[data-copa="${x}"]`); await q.click(`[data-copa="${z}"]`); } }
        if (tipo === 'igualdif') { const ig = k === 'Iguales'; await q.click(`[data-respuesta-dif="${(ig === bien) ? 'igual' : 'distinto'}"]`); }
        await q.click('button:has-text("Enviar y continuar"), button:has-text("Finalizar sesión")');
      }
      await q.waitForSelector('text=completada'); await q.waitForTimeout(700);
    }
    await p.click('button:text-is("Análisis en vivo")'); await p.waitForSelector('[data-conclusion]');
    console.log('   análisis par 1:', (await p.textContent('[data-par="1"]')).replace(/\s+/g, ' ').slice(0, 230));
    await p.screenshot({ path: `dif_analisis_${tipo}.png`, fullPage: true });
    await p.click('button:text-is("Resultados")'); await p.waitForSelector('text=En R');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-descargar-tabla] button:has-text("R")')]);
    console.log('   CSV:', fs.readFileSync(await dl.path(), 'utf8').split('\n').slice(0, 2).join(' || ').slice(0, 260));
  }
  console.log('• errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
