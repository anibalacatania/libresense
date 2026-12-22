const { chromium } = require('playwright');
const { afirmar } = require('./comun');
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
  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="rata"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'Agregar panelistas');
  await p.fill('textarea.h-40', 'Malbec\nCabernet\nSyrah\nBonarda');
  const nums = p.locator('input[type=number]'); await nums.nth(0).fill('2'); await nums.nth(1).fill('4'); await nums.nth(2).fill('6');
  await p.fill('textarea.h-56', 'Frutado\nAcidez');
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('__falso')).docs);
  const q = await ctx.newPage(); q.on('pageerror', e => err.push('panelista: ' + e.message));
  await q.goto('http://app/index.html?e=' + eid);
  await q.click('button:text-is("V2")'); await q.waitForSelector('text=/elegí la sesión/'); await q.locator('text=Comenzar →').nth(0).click();
  for (let i = 0; i < 2; i++) { await q.click('text=/Enviar y continuar|Finalizar sesión/'); await q.waitForTimeout(150); }
  let d = await st(); const antes = Object.keys(d).filter(k => k.includes(`${eid}/respuestas/`)).length;
  const privAntes = d[`estudios/${eid}/privado/diseno`].filas.slice();
  // agregar 3
  await p.click('button:text-is("Progreso")').catch(() => {}); await p.click('[data-agregar-panelistas]');
  log('diálogo:', (await p.textContent('[data-dialogo-agregar]')).replace(/\s+/g, ' ').slice(0, 330));
  await p.fill('[data-cuantos]', '3'); await p.waitForTimeout(100);
  log('aviso con 9:', (await p.textContent('[data-dialogo-agregar]')).match(/Con 9[^.]*\./)?.[0]);
  await p.screenshot({ path: 'agregar_dialogo.png' });
  await p.click('[data-confirmar-agregar]'); await p.waitForSelector('text=/Listo: se agregaron/');
  log('hecho:', (await p.textContent('[data-dialogo-agregar]')).replace(/\s+/g, ' ').slice(0, 160));
  await p.click('button:text-is("Cerrar")');
  log('tarjetas en progreso:', await p.locator('[data-panelista]').count());
  d = await st();
  const pf = d[`estudios/${eid}/privado/diseno`].filas;
  afirmar(Object.keys(d).filter(k => k.includes(`${eid}/respuestas/`)).length === antes && JSON.stringify(pf.slice(0, privAntes.length)) === JSON.stringify(privAntes) && pf.length - privAntes.length === 24, 'agregar 3 panelistas no toca lo anterior y suma 3×8 filas');
  log('respuestas intactas:', Object.keys(d).filter(k => k.includes(`${eid}/respuestas/`)).length === antes, '| filas viejas intactas:', JSON.stringify(pf.slice(0, privAntes.length)) === JSON.stringify(privAntes),
    '| filas nuevas:', pf.length - privAntes.length, '(esperadas 3×8 = 24) | panelistas:', d[`estudios/${eid}`].panelistas.join(','), '| nPanelistas:', d[`estudios/${eid}/privado/diseno`].parametros.nPanelistas);
  // orden de V7..V9 por sesión
  ['V7', 'V8', 'V9', 'V3'].forEach(v => log(v, pf.filter(f => f.split('|')[1] === v && f.startsWith('S1')).map(f => f.split('|')[4]).join(' → ')));
  // el nuevo panelista entra
  await q.goto('http://app/index.html?e=' + eid); await q.waitForTimeout(500);
  log('V9 en la lista:', await q.locator('button:text-is("V9")').count());
  await q.click('button:text-is("V9")'); await q.waitForSelector('text=/elegí la sesión/'); await q.locator('text=Comenzar →').nth(0).click();
  await q.click('text=/Enviar y continuar|Finalizar sesión/'); await q.waitForTimeout(400);
  d = await st(); log('V9 respondió:', Object.keys(d).filter(k => k.includes(`${eid}/respuestas/V9_`)).length);
  // planilla de servicio incluye a V9
  await p.click('button:text-is("Planilla de servicio")'); await p.waitForTimeout(400);
  log('planilla con V9:', (await p.textContent('body')).includes('V9'));
  // triangular: 5 + 1
  await p.goto('http://app/index.html#admin'); await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="triangular"]');
  await p.fill('input[placeholder="Ej: Corcho natural vs técnico"]', 'Tri agregar');
  await p.fill('textarea.h-28', 'A ; B'); await p.locator('input[type=number]').first().fill('5');
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=/Crear y publicar/'); await p.waitForTimeout(800);
  const e2 = (await p.evaluate(() => location.hash)).split('/')[2];
  await p.click('[data-agregar-panelistas]'); await p.waitForTimeout(100);
  log('triangular aviso:', (await p.textContent('[data-dialogo-agregar]')).match(/Con 6[^.]*\./)?.[0]);
  await p.click('[data-confirmar-agregar]'); await p.waitForSelector('text=/Listo: se agregaron/');
  d = await st(); const tf = d[`estudios/${e2}/privado/diseno`].filas.map(f => f.split('|'));
  const pat = {}; ['V1','V2','V3','V4','V5','V6'].forEach(v => { const x = tf.filter(f => f[1] === v).sort((a, b) => a[2] - b[2]).map(f => f[4]).join(''); pat[x] = (pat[x] || 0) + 1; });
  afirmar(Object.keys(pat).length === 6 && new Set(tf.map(f => f[3])).size === tf.length, 'triangular con 6 panelistas: los 6 órdenes una vez cada uno y códigos sin repetir');
  log('triangular patrones con 6:', JSON.stringify(pat), '| códigos únicos:', new Set(tf.map(f => f[3])).size === tf.length);
  log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
