const { chromium } = require('playwright');
const { DIR } = require('./comun');
const log = (...a) => console.log('•', ...a);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 } }); ctx.setDefaultTimeout(8000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="rata"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'RATA tres sesiones'); await p.fill('textarea.h-40', 'Malbec\nCabernet\nSyrah');
  const n = p.locator('input[type=number]'); await n.nth(0).fill('3'); await n.nth(1).fill('3'); await n.nth(2).fill('3');
  await p.fill('textarea.h-56', 'Frutado');
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  // V2 empieza la sesión 3 antes de que se active la opción
  const q2 = await ctx.newPage(); await q2.goto('http://app/index.html?e=' + eid); await q2.click('button:text-is("V2")');
  await q2.click('[data-sesion="S3"]'); await q2.click('text=/Enviar y continuar/'); await q2.waitForTimeout(600); await q2.close();
  await p.click('button:text-is("Configuración")'); await p.check('[data-sesiones-en-orden] input'); await p.waitForSelector('text=/solo cuando haya terminado/');
  log('configuración:', (await p.textContent('[data-sesiones-en-orden] .rounded-lg')).trim());
  const q = await ctx.newPage(); q.on('pageerror', e => err.push(e.message)); await q.setViewportSize({ width: 400, height: 800 });
  await q.goto('http://app/index.html?e=' + eid); await q.click('button:text-is("V1")'); await q.waitForSelector('[data-sesion="S1"]');
  const estado = async () => (await q.$$eval('[data-sesion]', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim() + (x.disabled ? ' [bloqueada]' : '')))).join(' | ');
  log('V1 al entrar:', await estado()); await q.screenshot({ path: 'orden_bloqueo.png' });
  await q.click('[data-sesion="S1"]'); for (let i = 0; i < 3; i++) { await q.click('text=/Enviar y continuar|Finalizar sesión/'); await q.waitForTimeout(120); }
  await q.goto('http://app/index.html?e=' + eid); await q.click('button:text-is("V1")').catch(() => {}); await q.waitForSelector('[data-sesion="S1"]');
  log('V1 tras terminar la 1:', await estado());
  const q3 = await ctx.newPage(); await q3.goto('http://app/index.html?e=' + eid); await q3.click('button:text-is("V2")'); await q3.waitForSelector('[data-sesion="S1"]');
  log('V2 (había empezado la 3):', (await q3.$$eval('[data-sesion]', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim() + (x.disabled ? ' [bloqueada]' : '')))).join(' | ')); await q3.close();
  await p.uncheck('[data-sesiones-en-orden] input'); await p.waitForSelector('text=/en cualquier orden/');
  await q.reload(); await q.click('button:text-is("V1")').catch(() => {}); await q.waitForSelector('[data-sesion="S1"]');
  log('V1 con la opción desactivada:', await estado());
  log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
