// Napping con imágenes: el organizador sube imágenes en vez de productos; el panelista las ve (y amplía) y las ubica en la
// hoja como fichas con la imagen; el mapa de consenso (AFM) muestra las imágenes, con la opción de sacarlas.
const { chromium } = require('playwright');
const path = require('path');
const { DIR, IMAGENES, afirmar } = require('./comun');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 } }); ctx.setDefaultTimeout(15000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push('admin: ' + e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }

  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="napping"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'Frutas en la hoja');
  await p.click('[data-con-imagenes="true"]');
  const frutas = ['frutilla', 'naranja', 'limon', 'kiwi', 'arandano'];
  await p.setInputFiles('[data-subir-imagenes]', frutas.map(n => path.join(IMAGENES, n + '.jpg')));
  await p.waitForSelector('[data-imagen="5"]', { timeout: 20000 });
  afirmar(true, 'el Napping acepta imágenes en vez de productos');
  const n = p.locator('input[type=number]'); await n.nth(0).fill('1'); await n.nth(1).fill('3');
  await p.screenshot({ path: 'img_napping_form.png', fullPage: true });
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  const d = await p.evaluate(id => { const st = JSON.parse(localStorage.getItem('__falso')).docs;
    return { est: st[`estudios/${id}`], pub: st[`estudios/${id}/publico/diseno`], priv: st[`estudios/${id}/privado/diseno`], imgs: Object.keys(st).filter(k => k.startsWith(`estudios/${id}/publico/img_`)).length }; }, eid);
  afirmar(d.est.napping.imagenes === true && d.imgs === 5 && Object.keys(d.pub.imagenes || {}).length === 5, 'guarda las 5 imágenes y el mapa código → imagen');
  afirmar(!JSON.stringify(d.pub).includes('frutilla'), 'los panelistas no ven los nombres');
  const cods = {}; d.priv.filas.forEach(t => { const [, V, , C, N] = t.split('|'); cods[`${V}|${C}`] = N; });

  // posiciones: los cítricos juntos a la izquierda, las bayas a la derecha
  const lugar = { frutilla: [0.8, 0.75], arandano: [0.85, 0.45], naranja: [0.12, 0.55], limon: [0.3, 0.15], kiwi: [0.5, 0.85] };
  for (const v of ['V1', 'V2', 'V3']) {
    const q = await ctx.newPage(); q.on('pageerror', e => err.push(v + ': ' + e.message)); await q.setViewportSize({ width: 1250, height: 1500 });   // la hoja entera a la vista
    await q.goto('http://app/index.html?e=' + eid); await q.click(`button:text-is("${v}")`); await q.click('[data-sesion="S1"]');
    await q.waitForSelector('[data-foto-hoja]');
    if (v === 'V1') {
      afirmar(await q.locator('[data-ver-imagen] img').count() === 5, 'arriba, las 5 imágenes en el orden en que hay que mirarlas');
      await q.click('[data-ver-imagen] >> nth=0'); await q.waitForSelector('[data-visor-imagen]'); afirmar(true, 'tocar una la muestra en grande');
      await q.click('[data-visor-imagen]'); await q.waitForTimeout(200);
      afirmar(await q.locator('[data-zona="bandeja"] [data-foto-hoja]').count() === 5, 'en la bandeja, cada ficha es la imagen');
    }
    const hoja = await q.locator('[data-zona="hoja"]').boundingBox();
    const fichas = await q.$$eval('[data-zona="bandeja"] [data-muestra]', es => es.map(e => e.getAttribute('data-muestra')));
    for (const c of fichas) {
      const [x, y] = lugar[cods[`${v}|${c}`]], j = (v.charCodeAt(1) - 50) * 0.03;
      await q.click(`[data-zona="bandeja"] [data-muestra="${c}"]`);
      await q.mouse.click(hoja.x + hoja.width * (x + j), hoja.y + hoja.height * (1 - y - j));
    }
    if (v === 'V1') await q.screenshot({ path: 'img_napping_hoja.png', fullPage: true });
    await q.click('text=Listo, agregar palabras →'); await q.waitForSelector('[data-palabras] img');
    afirmar(true, `${v}: en el paso de las palabras cada muestra se identifica con su imagen`);
    await q.click('text=Revisar y enviar →'); await q.click('text=Enviar sesión ✓'); await q.waitForSelector('text=/completada/'); await q.waitForTimeout(300); await q.close();
  }
  await p.click('button:text-is("Análisis en vivo")'); await p.waitForSelector('[data-foto-mapa]');
  afirmar(await p.locator('[data-foto-mapa]').count() === 5, 'el mapa de consenso muestra las 5 imágenes');
  await p.screenshot({ path: 'img_napping_mapa.png', fullPage: true });
  await p.uncheck('[data-fotos-mapa]');
  afirmar(await p.locator('[data-foto-mapa]').count() === 0, 'se pueden sacar las imágenes del mapa');

  console.log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
