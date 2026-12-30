// Consentimiento informado: el organizador lo activa y completa el modelo; el panelista lo lee y acepta antes de
// empezar (una vez, y de nuevo si cambia el texto); queda registrado y se descarga. También en un cuestionario.
const { chromium } = require('playwright');
const { DIR, afirmar } = require('./comun');
(async () => {
  const b = await chromium.launch();
  const nuevoCtx = async () => { const c = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 } }); c.setDefaultTimeout(10000);
    await c.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
      return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); }); return c; };
  const ctx = await nuevoCtx();
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push('admin: ' + e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }

  // RATA con consentimiento
  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="rata"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'RATA con consentimiento'); await p.fill('textarea.h-40', 'Malbec\nCabernet\nSyrah');
  const nums = p.locator('input[type=number]'); await nums.nth(0).fill('1'); await nums.nth(1).fill('3'); await nums.nth(2).fill('3');
  await p.fill('textarea.h-56', 'Frutado\nAcidez');
  await p.click('[data-avanzadas] summary'); await p.check('[data-editor-consentimiento] input[type=checkbox]');
  const modelo = await p.inputValue('[data-texto-consentimiento]');
  afirmar(/\[institución o grupo\]/.test(modelo), 'el texto modelo trae los datos a completar entre corchetes');
  await p.click('button:has-text("Generar vista previa")');
  afirmar(/Completá los datos entre corchetes/.test(await p.textContent('[data-resumen-armado]')), 'no deja seguir con corchetes sin completar');
  const texto = modelo.replace('[institución o grupo]', 'el Laboratorio de Sensorial del INTA').replace('[producto]', 'vino tinto')
    .replace('[investigación / docencia / control de calidad]', 'investigación').replace('[nombre], [email o teléfono]', 'Ana Pérez, ana@inta.test');
  await p.fill('[data-texto-consentimiento]', texto); await p.fill('[data-alergenos]', 'Contiene sulfitos.');
  afirmar(/con consentimiento/.test(await p.textContent('[data-avanzadas] summary')), 'el resumen de opciones avanzadas lo muestra');
  await p.screenshot({ path: 'consentimiento_editor.png', fullPage: true });
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];

  // panelista V1: lee, rechaza, vuelve a leer y acepta
  const q = await ctx.newPage(); await q.setViewportSize({ width: 400, height: 900 }); q.on('pageerror', e => err.push('V1: ' + e.message));
  await q.goto('http://app/index.html?e=' + eid); await q.click('button:text-is("V1")'); await q.waitForSelector('[data-consentimiento]');
  afirmar((await q.textContent('[data-aviso-alergenos]')).includes('Contiene sulfitos'), 'el panelista ve el aviso de alérgenos');
  afirmar((await q.textContent('[data-texto-consentimiento-panelista]')).includes('Laboratorio de Sensorial del INTA'), 've el texto del organizador');
  afirmar(await q.isDisabled('[data-aceptar-consentimiento]'), 'no puede aceptar sin tildar la casilla');
  await q.screenshot({ path: 'consentimiento_panelista.png', fullPage: true });
  await q.click('[data-rechazar-consentimiento]'); await q.waitForSelector('[data-consentimiento-rechazado]');
  afirmar(await q.locator('text=Comenzar →').count() === 0, 'si no acepta, no llega a las sesiones');
  await q.click('text=Volver a leer'); await q.check('[data-acepto-casilla]'); await q.click('[data-aceptar-consentimiento]');
  await q.waitForSelector('text=Comenzar →'); afirmar(true, 'al aceptar pasa a sus sesiones');
  await q.waitForTimeout(800);   // que termine de guardar (la base de prueba tarda como la red)
  await q.reload(); await q.click('button:text-is("V1")').catch(() => {}); await q.waitForTimeout(600);
  afirmar(await q.locator('[data-consentimiento]').count() === 0, 'no lo vuelve a pedir en el mismo dispositivo');

  // V1 en otro dispositivo: ya quedó registrado; V2: se lo pide
  const ctx2 = await nuevoCtx(); const o = await ctx2.newPage(); o.on('pageerror', e => err.push('otro: ' + e.message));
  await o.goto('http://app/index.html#admin'); await o.evaluate(st => localStorage.setItem('__falso', st), await p.evaluate(() => localStorage.getItem('__falso')));
  await o.goto('http://app/index.html?e=' + eid); await o.reload(); await o.click('button:text-is("V1")'); await o.waitForTimeout(800);
  afirmar(await o.locator('[data-consentimiento]').count() === 0, 'V1 en otro dispositivo no lo tiene que aceptar de nuevo');
  await o.goto('http://app/index.html?e=' + eid); await o.reload(); await o.click('button:text-is("V2")'); await o.waitForSelector('[data-consentimiento]');
  afirmar(true, 'a V2 sí se lo pide');

  // registro en el estudio
  await p.reload(); await p.waitForSelector('[data-registro-consentimientos]');
  afirmar(/1 persona aceptó/.test(await p.textContent('[data-registro-consentimientos]')), 'Progreso muestra cuántos aceptaron');
  afirmar(await p.locator('[data-panelista="V1"] [data-consintio]').count() === 1 && await p.locator('[data-panelista="V2"] [data-consintio]').count() === 0, 'la tarjeta de V1 tiene la marca y la de V2 no');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-csv-consentimientos]')]);
  const csv = require('fs').readFileSync(await dl.path(), 'utf8');
  afirmar(/V1;.*;\d{4}-\d\d-\d\dT.*;si/.test(csv), 'el CSV tiene a V1 con fecha y el texto vigente');
  await p.screenshot({ path: 'consentimiento_registro.png', fullPage: true });

  // el organizador cambia el texto: hay que aceptarlo de nuevo
  await p.evaluate(eid => { const st = JSON.parse(localStorage.getItem('__falso')); st.docs[`estudios/${eid}`].consentimiento.texto += '\nDuración: 20 minutos.'; localStorage.setItem('__falso', JSON.stringify(st)); }, eid);
  await q.evaluate(st => localStorage.setItem('__falso', st), await p.evaluate(() => localStorage.getItem('__falso')));
  await q.goto('http://app/index.html?e=' + eid); await q.reload(); await q.click('button:text-is("V1")').catch(() => {}); await q.waitForSelector('[data-consentimiento]');
  afirmar((await q.textContent('[data-texto-consentimiento-panelista]')).includes('20 minutos'), 'si cambia el texto, lo pide de nuevo con el texto nuevo');
  await p.reload(); await p.waitForSelector('[data-registro-consentimientos]');
  afirmar(/versión anterior/.test(await p.textContent('[data-registro-consentimientos]')), 'el registro avisa que alguien aceptó una versión anterior');

  // cuestionario (formulario) con consentimiento
  await p.goto('http://app/index.html#admin'); await p.reload(); await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="formulario"]');
  await p.fill('[aria-label="Título del cuestionario"]', 'Encuesta con consentimiento');
  await p.locator('[data-editor-pregunta="0"] [aria-label="Pregunta"]').fill('¿Te gustó?');
  await p.locator('[data-editor-pregunta="0"] [aria-label="Opción 1"]').fill('Sí');
  await p.check('[data-editor-consentimiento] input[type=checkbox]');
  afirmar((await p.inputValue('[data-texto-consentimiento]')).includes('Laboratorio de Sensorial del INTA'), 'el próximo estudio arranca con el último texto usado');
  await p.click('[data-guardar-formulario]'); await p.waitForSelector('[data-respuestas-formulario]');
  const fid = (await p.evaluate(() => location.hash)).split('/')[2];
  const r = await ctx.newPage(); r.on('pageerror', e => err.push('R: ' + e.message));
  await r.goto('http://app/index.html?e=' + fid); await r.waitForSelector('[data-consentimiento]');
  await r.check('[data-acepto-casilla]'); await r.click('[data-aceptar-consentimiento]'); await r.waitForSelector('[data-formulario]');
  await r.check('label:has-text("Sí") input'); await r.click('text=Enviar'); await r.waitForSelector('[data-formulario-enviado]');
  await p.reload(); await p.waitForSelector('[data-registro-consentimientos]');
  afirmar(/1 persona aceptó/.test(await p.textContent('[data-registro-consentimientos]')), 'en el cuestionario también queda el registro');
  const rid = await p.evaluate(fid => { const st = JSON.parse(localStorage.getItem('__falso'));
    const prog = Object.keys(st.docs).filter(k => k.startsWith(`estudios/${fid}/progreso/`)).map(k => k.split('/').pop());
    const resp = Object.values(Object.fromEntries(Object.entries(st.docs).filter(([k]) => k.startsWith(`estudios/${fid}/respuestas/`)))).map(x => x.Valuador);
    return { prog, resp }; }, fid);
  afirmar(rid.prog.length === 1 && rid.resp.includes(rid.prog[0]), 'el consentimiento y la respuesta del cuestionario tienen el mismo número');

  console.log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
