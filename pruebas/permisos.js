// Permisos por administrador: el administrador total elige con qué técnicas crea estudios cada administrador
// "solo sus estudios" y si puede abrir el análisis en R (Shiny).
const { chromium } = require('playwright');
const { DIR, afirmar } = require('./comun');
const LIMITADO = 'limitado@prueba.test', TOTAL = 'admin@prueba.test';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 } }); ctx.setDefaultTimeout(10000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  await ctx.addInitScript(() => { window.__SHINY_RATA = 'https://ejemplo.shinyapps.io/libresense/?t=rata'; });   // como config.json → shinyRata
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  // cambia el usuario que entró (datos en memoria del navegador) y recarga en la ruta pedida
  const como = async (email, ruta) => {
    await p.evaluate(m => { const st = JSON.parse(localStorage.getItem('__falso')); st.usuario = st.proximoUsuario = { email: m }; localStorage.setItem('__falso', JSON.stringify(st)); }, email);
    await p.goto('http://app/index.html' + ruta); await p.reload(); await p.waitForTimeout(500);
  };
  const permisos = async (tecnicas, shiny) => {
    await como(TOTAL, '#admin/admins'); await p.click(`[data-permisos-de="${LIMITADO}"]`);
    await p.click(`[data-panel-permisos="${LIMITADO}"] button:text-is("Ninguna")`);
    for (const k of tecnicas) await p.check(`[data-permiso-tecnica="${k}"]`);
    await (shiny ? p.check('[data-permiso-shiny]') : p.uncheck('[data-permiso-shiny]'));
    await p.click(`[data-panel-permisos="${LIMITADO}"] button:text-is("Guardar")`); await p.waitForSelector('[data-panel-permisos]', { state: 'detached' });
  };

  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }

  // el administrador total agrega a otro y le deja solo RATA y CATA, sin análisis en R
  await p.goto('http://app/index.html#admin/admins'); await p.reload(); await p.waitForTimeout(400);
  await p.fill('input[placeholder="correo@gmail.com"]', LIMITADO); await p.click('button:has-text("Agregar")'); await p.waitForSelector(`[data-permisos-de="${LIMITADO}"]`);
  afirmar(/Todas las técnicas · con análisis en R/.test(await p.textContent('ul.divide-y')), 'un administrador nuevo tiene todo permitido');
  await permisos(['rata', 'cata'], false);
  const resumen = (await p.textContent('ul.divide-y')).replace(/\s+/g, ' ');
  afirmar(/Técnicas: RATA, CATA.*sin análisis en R|Técnicas: CATA, RATA.*sin análisis en R/.test(resumen), 'el resumen muestra las técnicas y "sin análisis en R"');
  await p.screenshot({ path: 'permisos_admins.png', fullPage: true });

  // el administrador limitado solo ve esas técnicas al crear
  await como(LIMITADO, '#admin/nuevo');
  const tecs = await p.locator('[data-tecnica]').evaluateAll(xs => xs.map(x => x.dataset.tecnica));
  afirmar(tecs.length === 2 && tecs.includes('rata') && tecs.includes('cata'), `al crear solo aparecen RATA y CATA (${tecs.join(', ')})`);
  await p.goto('http://app/index.html#admin/nuevo/triangular'); await p.reload(); await p.waitForTimeout(400);
  afirmar(await p.locator('[data-elegir-tecnica]').count() === 1, 'la dirección directa a una técnica no permitida vuelve a elegir técnica');

  // crea un RATA: sin permiso de R, no aparece el botón del análisis en R
  await p.goto('http://app/index.html#admin'); await p.reload(); await p.waitForTimeout(300);
  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="rata"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'RATA del limitado'); await p.fill('textarea.h-40', 'Malbec\nCabernet\nSyrah');
  const nums = p.locator('input[type=number]'); await nums.nth(0).fill('1'); await nums.nth(1).fill('3'); await nums.nth(2).fill('3');
  await p.fill('textarea.h-56', 'Frutado\nAcidez');
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  const botonR = async () => { await p.click('button:text-is("Análisis en vivo")'); await p.waitForTimeout(800); return p.locator('button:has-text("Análisis completo en R")').count(); };
  afirmar(await botonR() === 0, 'sin permiso de análisis en R no está el botón');

  // con permiso de R, el botón aparece
  await permisos(['rata', 'cata'], true);
  await como(LIMITADO, `#admin/e/${eid}`);
  afirmar(await botonR() === 1, 'con permiso de análisis en R aparece el botón');

  // se le quita RATA: su estudio sigue (lo ve y lo edita), pero no lo puede duplicar
  await permisos(['cata'], true);
  await como(LIMITADO, '#admin');
  afirmar(await p.locator('text=RATA del limitado').count() > 0, 'sus estudios ya creados siguen en la lista');
  await como(LIMITADO, `#admin/editar/${eid}`);
  afirmar(await p.locator('text=No se encontró').count() === 0 && await p.locator('input[placeholder="Ej: Yogures bebibles 2026"]').count() === 1, 'puede editar su estudio de una técnica que ya no tiene');
  await como(LIMITADO, `#admin/duplicar/${eid}`);
  afirmar(await p.locator('[data-sin-permiso-tecnica]').count() === 1, 'duplicar un estudio de una técnica no permitida muestra el aviso');
  await p.screenshot({ path: 'permisos_duplicar.png', fullPage: true });

  // el administrador total no tiene límites
  await como(TOTAL, '#admin/nuevo');
  afirmar(await p.locator('[data-tecnica]').count() > 10, 'el administrador total ve todas las técnicas');

  console.log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
