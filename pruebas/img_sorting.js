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
  const docs = () => p.evaluate(() => window.__falso.docs);
  // crear
  await p.goto('http://app/index.html#admin'); await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="sorting"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'Frutas en imágenes');
  await p.click('[data-con-imagenes="true"]');
  await p.setInputFiles('[data-subir-imagenes]', ['frutilla', 'naranja', 'limon', 'kiwi', 'arandano'].map(n => require('path').join(require('./comun').IMAGENES, n + '.jpg')));
  await p.waitForSelector('[data-imagen="5"]', { timeout: 20000 });
  log('editor:', (await p.textContent('[data-editor-imagenes]')).replace(/\s+/g, ' ').slice(0, 120));
  const n = p.locator('input[type=number]'); await n.nth(0).fill('1'); await n.nth(1).fill('6');
  await p.fill('[data-imagen="3"] input', 'Limón');
  await p.screenshot({ path: 'img_form.png', fullPage: true });
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  let d = await docs(); let eid = Object.keys(d).find(k => /^estudios\/[^/]+$/.test(k) && d[k].nombre === 'Frutas en imágenes').split('/')[1];
  const imgsDe = d => Object.keys(d).filter(k => k.startsWith(`estudios/${eid}/publico/img_`));
  log('creado: imágenes guardadas', imgsDe(d).length, '| tamaño', imgsDe(d).map(k => Math.round(d[k].data.length / 1024) + 'k').join(','), '| mapa público', Object.keys(d[`estudios/${eid}/publico/diseno`].imagenes || {}).length,
    '| nombres', JSON.stringify(d[`estudios/${eid}/privado/diseno`].parametros.imagenes).slice(0, 120), '| flag', JSON.stringify(d[`estudios/${eid}`].sorting));
  log('nombre visible en público:', JSON.stringify(d[`estudios/${eid}/publico/diseno`]).includes('Limón'));
  // editar: quitar una, agregar otra, renombrar
  await p.goto('http://app/index.html#admin/editar/' + eid); await p.waitForSelector('[data-imagen="5"]', { timeout: 20000 });
  await p.click('[data-imagen="1"] button'); await p.setInputFiles('[data-subir-imagenes]', [require('path').join(require('./comun').IMAGENES, 'uva.jpg')]); await p.waitForSelector('[data-imagen="5"] input[value="uva"]');
  await p.fill('[data-imagen="5"] input', 'Uva'); await p.fill('[data-imagen="1"] input', 'Naranja');
  await p.click('button:has-text("Generar vista previa")'); await p.click('button:has-text("Guardar los cambios")'); await p.waitForTimeout(800);
  d = await docs();
  log('editado: imágenes', imgsDe(d).length, '| nombres', Object.keys(d[`estudios/${eid}/privado/diseno`].parametros.imagenes).join(', '), '| productos', d[`estudios/${eid}/privado/diseno`].parametros.vinos.join(', '));
  // duplicar
  await p.goto('http://app/index.html#admin/duplicar/' + eid); await p.waitForSelector('[data-imagen="5"]', { timeout: 20000 });
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForTimeout(800);
  d = await docs(); const e2 = Object.keys(d).find(k => /^estudios\/[^/]+$/.test(k) && /copia/.test(d[k].nombre)).split('/')[1];
  log('duplicado: imágenes', Object.keys(d).filter(k => k.startsWith(`estudios/${e2}/publico/img_`)).length);
  // panelista
  const q = await ctx.newPage(); q.on('pageerror', e => err.push(e.message)); await q.setViewportSize({ width: 390, height: 1100 });
  await q.goto('http://app/index.html?e=' + eid); await q.waitForTimeout(700);
  await q.click('button:text-is("V1")'); await q.waitForTimeout(300); await q.click('[data-sesion]'); await q.waitForSelector('[data-muestra] img');
  log('panelista ve imágenes:', await q.locator('[data-muestra] img').count(), '| códigos a la vista:', /\b\d{3}\b/.test(await q.textContent('[data-destino="bandeja"]')));
  await q.screenshot({ path: 'img_pan0.png', fullPage: true });
  await q.click('[data-muestra] >> nth=0 >> [data-ver-imagen]'); await q.waitForSelector('[data-visor-imagen]'); await q.screenshot({ path: 'img_visor.png' }); await q.keyboard.press('Escape');
  log('visor cerrado:', await q.locator('[data-visor-imagen]').count() === 0);
  // agrupar arrastrando: 2 grupos (3 + 2)
  const arr = async (i, dest) => { const a = await q.locator('[data-destino="bandeja"] [data-muestra]').nth(i).boundingBox(); const b = await q.locator(`[data-destino="${dest}"]`).boundingBox();
    await q.mouse.move(a.x + 20, a.y + 20); await q.mouse.down(); await q.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 }); await q.mouse.up(); await q.waitForTimeout(150); };
  await arr(0, 'nuevo'); await arr(0, 'nuevo');
  const g1 = await q.getAttribute('[data-grupo="1"]', 'data-destino'), g2 = await q.getAttribute('[data-grupo="2"]', 'data-destino');
  await arr(0, g1); await arr(0, g2); await arr(0, g1);
  await q.screenshot({ path: 'img_pan1.png', fullPage: true });
  await q.click('button:has-text("Listo")'); await q.waitForTimeout(300);
  await q.fill('[data-palabras-grupo="1"] input', 'rojizo'); await q.keyboard.press('Enter');
  await q.screenshot({ path: 'img_pan2.png', fullPage: true });
  await q.click('button:has-text("Seguir")').catch(async () => { await q.click('button:has-text("Revisar")'); }); await q.waitForTimeout(300);
  await q.click('button:has-text("Enviar sesión")'); await q.waitForTimeout(600);
  d = await q.evaluate(() => window.__falso.docs);
  log('respuestas V1:', Object.keys(d).filter(k => k.startsWith(`estudios/${eid}/respuestas/V1_`)).map(k => d[k].valores.Grupo + (d[k].def ? ':' + d[k].def.Palabras : '')).join(' '));
  // análisis
  await p.goto('http://app/index.html#admin'); await p.click(`[data-estudio="Frutas en imágenes"] p.font-bold`); await p.click('button:text-is("Análisis en vivo")'); await p.waitForTimeout(800);
  log('análisis:', (await p.textContent('main, body')).includes('Mostrar las imágenes'));
  log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
