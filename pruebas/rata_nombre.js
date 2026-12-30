const { chromium } = require('playwright');
const { DIR } = require('./comun');
const log = (...a) => console.log('•', ...a);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1300, height: 950 } }); ctx.setDefaultTimeout(8000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="rata"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'RATA nombres');
  await p.fill('textarea.h-40', 'Malbec\nCabernet\nSyrah\nBonarda\nMerlot\nPinot\nTannat');
  const n = p.locator('input[type=number]'); await n.nth(0).fill('2'); await n.nth(1).fill('7'); await n.nth(2).fill('7');
  await p.fill('textarea.h-56', 'Frutado\nMadera');
  await p.evaluate(() => document.querySelectorAll('[data-avanzadas]').forEach(d => { d.open = true; })); await p.check('[data-pide-nombre] input'); await p.check('[data-repetir-codigos] input');
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  const ordenes = {};
  for (const nom of ['Ana García', 'Bruno Díaz']) {
    const q = await ctx.newPage(); q.on('pageerror', e => err.push(nom + ': ' + e.message));
    await q.goto('http://app/index.html?e=' + eid);
    await q.waitForSelector('#nombre-panelista, [data-seguir]');
    if (await q.isVisible('[data-seguir]')) await q.click('text=/^No soy/');
    await q.fill('#nombre-panelista', nom); await q.click('button:text-is("Empezar")'); await q.waitForSelector(`h1:text("${nom}")`);
    await q.locator('text=Comenzar →').first().click();
    const cods = []; for (let i = 0; i < 7; i++) { cods.push((await q.textContent('text=/^\\d{3}$/')).trim()); await q.click('text=/Enviar y continuar|Finalizar sesión/'); await q.waitForTimeout(100); }
    ordenes[nom] = cods; await q.waitForTimeout(500); await q.close();
  }
  log('orden de Ana  (S1):', ordenes['Ana García'].join(' ')); log('orden de Bruno(S1):', ordenes['Bruno Díaz'].join(' '));
  log('mismos 7 códigos, distinto orden:', JSON.stringify([...ordenes['Ana García']].sort()) === JSON.stringify([...ordenes['Bruno Díaz']].sort()) && ordenes['Ana García'].join() !== ordenes['Bruno Díaz'].join());
  await p.reload(); await p.waitForSelector('[data-panelista]');
  log('progreso:', (await p.$$eval('[data-panelista]', e => e.slice(0, 3).map(x => x.textContent.replace(/\s+/g, ' ')))).join(' | '));
  await p.click('button:text-is("Resultados")'); await p.waitForSelector('th:text-is("Nombre")');
  log('resultados con nombre:', (await p.$$eval('tbody tr', e => [...new Set(e.map(x => x.children[2].textContent + '=' + x.children[3].textContent))])).join(', '));
  log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
