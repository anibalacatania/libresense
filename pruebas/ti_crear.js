const { chromium } = require('playwright');
const { DIR } = require('./comun');
const fs = require('fs');
const log = (...a) => console.log('•', ...a);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 } }); ctx.setDefaultTimeout(15000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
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
  // demasiados atributos
  await p.goto('http://app/index.html#admin'); await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="ti"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'TI muchos'); await p.fill('textarea.h-40', 'A\nB\nC'); { const n = p.locator('input[type=number]'); await n.nth(0).fill('1'); await n.nth(1).fill('3'); await n.nth(2).fill('4'); }
  await p.fill('textarea.h-56', 'a\nb\nc\nd\ne\nf\ng');
  log('aviso:', await p.textContent('[data-opciones-temporal]'));
  await p.click('button:has-text("Generar vista previa")'); await p.waitForTimeout(300);
  log('error 7 atributos:', await p.locator('text=/máximo es de 6 atributos/').count());
  await p.screenshot({ path: 'ti_form.png', fullPage: true });
  await p.fill('textarea.h-56', 'Dulzor\nAmargor');
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  log('creado:', (await p.textContent('h2')), '|', await p.textContent('span.rounded-full >> nth=0'));
  await p.click('button:text-is("Análisis en vivo")'); await p.waitForTimeout(500);
  log('análisis vacío:', (await p.textContent('[data-analisis-ti]')).replace(/\s+/g, ' ').slice(0, 120));
  await p.click('button:text-is("Configuración")'); await p.waitForTimeout(300);
  log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
