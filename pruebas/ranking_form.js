const { chromium } = require('playwright');
const { DIR } = require('./comun');
const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 } }); ctx.setDefaultTimeout(15000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
  const log = (...a) => console.log('•', ...a);
  await p.goto('http://app/index.html#admin'); await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="ranking"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'Dulzor ranking');
  await p.fill('textarea.h-40', 'Jugo 5%\nJugo 8%\nJugo 11%');
  const n = p.locator('input[type=number]'); await n.nth(0).fill('2'); await n.nth(1).fill('4');
  log('campos de atributos visibles:', await p.locator('textarea.h-56').count(), '| duplicados visibles:', await p.locator('text=Duplicados (opcional)').count());
  await p.selectOption('[data-rk-tipo]', 'intensidad');
  await p.click('button:has-text("Generar vista previa")'); await p.waitForTimeout(200);
  log('sin atributo:', await p.locator('text=/Escribí el atributo/').count());
  await p.fill('[data-rk-atributo]', 'dulzor');
  await p.click('button:has-text("Generar vista previa")'); await p.waitForTimeout(200);
  log('vista previa:', (await p.textContent('body')).match(/Ranking \(ordenamiento\) · [^·]*·/)?.[0]);
  await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  const d = await p.evaluate(() => window.__falso.docs);
  log('guardado:', JSON.stringify(d[`estudios/${eid}`].ranking), '| sesiones', d[`estudios/${eid}`].sesiones.length);
  const q = await ctx.newPage(); q.on('pageerror', e => err.push(e.message));
  for (const [v, perm] of [['V1', [0, 1, 2]], ['V2', [0, 1, 2]], ['V3', [0, 2, 1]], ['V4', [0, 1, 2]]]) {
    await q.goto('http://app/index.html?e=' + eid); await q.waitForTimeout(400); await q.click(`button:text-is("${v}")`); await q.waitForSelector('text=/elegí la sesión/');
    await q.locator('text=Comenzar →').nth(0).click(); await q.waitForSelector('[data-ranking]');
    if (v === 'V1') { log('consigna:', (await q.textContent('[data-ranking]')).replace(/\s+/g, ' ').slice(0, 170)); await q.screenshot({ path: 'rk_int_pan.png', fullPage: true }); }
    // ordenar por nombre real (menos a más dulce): buscamos el código de cada producto en el diseño privado
    const priv = await q.evaluate(id => window.__falso.docs[`estudios/${id}/privado/diseno`].filas, eid);
    const cod = nombre => priv.map(f => f.split('|')).find(f => f[1] === v && f[0] === 'S1' && f[4] === nombre)[3];
    const prods = ['Jugo 5%', 'Jugo 8%', 'Jugo 11%'];
    for (const i of perm) await q.click(`[data-rk-muestra="${cod(prods[i])}"]`);
    await q.click('[data-enviar-ranking]'); await q.waitForTimeout(300);
  }
  await p.click('button:text-is("Análisis en vivo")'); await p.waitForSelector('[data-analisis-ranking]');
  log('análisis:', (await p.textContent('[data-analisis-ranking]')).replace(/\s+/g, ' ').slice(0, 420));
  await p.screenshot({ path: 'rk_int_an.png', fullPage: true });
  log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
