const { chromium } = require('playwright');
const { DIR } = require('./comun');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 } }); ctx.setDefaultTimeout(8000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="descriptiva"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'QDA en orden'); await p.fill('textarea.h-40', 'Malbec\nCabernet\nSyrah');
  const n = p.locator('input[type=number]'); await n.nth(0).fill('1'); await n.nth(1).fill('3'); await n.nth(2).fill('3');
  console.log('• con 1 sesión, aparece la opción:', await p.isVisible('[data-en-orden-form]'));
  await n.nth(0).fill('2'); console.log('• con 2 sesiones, aparece la opción:', await p.isVisible('[data-en-orden-form]'));
  await p.fill('textarea.h-56', 'Frutado'); await p.check('[data-en-orden-form] input');
  await p.screenshot({ path: 'orden_form.png', fullPage: true });
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  await p.click('button:text-is("Configuración")'); console.log('• en Configuración queda tildada:', await p.isChecked('[data-sesiones-en-orden] input'));
  const q = await ctx.newPage(); await q.goto('http://app/index.html?e=' + eid); await q.click('button:text-is("V1")'); await q.waitForSelector('[data-sesion="S2"]');
  console.log('• panelista, sesión 2:', (await q.textContent('[data-sesion="S2"]')).replace(/\s+/g, ' ').trim(), '| bloqueada:', await q.isDisabled('[data-sesion="S2"]'));
  // concurso: 4 muestras en series de 2
  await p.goto('http://app/index.html#admin'); await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="concurso"]');
  await p.fill('input[placeholder^="Ej: Concurso"]', 'Concurso en orden'); await p.fill('textarea.h-48', 'A\nB\nC\nD'); await p.locator('input[type=number]').nth(1).fill('2');
  await p.check('[data-en-orden-form] input'); await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar el concurso'); await p.waitForSelector('text=sesiones completadas');
  await p.click('button:text-is("Configuración")'); console.log('• concurso, en Configuración:', await p.textContent('[data-sesiones-en-orden] h3'), await p.isChecked('[data-sesiones-en-orden] input'));
  console.log('• errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
