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
  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="formulario"]');
  await p.fill('[aria-label="Título del cuestionario"]', 'Encuesta de la feria');
  await p.fill('[aria-label="Descripción"] >> nth=0', 'Gracias por venir al stand.');
  // P1: opción múltiple obligatoria con Otra
  const ed = i => p.locator(`[data-editor-pregunta="${i}"]`);
  await ed(0).locator('[aria-label="Pregunta"]').fill('¿Cómo nos conociste?');
  await ed(0).locator('[aria-label="Opción 1"]').fill('Redes'); await ed(0).locator('[aria-label="Opción 1"]').press('Enter'); await p.keyboard.type('Amigos'); await p.keyboard.press('Enter'); await p.keyboard.type('Cartel');
  console.log('• opciones tras escribir con saltos:', await ed(0).locator('input[aria-label^="Opción"]').count());
  await ed(0).locator('text=o agregar “Otra”').click(); await ed(0).locator('[data-obligatoria]').check();
  // P2: casillas
  await p.click('[data-agregar-pregunta]'); await ed(1).locator('[aria-label="Tipo de pregunta"]').selectOption('casillas');
  await ed(1).locator('[aria-label="Pregunta"]').fill('¿Qué vinos probaste?');
  await ed(1).locator('[aria-label="Opción 1"]').fill('Malbec'); await ed(1).locator('[aria-label="Opción 1"]').press('Enter');
  await ed(1).locator('[aria-label="Opción 2"]').fill('Bonarda'); await ed(1).locator('[data-agregar-opcion]').click(); await ed(1).locator('[aria-label="Opción 3"]').fill('Torrontés');
  // sección
  await p.click('[data-agregar-seccion]'); await ed(2).locator('[aria-label="Pregunta"]').fill('Tu opinión');
  // P3: escala obligatoria
  await p.click('[data-agregar-pregunta]'); await ed(3).locator('[aria-label="Tipo de pregunta"]').selectOption('escala');
  await ed(3).locator('[aria-label="Pregunta"]').fill('¿Cuánto te gustó?'); await ed(3).locator('[data-obligatoria]').check();
  await ed(3).locator('input[placeholder="Etiqueta (opcional)"]').nth(0).fill('Nada'); await ed(3).locator('input[placeholder="Etiqueta (opcional)"]').nth(1).fill('Muchísimo');
  // P4: cuadrícula
  await p.click('[data-agregar-pregunta]'); await ed(4).locator('[aria-label="Tipo de pregunta"]').selectOption('cuadricula');
  await ed(4).locator('[aria-label="Pregunta"]').fill('Calificá');
  await ed(4).locator('[aria-label="Fila 1"]').fill('Atención'); await ed(4).locator('text=Agregar fila').click(); await ed(4).locator('[aria-label="Fila 2"]').fill('Precio');
  await ed(4).locator('[aria-label="Columna 1"]').fill('Mal'); await ed(4).locator('text=Agregar columna').click(); await ed(4).locator('[aria-label="Columna 2"]').fill('Bien');
  // P5: párrafo y P6 número
  await p.click('[data-agregar-pregunta]'); await ed(5).locator('[aria-label="Tipo de pregunta"]').selectOption('parrafo'); await ed(5).locator('[aria-label="Pregunta"]').fill('Comentarios');
  await p.click('[data-agregar-pregunta]'); await ed(6).locator('[aria-label="Tipo de pregunta"]').selectOption('numero'); await ed(6).locator('[aria-label="Pregunta"]').fill('Edad');
  await p.check('[data-otra-respuesta-op]');
  await p.screenshot({ path: 'form_editor.png', fullPage: true });
  await p.click('[data-vista-previa-formulario]'); await p.waitForSelector('[data-formulario]');
  await p.screenshot({ path: 'form_previa.png', fullPage: true });
  await p.click('text=✏️ Preguntas');
  await p.click('[data-guardar-formulario]'); await p.waitForSelector('[data-respuestas-formulario]');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  console.log('• creado, pestañas:', (await p.locator('.border-b.mb-5 button').allTextContents()).join(' | '));
  // responder
  const q = await ctx.newPage(); q.on('pageerror', e => err.push('R: ' + e.message));
  await q.goto('http://app/index.html?e=' + eid); await q.waitForSelector('[data-formulario]');
  await q.click('text=Siguiente'); console.log('• sin responder la obligatoria:', await q.isVisible('text=Esta pregunta es obligatoria'));
  await q.check('label:has-text("Amigos") input'); await q.check('label:has-text("Malbec") input'); await q.check('label:has-text("Torrontés") input');
  await q.screenshot({ path: 'form_resp1.png', fullPage: true });
  await q.click('text=Siguiente'); await q.waitForSelector('text=Tu opinión');
  await q.click('button:text-is("4")'); await q.check('[aria-label="Atención: Bien"]'); await q.check('[aria-label="Precio: Mal"]');
  await q.fill('textarea', 'Muy lindo todo'); await q.fill('input[type=number]', '34');
  await q.screenshot({ path: 'form_resp2.png', fullPage: true });
  await q.click('[data-enviar-formulario]'); await q.waitForSelector('[data-formulario-enviado]');
  // segunda respuesta, con "Otra"
  await q.click('[data-otra-respuesta]'); await q.waitForSelector('[data-formulario]');
  await q.fill('[aria-label="Otra"]', 'La radio'); await q.click('text=Siguiente'); await q.screenshot({ path: 'form_resp3.png', fullPage: true }); await q.click('button:text-is("5")'); await q.click('[data-enviar-formulario]');
  await q.waitForSelector('[data-formulario-enviado]'); await q.waitForTimeout(300);
  // admin
  await p.waitForFunction(() => document.querySelector('[data-total-respuestas]').textContent.startsWith('2'));
  const res = await p.locator('[data-resumen-pregunta]').allTextContents();
  res.forEach(t => console.log('  ·', t.replace(/\s+/g, ' ').slice(0, 150)));
  await p.screenshot({ path: 'form_resumen.png', fullPage: true });
  await p.click('button:text-is("Individual")'); console.log('• individual:', (await p.textContent('[data-individual]')).replace(/\s+/g, ' ').slice(0, 160));
  await p.click('button:text-is("Planilla")'); console.log('• planilla:', (await p.textContent('[data-planilla-formulario]')).replace(/\s+/g, ' ').slice(0, 260));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-descargar-tabla] button:has-text("R")')]);
  const fs = require('fs'); const csv = fs.readFileSync(await dl.path(), 'utf8'); console.log('• CSV:\n' + csv.split('\n').slice(0, 3).join('\n'));
  // editar con respuestas: agregar pregunta
  await p.click('button:text-is("Preguntas")'); await p.waitForSelector('[data-form-formulario]');
  await p.click('[data-agregar-pregunta]'); await p.locator('[data-editor-pregunta="7"] [aria-label="Pregunta"]').fill('¿Volverías?');
  await p.click('[data-guardar-formulario]'); await p.waitForSelector('text=Cambios guardados');
  await p.click('button:text-is("Respuestas")'); console.log('• tras editar, respuestas:', await p.textContent('[data-total-respuestas]'), '| preguntas en resumen:', await p.locator('[data-resumen-pregunta]').count());
  // borrar una respuesta
  await p.click('button:text-is("Individual")'); await p.click('[data-borrar-respuesta]'); await p.click('text=Sí, borrar');
  await p.waitForFunction(() => document.querySelector('[data-total-respuestas]').textContent.startsWith('1')); console.log('• borrada una: quedan 1');
  // cerrar
  await p.uncheck('[data-acepta-respuestas]'); await p.waitForSelector('text=No acepta respuestas');
  await q.goto('http://app/index.html?e=' + eid); await q.waitForTimeout(500); console.log('• cerrado, el link muestra:', (await q.textContent('body')).replace(/\s+/g, ' ').slice(0, 80));
  // tarjeta en la lista y duplicar
  await p.goto('http://app/index.html#admin'); await p.waitForSelector('[data-estudio]');
  console.log('• tarjeta:', (await p.textContent('[data-estudio="Encuesta de la feria"]')).replace(/\s+/g, ' ').slice(0, 90));
  await p.click('[data-estudio="Encuesta de la feria"] [aria-label="Más opciones"]'); await p.click('text=⧉ Duplicar');
  await p.waitForSelector('[data-form-formulario]'); console.log('• duplicar, preguntas copiadas:', await p.locator('[data-editor-pregunta]').count(), await p.inputValue('[aria-label="Título del cuestionario"]'));
  await p.click('[data-guardar-formulario]'); await p.waitForSelector('[data-respuestas-formulario]'); console.log('• copia creada con', await p.textContent('[data-total-respuestas]'));
  // descargar todo (ZIP)
  await p.goto('http://app/index.html#admin'); await p.waitForSelector('[data-descargar-todo]');
  const [z] = await Promise.all([p.waitForEvent('download'), p.click('[data-descargar-todo]')]); console.log('• ZIP:', z.suggestedFilename());
  console.log('• errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
