const { chromium } = require('playwright');
const { RAIZ } = require('./comun');
const log = (...a) => console.log('•', ...a);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1300, height: 950 } });
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== 'site') return r.abort();
    let f = u.pathname.replace(/^\/libresense\//, ''); if (f.endsWith('/') || !f) f += 'index.html';
    return r.fulfill({ path: RAIZ + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const p = await ctx.newPage(); const err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (m.type() === 'error') err.push(m.text()); });
  await p.goto('http://site/libresense/demo/'); await p.waitForSelector('[data-estudio]');
  const nom = 'Cafés: amargor y acidez en el tiempo (ejemplo)';
  log('tarjeta:', (await p.textContent(`[data-estudio="${nom}"]`)).replace(/\s+/g, ' ').slice(0, 120));
  await p.click(`[data-estudio="${nom}"] p.font-bold`); await p.click('button:text-is("Análisis en vivo")'); await p.waitForSelector('[data-curvas-ti]');
  await p.screenshot({ path: 'ti_curvas.png', fullPage: true }); await p.locator('[data-curvas-ti]').screenshot({ path: 'ti_curvas_card.png' });
  await p.click('[data-vista-ti="parametros"]'); await p.waitForSelector('[data-parametros-ti]');
  log('parámetros amargor:', (await p.textContent('[data-parametros-ti] tbody')).replace(/\s+/g, ' ').slice(0, 400));
  await p.screenshot({ path: 'ti_param.png', fullPage: true });
  await p.selectOption('[data-atributo-ti]', 'Acidez'); await p.waitForTimeout(200);
  log('parámetros acidez:', (await p.textContent('[data-parametros-ti] tbody tr')).replace(/\s+/g, ' '));
  await p.click('[data-vista-ti="panelistas"]'); await p.waitForSelector('[data-individuales-ti]'); await p.screenshot({ path: 'ti_indiv.png', fullPage: true });
  await p.click('button:text-is("Resultados")'); await p.waitForTimeout(800);
  log('resultados:', (await p.textContent('body')).match(/\d+ filas/g));
  // informe
  const eid = await p.evaluate(n => Object.entries(window.__falso.docs).find(([k, v]) => /^estudios\/[^/]+$/.test(k) && v.nombre === n)[0].split('/')[1], nom);
  await p.goto('http://site/libresense/demo/#admin/informe/' + eid); await p.waitForTimeout(1500);
  await p.screenshot({ path: 'ti_informe.png', fullPage: true });
  log('informe tiene curva y tabla:', await p.evaluate(() => [...document.querySelectorAll('svg')].length), (await p.textContent('body')).includes('Intensidad máxima'));
  // panelista libre V11
  const q = await ctx.newPage(); q.on('pageerror', e => err.push(e.message));
  await q.setViewportSize({ width: 390, height: 844 });
  await q.goto('http://site/libresense/demo/?e=' + eid); await q.waitForTimeout(800);
  await q.click('button:text-is("V11")'); await q.waitForTimeout(300); await q.click('[data-sesion]'); await q.waitForTimeout(500);
  await q.screenshot({ path: 'ti_pan0.png' });
  // enviar sin nada
  await q.click('button:has-text("Enviar y continuar")'); log('falta:', await q.textContent('p.bg-red-500\\/90'));
  for (const a of ['Amargor', 'Acidez']) {
    log('atributo en pantalla:', await q.textContent('[data-ti-atributo]'));
    await q.click('[data-empezar]'); await q.locator('[data-barra-ti]').scrollIntoViewIfNeeded(); await q.waitForTimeout(150);
    const bx = await q.locator('[data-barra-ti]').boundingBox();
    const yA = v => bx.y + bx.height * (1 - v / 10);
    await q.mouse.move(bx.x + bx.width / 2, yA(0.5)); await q.mouse.down();
    for (const [i, v] of [2, 4, 6, 7.5, 7.5, 6, 4, 2, 1, 0].entries()) { await q.mouse.move(bx.x + bx.width / 2, yA(v), { steps: 3 }); await q.waitForTimeout(250);
      if (a === 'Amargor' && i === 4) { await q.screenshot({ path: 'ti_pan1.png' }); } }
    await q.mouse.up(); await q.click('[data-terminar]'); await q.waitForTimeout(200);
  }
  log('registrados:', (await q.textContent('[data-ti]')).replace(/\s+/g, ' ').slice(0, 220));
  await q.screenshot({ path: 'ti_pan2.png' });
  await q.click('button:has-text("Enviar y continuar")'); await q.waitForTimeout(600);
  const guardada = await q.evaluate(id => Object.entries(window.__falso.docs).filter(([k, v]) => k.startsWith('estudios/' + id + '/respuestas/') && v.Valuador === 'V11').map(([k, v]) => v.valores), eid);
  const g = guardada[0] && guardada[0].ti;
  log('guardada V11:', guardada.length, g && Object.entries(g).map(([a, r]) => `${a}: ${r.t.length} puntos, máx ${Math.max(...r.y)}, dur ${r.dur}`).join(' | '));
  log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
