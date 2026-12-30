const { chromium } = require('playwright');
const { DIR } = require('./comun');
const log = (...a) => console.log('•', ...a);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1300, height: 950 } }); ctx.setDefaultTimeout(8000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push('admin: ' + e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
  // RATA con cuestionario al inicio + una pregunta propia
  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="rata"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'RATA con cuestionario'); await p.fill('textarea.h-40', 'Malbec\nCabernet\nSyrah');
  const nums = p.locator('input[type=number]'); await nums.nth(0).fill('1'); await nums.nth(1).fill('3'); await nums.nth(2).fill('3');
  await p.fill('textarea.h-56', 'Frutado\nAcidez');
  await p.evaluate(() => document.querySelectorAll('[data-avanzadas]').forEach(d => { d.open = true; })); await p.check('[data-editor-cuestionario] input[type=checkbox] >> nth=0');
  log('preguntas por defecto:', (await p.$$eval('[data-editor-cuestionario] label', e => e.filter(x => x.querySelector('input:checked')).map(x => x.textContent.split(' ')[0]))).join(','));
  await p.fill('[data-editor-cuestionario] textarea', '¿Comprás vino en supermercado? ; Sí ; No\n¿Qué uva preferís?');
  await p.check('[data-editor-cuestionario] >> text=Antes de la primera muestra');
  await p.screenshot({ path: 'cu_editor.png', fullPage: true });
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  // panelista
  const q = await ctx.newPage(); await q.setViewportSize({ width: 400, height: 900 }); q.on('pageerror', e => err.push('panelista: ' + e.message));
  await q.goto('http://app/index.html?e=' + eid); await q.click('button:text-is("V1")'); await q.locator('text=Comenzar →').first().click();
  await q.waitForSelector('[data-cuestionario]'); log('pantalla:', await q.textContent('h1'), '| preguntas:', (await q.$$('[data-cuestionario] > div')).length);
  await q.click('button:has-text("Enviar y empezar")'); log('sin responder →', await q.textContent('text=/Falta responder/'));
  await q.screenshot({ path: 'cu_movil.png', fullPage: true });
  for (const [preg, op] of [['preg-edad', '25 a 34'], ['preg-genero', 'Mujer'], ['preg-frecuencia', 'Una vez por semana'], ['preg-compra', 'Supermercado'], ['preg-conocimiento', 'Poco'], ['preg-p1', 'Sí']])
    await q.click(`#${preg} button:text-is("${op}")`);
  await q.fill('#preg-p2 input', 'Malbec');
  await q.click('button:has-text("Enviar y empezar")'); await q.waitForSelector('text=/Muestra 1 de 3/'); log('después del cuestionario → evaluando:', await q.textContent('text=/Muestra 1 de 3/'));
  for (let i = 0; i < 3; i++) { await q.click('text=/Enviar y continuar|Finalizar sesión/'); await q.waitForTimeout(120); }
  log('fin de sesión (no vuelve a preguntar):', await q.textContent('h1'));
  // admin: resultados
  await p.reload(); await p.click('button:text-is("Resultados")'); await p.waitForSelector('[data-perfil-consumidores]');
  log('resultados:', (await p.textContent('[data-perfil-consumidores] h3')).replace(/\s+/g, ' '), '| respuestas de muestras:', await p.textContent('text=/respuestas de/'));
  await p.screenshot({ path: 'cu_resultados.png', fullPage: true });
  // configuración: cambiar a "al final" sin borrar
  await p.click('button:text-is("Configuración")'); await p.check('section:has-text("Cuestionario del consumidor") >> text=Al terminar la sesión');
  await p.click('button:has-text("Guardar el cuestionario")'); await p.waitForSelector('text=/Cuestionario guardado/'); log('config: guardado sin borrar');
  // con "al final": otro panelista evalúa y el cuestionario aparece al terminar
  const q2 = await ctx.newPage(); await q2.setViewportSize({ width: 400, height: 900 }); q2.on('pageerror', e => err.push('panelista2: ' + e.message));
  await q2.goto('http://app/index.html?e=' + eid); await q2.click('button:text-is("V2")'); await q2.locator('text=Comenzar →').first().click();
  log('al final → empieza directo:', await q2.textContent('text=/Muestra 1 de 3/'));
  for (let i = 0; i < 3; i++) { await q2.click('text=/Enviar y continuar|Finalizar sesión/'); await q2.waitForTimeout(120); }
  log('al terminar →', await q2.textContent('h1'));
  for (const [preg, op] of [['preg-edad', '45 a 54'], ['preg-genero', 'Varón'], ['preg-frecuencia', 'Todos los días'], ['preg-compra', 'Supermercado'], ['preg-conocimiento', 'Bastante'], ['preg-p1', 'No']])
    await q2.click(`#${preg} button:text-is("${op}")`);
  await q2.click('button:has-text("Enviar y terminar")'); log('después →', await q2.textContent('h1')); await q2.close();
  // CATA con datos inyectados para segmentar
  await p.goto('http://app/index.html#admin'); await p.waitForSelector('text=+ Nuevo estudio');
  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="cata"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'CATA consumidores'); await p.fill('textarea.h-40', 'A\nB\nC');
  const n2 = p.locator('input[type=number]'); await n2.nth(0).fill('1'); await n2.nth(1).fill('3'); await n2.nth(2).fill('12');
  await p.fill('textarea.h-56', 'Frutado\nDulce\nÁcido\nAmargo'); await p.evaluate(() => document.querySelectorAll('[data-avanzadas]').forEach(d => { d.open = true; })); await p.check('[data-editor-cuestionario] input[type=checkbox] >> nth=0');
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  await p.evaluate(() => { const st = JSON.parse(localStorage.getItem('__falso'));
    const k = Object.keys(st.docs).find(k => /^estudios\/[^/]+$/.test(k) && st.docs[k].nombre === 'CATA consumidores');
    st.docs[k + '/privado/diseno'].filas.map(t => t.split('|')).forEach(([S, V, O, C, N]) => { const n = +V.slice(1), mujer = n % 2 === 0;
      st.docs[`${k}/respuestas/${V}_${S}_${O}`] = { Sesion: S, Valuador: V, Orden: +O, CodigoProducto: C, ts: new Date().toISOString(),
        valores: { Aceptabilidad: N === 'A' ? (mujer ? 8 : 4) : N === 'B' ? (mujer ? 4 : 8) : 6, Frutado: N === 'A' ? 1 : 0, Dulce: mujer && N === 'A' ? 1 : 0, 'Ácido': N === 'B' ? 1 : 0, Amargo: N === 'C' ? 1 : 0 } };
      st.docs[`${k}/respuestas/${V}_PERFIL_99`] = { Sesion: 'PERFIL', Valuador: V, Orden: 99, CodigoProducto: 'PERFIL', ts: new Date().toISOString(),
        valores: { edad: n < 7 ? '18 a 24' : '35 a 44', genero: mujer ? 'Mujer' : 'Varón', frecuencia: 'Una vez por semana', compra: 'Supermercado', conocimiento: 'Poco' } }; });
    localStorage.setItem('__falso', JSON.stringify(st)); });
  await p.reload(); await p.click('button:text-is("Análisis en vivo")'); await p.waitForSelector('[data-segmento]');
  const agrado = async () => (await p.textContent('text=/evaluaciones ·/')).replace(/\s+/g, ' ');
  log('todos:', await agrado());
  log('opciones de segmento:', (await p.$$eval('[data-segmento] option', e => e.map(x => x.textContent))).join(' | '));
  await p.selectOption('[data-segmento] select', 'genero|Mujer'); await p.waitForTimeout(300);
  log('solo mujeres:', await agrado(), '|', (await p.textContent('[data-segmento]')).replace(/\s+/g, ' ').slice(-60));
  await p.screenshot({ path: 'cu_segmento.png', fullPage: true });
  log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
