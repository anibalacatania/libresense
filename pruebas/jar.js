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
  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="jar"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'JAR Torrontés'); await p.fill('textarea.h-40', 'Torrontés A\nTorrontés B\nTorrontés C');
  const n = p.locator('input[type=number]'); await n.nth(0).fill('1'); await n.nth(1).fill('3'); await n.nth(2).fill('6');
  await p.fill('textarea.h-56', 'Dulzor\nAcidez\nCuerpo');
  console.log('• escala por defecto:', await p.inputValue('[data-escala-jar]'));
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  const q = await ctx.newPage(); q.on('pageerror', e => err.push('P: ' + e.message));
  for (let i = 1; i <= 6; i++) {
    await q.goto('http://app/index.html?e=' + eid); await q.click(`button:text-is("V${i}")`); await q.click('[data-sesion="S1"]');
    for (let j = 0; j < 3; j++) {
      await q.waitForSelector('[data-jar="Dulzor"]');
      if (i === 1 && j === 0) { await q.click('button:has-text("Enviar y continuar")'); console.log('• aviso sin responder:', (await q.textContent('.bg-red-500\\/90')).trim()); await q.screenshot({ path: 'jar_pan.png', fullPage: true }); }
      const dulce = (i + j) % 3 === 0;          // a un tercio le sobra dulzor y le gusta menos
      await q.click(`[data-agrado="${dulce ? 4 : 7}"]`);
      await q.click(`[data-jar="Dulzor"] [data-jar-valor="${dulce ? 5 : 3}"]`);
      await q.click(`[data-jar="Acidez"] [data-jar-valor="${i % 2 ? 3 : 2}"]`);
      await q.click(`[data-jar="Cuerpo"] [data-jar-valor="3"]`);
      await q.click('button:has-text("Enviar y continuar"), button:has-text("Finalizar sesión")');
    }
    await q.waitForSelector('text=completada'); await q.waitForTimeout(600);
  }
  await p.click('button:text-is("Análisis en vivo")'); await p.waitForSelector('[data-penalidades]');
  console.log('• análisis:', (await p.textContent('[data-analisis-jar]')).replace(/\s+/g, ' ').slice(0, 260));
  console.log('• penalidades:', (await p.textContent('[data-penalidades] tbody')).replace(/\s+/g, ' ').slice(0, 300));
  await p.screenshot({ path: 'jar_analisis.png', fullPage: true });
  await p.click('button:text-is("Resultados")'); await p.waitForTimeout(800);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("R")>>nth=0')]).catch(() => [null]);
  if (dl) console.log('• CSV:', fs.readFileSync(await dl.path(), 'utf8').split('\n').slice(0, 2).join(' || ').slice(0, 250));
  console.log('• errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
