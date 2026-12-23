const { chromium } = require('playwright');
const { DIR, afirmar } = require('./comun');
const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 } }); ctx.setDefaultTimeout(15000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  await ctx.addInitScript(() => { window.__SHINY_TEMP = 'https://ejemplo.shinyapps.io/libresense/?t=temporal'; });   // como config.json → shinyTemporal
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
  const crear = async (tec, nombre, vinos, dur, fin) => {
    await p.goto('http://app/index.html#admin'); await p.click('text=+ Nuevo estudio'); await p.click(`[data-tecnica="${tec}"]`);
    await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', nombre); await p.fill('textarea.h-40', vinos.join('\n'));
    const n = p.locator('input[type=number]'); await n.nth(0).fill('1'); await n.nth(1).fill(String(vinos.length)); await n.nth(2).fill('2');
    await p.fill('textarea.h-56', 'Ácido\nFrutado\nAmargo\nAstringente\nMadera');
    await p.locator('[data-opciones-temporal] input[type=number]').fill(String(dur));
    if (fin) await p.locator(`[data-opciones-temporal] input[type=radio] >> nth=${fin === 'libre' ? 0 : 1}`).check();
    if (tec === 'tds') await p.screenshot({ path: 'temp_form.png', fullPage: true });
    await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
    return (await p.evaluate(() => location.hash)).split('/')[2];
  };
  // ---- TDS
  const eTds = await crear('tds', 'TDS Malbec', ['Malbec A', 'Malbec B', 'Malbec C'], 30, null);
  const q = await ctx.newPage(); q.on('pageerror', e => err.push('P: ' + e.message));
  const evaluar = async (eid, v, guion, tcata) => {
    await q.goto('http://app/index.html?e=' + eid); await q.click(`button:text-is("${v}")`); await q.click('[data-sesion="S1"]');
    for (const pasos of guion) {
      await q.waitForSelector('[data-empezar]');
      await q.click('[data-empezar]');
      for (const [espera, a] of pasos) { await q.waitForTimeout(espera); await q.click(`[data-atributo-temporal="${a}"]`); }
      if (!tcata) { await q.waitForTimeout(400); await q.click('[data-terminar]'); }
      await q.waitForSelector('[data-registrado]', { timeout: 20000 });
      if (v === 'V1' && pasos === guion[0]) await q.screenshot({ path: `temp_pan_${tcata ? 'tcata' : 'tds'}.png`, fullPage: true });
      await q.click('button:has-text("Enviar y continuar"), button:has-text("Finalizar sesión")');
    }
    await q.waitForSelector('text=completada'); await q.waitForTimeout(1500);
  };
  // primero: enviar sin registrar muestra aviso
  await q.goto('http://app/index.html?e=' + eTds); await q.click('button:text-is("V1")'); await q.click('[data-sesion="S1"]'); await q.click('button:has-text("Enviar y continuar")');
  console.log('• enviar sin registrar:', await q.isVisible('text=Primero tocá Empezar'));
  await q.click('[data-empezar]'); await q.waitForTimeout(700); await q.click('[data-atributo-temporal="Ácido"]'); await q.waitForTimeout(500);
  await q.screenshot({ path: 'temp_pan_corriendo.png', fullPage: true });
  console.log('• cronómetro:', await q.textContent('[data-cronometro]'), '| dominante marcado:', await q.getAttribute('[data-atributo-temporal="Ácido"]', 'aria-pressed'));
  await q.click('[data-terminar]'); await q.click('[data-repetir-temporal]'); console.log('• repetir vuelve a Empezar:', await q.isVisible('[data-empezar]'));
  const G1 = [[[300, 'Ácido'], [600, 'Frutado'], [600, 'Amargo']], [[300, 'Frutado'], [500, 'Madera']], [[300, 'Ácido'], [300, 'Astringente'], [500, 'Madera']]];
  await q.click('[data-empezar]'); for (const [e, a] of G1[0]) { await q.waitForTimeout(e); await q.click(`[data-atributo-temporal="${a}"]`); } await q.waitForTimeout(300); await q.click('[data-terminar]');
  await q.click('button:has-text("Enviar y continuar")');
  for (const pasos of G1.slice(1)) { await q.click('[data-empezar]'); for (const [e, a] of pasos) { await q.waitForTimeout(e); await q.click(`[data-atributo-temporal="${a}"]`); } await q.waitForTimeout(300); await q.click('[data-terminar]'); await q.click('button:has-text("Enviar y continuar"), button:has-text("Finalizar sesión")'); }
  await q.waitForSelector('text=completada'); await q.waitForTimeout(1500);
  await evaluar(eTds, 'V2', [[[200, 'Frutado'], [700, 'Ácido']], [[200, 'Frutado'], [400, 'Frutado'], [400, 'Madera']], [[300, 'Amargo']]], false);
  await p.click('button:text-is("Análisis en vivo")'); await p.waitForSelector('[data-curvas-vino]');
  console.log('• TDS análisis:', (await p.textContent('[data-analisis-temporal]')).replace(/\s+/g, ' ').slice(0, 120));
  afirmar(await p.locator('[data-analisis-temporal] button:has-text("Análisis completo en R")').count() === 1, 'TDS: botón de análisis completo en R (app de R, ?t=temporal)');
  await p.hover('[data-curvas-vino] svg >> nth=0', { position: { x: 300, y: 150 } }); await p.screenshot({ path: 'temp_tds_curvas.png', fullPage: true });
  await p.click('button:text-is("Comparar dos productos")'); await p.waitForSelector('[data-comparar]'); await p.screenshot({ path: 'temp_tds_comparar.png', fullPage: true });
  await p.click('button:text-is("Tabla")'); console.log('• tabla:', (await p.textContent('[data-tabla-temporal] tbody tr')).replace(/\s+/g, ' '));
  await p.click('button:text-is("Resultados")'); await p.waitForSelector('text=Intervalos');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-descargar-tabla] button:has-text("R") >> nth=0')]);
  console.log('• CSV intervalos:\n' + fs.readFileSync(await dl.path(), 'utf8').split('\n').slice(0, 4).join('\n'));
  await dl.saveAs('temp_tds_intervalos.csv');   // lo usa la prueba de la app de R (pruebas/shiny/csv.R)
  const [dx] = await Promise.all([p.waitForEvent('download'), p.click('[data-descargar-tabla] button:has-text("Excel") >> nth=0')]);
  await dx.saveAs('temp_tds_intervalos_excel.csv');
  const [dc] = await Promise.all([p.waitForEvent('download'), p.click('[data-descargar-tabla] >> nth=1 >> button:has-text("R")')]);
  await dc.saveAs('temp_tds_curvas.csv');
  // ---- TCATA, duración fija 10 s
  const eTc = await crear('tcata', 'TCATA Bonarda', ['Bonarda 1', 'Bonarda 2'], 10, null);
  await evaluar(eTc, 'V1', [[[500, 'Frutado'], [800, 'Ácido'], [1500, 'Frutado'], [1000, 'Madera']], [[500, 'Amargo'], [500, 'Astringente'], [2000, 'Amargo']]], true);
  await evaluar(eTc, 'V2', [[[300, 'Frutado'], [600, 'Ácido']], [[400, 'Astringente'], [400, 'Madera']]], true);
  await p.click('button:text-is("Análisis en vivo")'); await p.waitForSelector('[data-curvas-vino]');
  console.log('• TCATA análisis:', (await p.textContent('[data-analisis-temporal]')).replace(/\s+/g, ' ').slice(0, 100));
  await p.screenshot({ path: 'temp_tcata_curvas.png', fullPage: true });
  await p.click('button:text-is("Comparar dos productos")'); console.log('• TCATA comparar:', (await p.textContent('[data-comparar]')).replace(/\s+/g, ' ').slice(-120));
  // tarjeta y ZIP
  await p.goto('http://app/index.html#admin'); await p.waitForSelector('[data-estudio]');
  console.log('• tarjeta:', (await p.textContent('[data-estudio="TCATA Bonarda"]')).replace(/\s+/g, ' ').slice(0, 80));
  const [z] = await Promise.all([p.waitForEvent('download'), p.click('[data-descargar-todo]')]); console.log('• ZIP:', z.suggestedFilename());
  // editar conserva opciones
  await p.click('[data-estudio="TCATA Bonarda"] [aria-label="Más opciones"]'); await p.click('text=⧉ Duplicar'); await p.waitForSelector('[data-opciones-temporal]');
  console.log('• duplicar: duración', await p.inputValue('[data-opciones-temporal] input[type=number]'), '| fija:', await p.isChecked('[data-opciones-temporal] input[type=radio] >> nth=1'));
  console.log('• errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
