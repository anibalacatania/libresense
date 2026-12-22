const { chromium } = require('playwright');
const { DIR } = require('./comun');
const log = (...a) => console.log('•', ...a);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 } });
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push('admin: ' + e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
  // estudio RATA: 3 vinos, 2 repeticiones (2 sesiones), 3 panelistas
  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="rata"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'Prueba borrar panelista');
  await p.fill('textarea.h-40', 'Malbec\nCabernet\nSyrah');
  const nums = p.locator('input[type=number]'); await nums.nth(0).fill('2'); await nums.nth(1).fill('3'); await nums.nth(2).fill('3');
  await p.fill('textarea.h-56', 'Frutado\nAcidez');
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  const nResp = () => p.evaluate(() => { const st = JSON.parse(localStorage.getItem('__falso')); const c = {};
    Object.keys(st.docs).filter(k => k.includes('/respuestas/')).forEach(k => { const d = st.docs[k]; const x = d.Valuador + '_' + d.Sesion; c[x] = (c[x] || 0) + 1; }); return c; });
  // panelista: misma ventana del navegador (los cambios llegan en vivo, como desde la nube)
  const q = await ctx.newPage(); q.on('pageerror', e => err.push('panelista: ' + e.message));
  await q.goto('http://app/index.html?e=' + eid);
  const responder = async (V, ses, n) => { await q.click(`button:text-is("${V}")`).catch(() => {}); await q.waitForSelector('text=/elegí la sesión/');
    await q.locator('text=Comenzar →').nth(ses).click(); for (let i = 0; i < n; i++) { await q.click('text=/Enviar y continuar|Finalizar sesión/'); await q.waitForTimeout(120); } };
  // V2 completa la sesión 1; V1 completa la sesión 1 y hace 1 muestra de la sesión 2
  await responder('V2', 0, 3); await q.click('text=/Volver a mis sesiones|Mis sesiones/').catch(() => {}); 
  await q.goto('http://app/index.html?e=' + eid); await responder('V1', 0, 3);
  await q.goto('http://app/index.html?e=' + eid); await q.click('button:text-is("V1")'); await q.waitForSelector('text=/elegí la sesión/');
  await q.locator('text=/Comenzar →|Continuar →/').last().click(); await q.click('text=/Enviar y continuar/'); await q.waitForTimeout(200);
  log('antes:', JSON.stringify(await nResp()), '| panelista V1 está evaluando:', await q.isVisible('text=/Sesión 2/'));
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'bp_progreso.png' });
  // borrar SOLO la sesión S2 de V1 mientras está evaluándola
  await p.click('[data-panelista="V1"]'); await p.waitForSelector('[role=dialog]');
  log('opciones:', (await p.$$eval('[role=dialog] label', e => e.map(x => x.textContent))).join(' | '));
  await p.click('[role=dialog] label:has-text("Solo la sesión S2")');
  log('botón:', await p.textContent('[role=dialog] button.bg-red-600'));
  await p.screenshot({ path: 'bp_dialogo.png' });
  await p.click('[role=dialog] button.bg-red-600'); await p.waitForSelector('text=/Listo: se borr/');
  log('mensaje:', await p.textContent('[role=dialog] .rounded-lg:has-text("Listo")').catch(() => ''));
  await p.click('[role=dialog] button:text-is("Cerrar")');
  await q.waitForSelector('[data-aviso]', { timeout: 5000 }).catch(() => {});
  log('después de borrar S2 de V1:', JSON.stringify(await nResp()));
  log('panelista V1 → aviso:', await q.textContent('[data-aviso]').catch(() => 'NO APARECIÓ'));
  log('V1 sesiones:', (await q.$$eval('button:has-text("Sesión")', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim()))).join(' ; '));
  await q.screenshot({ path: 'bp_panelista.png' });
  // ahora V1 completo (todas las sesiones)
  await p.click('[data-panelista="V1"]'); await p.waitForSelector('[role=dialog]'); await p.click('[role=dialog] button.bg-red-600'); await p.waitForSelector('text=/Listo: se borr/');
  await p.click('[role=dialog] button:text-is("Cerrar")'); await q.waitForTimeout(500);
  log('después de borrar todo V1:', JSON.stringify(await nResp()));
  log('panelista V1 → aviso:', await q.textContent('[data-aviso]').catch(() => '-'));
  log('progreso en admin:', (await p.$$eval('[data-panelista]', e => e.map(x => x.textContent.replace(/\s+/g, ' ')))).join(' | '));
  // V1 vuelve a evaluar la sesión 1 desde el principio
  await q.locator('text=Comenzar →').first().click(); log('V1 empieza de nuevo en:', await q.textContent('text=/Muestra|Vino|\\d{3}/').catch(() => '?'));
  // con el estudio cerrado: no deja
  await p.click('button:text-is("Configuración")'); await p.click('text=/Cerrar el estudio|Cerrar estudio/').catch(() => {}); await p.waitForTimeout(400);
  await p.click('button:text-is("Progreso")'); await p.click('[data-panelista="V2"]'); await p.waitForSelector('[role=dialog]');
  log('cerrado →', await p.textContent('[role=dialog] p.text-amber-800').catch(() => '(sin aviso)'), '| botón deshabilitado:', await p.isDisabled('[role=dialog] button.bg-red-600').catch(() => 'n/a'));
  log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
