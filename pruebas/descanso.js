// Descanso obligatorio entre muestras: el organizador lo activa (5 s, y 8 s cada 2 muestras); el panelista ve la
// cuenta regresiva, no puede seguir antes de tiempo, la cuenta sobrevive a recargar y a salir de la sesión, no hay
// descanso después de la última muestra, y se puede sacar desde Configuración sin borrar respuestas.
const { chromium } = require('playwright');
const { DIR, afirmar } = require('./comun');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1250, height: 950 } }); ctx.setDefaultTimeout(10000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push('admin: ' + e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }

  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="rata"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'RATA con descanso'); await p.fill('textarea.h-40', 'Malbec\nCabernet\nSyrah\nBonarda');
  const n = p.locator('input[type=number]'); await n.nth(0).fill('1'); await n.nth(1).fill('4'); await n.nth(2).fill('4');
  await p.fill('textarea.h-56', 'Frutado');
  await p.click('[data-avanzadas] summary'); await p.check('[data-activar-descanso]');
  afirmar(await p.inputValue('[data-seg-descanso]') === '120', 'por defecto propone 2 minutos');
  await p.fill('[data-seg-descanso]', '2'); await p.click('button:has-text("Generar vista previa")');
  afirmar(/tiene que ser de 5 a 900 segundos/.test(await p.textContent('[data-resumen-armado]')), 'no acepta menos de 5 segundos');
  await p.fill('[data-seg-descanso]', '5'); await p.check('[data-activar-largo]'); await p.fill('[data-cada-descanso]', '2'); await p.fill('[data-largo-descanso]', '8');
  afirmar(/descanso de 5 s/.test(await p.textContent('[data-avanzadas] summary')), 'el resumen de opciones avanzadas lo muestra');
  await p.screenshot({ path: 'descanso_editor.png', fullPage: true });
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];

  const q = await ctx.newPage(); await q.setViewportSize({ width: 400, height: 850 }); q.on('pageerror', e => err.push('V1: ' + e.message));
  const entrar = async () => { await q.goto('http://app/index.html?e=' + eid); await q.reload(); await q.click('button:text-is("V1")').catch(() => {}); await q.click('[data-sesion="S1"]'); };
  const enviar = () => q.click('text=/Enviar y continuar|Finalizar sesión/');
  await entrar(); const cod1 = (await q.textContent('.text-4xl')).trim();
  await enviar(); await q.waitForSelector('[data-descanso]');
  afirmar(/^Descanso$/.test((await q.textContent('[data-descanso] h1')).trim()), 'tras la primera muestra: descanso común');
  afirmar(await q.isDisabled('[data-seguir-descanso]'), 'no puede seguir antes de tiempo');
  afirmar(/Próxima muestra:/.test(await q.textContent('[data-descanso]')), 'le muestra el código de la próxima muestra');
  await q.screenshot({ path: 'descanso_panelista.png' });
  await q.waitForSelector('[data-seguir-descanso]:not([disabled])', { timeout: 7000 });
  afirmar(/0:00/.test(await q.textContent('[data-cuenta-descanso]')), 'la cuenta llega a 0:00 y se habilita el botón');
  await q.click('[data-seguir-descanso]'); await q.waitForSelector('text=/Enviar y continuar/');
  afirmar((await q.textContent('.text-4xl')).trim() !== cod1, 'sigue con la segunda muestra');

  await enviar(); await q.waitForSelector('[data-descanso]');
  afirmar(/Descanso largo/.test(await q.textContent('[data-descanso] h1')), 'tras la segunda muestra (cada 2): descanso largo');
  afirmar(/0:0[78]/.test(await q.textContent('[data-cuenta-descanso]')), 'el largo dura 8 segundos');
  await q.waitForTimeout(800); await entrar(); await q.waitForSelector('[data-descanso]');
  afirmar(await q.isDisabled('[data-seguir-descanso]'), 'al recargar la página el descanso sigue');
  await q.click('[data-descanso] >> text=Salir de la sesión'); await q.click('[data-sesion="S1"]'); await q.waitForSelector('[data-descanso]');
  afirmar(true, 'salir de la sesión y volver a entrar no saltea el descanso');
  await q.waitForSelector('[data-seguir-descanso]:not([disabled])', { timeout: 10000 }); await q.click('[data-seguir-descanso]');

  await enviar(); await q.waitForSelector('[data-descanso]');
  await q.waitForSelector('[data-seguir-descanso]:not([disabled])', { timeout: 7000 }); await q.click('[data-seguir-descanso]');
  await q.waitForSelector('text=/Finalizar sesión/'); await enviar();
  await q.waitForSelector('text=/completada/'); afirmar(await q.locator('[data-descanso]').count() === 0, 'después de la última muestra no hay descanso');

  // se saca desde Configuración: V2 ya no tiene descanso
  await p.click('button:text-is("Configuración")'); await p.waitForSelector('[data-descanso-config]');
  await p.uncheck('[data-descanso-config] [data-activar-descanso]'); await p.click('[data-guardar-descanso]');
  await p.waitForSelector('text=/ya no hay descanso obligatorio/'); afirmar(true, 'se puede sacar en Configuración');
  const o = await ctx.newPage(); o.on('pageerror', e => err.push('V2: ' + e.message));
  await o.goto('http://app/index.html?e=' + eid); await o.reload(); await o.click('button:text-is("V2")'); await o.click('[data-sesion="S1"]');
  await o.click('text=/Enviar y continuar/'); await o.waitForTimeout(500);
  afirmar(await o.locator('[data-descanso]').count() === 0 && await o.locator('text=/Enviar y continuar/').count() === 1, 'sin descanso pasa directo a la muestra siguiente');

  console.log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
