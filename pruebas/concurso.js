const { chromium } = require('playwright');
const { DIR } = require('./comun');
const log = (...a) => console.log('•', ...a);
const ruta = ctx => ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
  return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1300, height: 1000 } }); await ruta(ctx);
  ctx.setDefaultTimeout(8000); const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push('admin: ' + e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="concurso"]'); await p.waitForSelector('[data-fichas]');
  await p.screenshot({ path: 'c_form.png', fullPage: true });
  await p.click('[data-ficha="espumosos"]');
  await p.fill('input[placeholder^="Ej: Concurso"]', 'Concurso Espumosos 2026');
  await p.fill('textarea.h-48', 'Bodega A – Extra Brut NV ; I-C-7\nBodega B – Brut Nature 2021 ; I-C-7\nBodega C – Brut Rosé ; II-C-17\nBodega D – Demi-Sec ; I-C-9');
  const n = p.locator('input[type=number]'); await n.nth(0).fill('5'); await n.nth(1).fill('2');
  await p.click('button:has-text("Generar vista previa")'); await p.waitForSelector('[data-vista-previa]');
  log('vista previa:', (await p.textContent('[data-vista-previa]')).replace(/\s+/g, ' ').slice(0, 220));
  await p.screenshot({ path: 'c_preview.png' });
  await p.click('text=Crear y publicar el concurso'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  log('insignia:', await p.textContent('span.rounded-full >> nth=0'));
  await p.click('button:text-is("Planilla de servicio")'); await p.waitForTimeout(300);
  log('planilla:', (await p.textContent('h3 >> nth=0')), '|', (await p.$$eval('tbody tr', e => e.slice(0, 2).map(x => x.textContent.replace(/\s+/g, ' ')))).join(' ; '));
  // niveles que marca cada jurado en cada muestra (índice de columna 0 = Excelente … 4 = Insuficiente), por orden de servicio
  // V1..V5; la muestra 3 la elimina el jurado 4; el jurado 5 puntúa todo bajo (se aparta)
  const plan = { 1: [0, 0, 1, 0, 3], 2: [1, 1, 1, 2, 4], 3: [2, 2, 2, 'E', 4], 4: [3, 3, 3, 3, 4] };
  for (let j = 1; j <= 5; j++) {
    const q = await ctx.newPage(); q.on('pageerror', e => err.push(`jurado ${j}: ` + e.message));
    if (j === 1) await q.setViewportSize({ width: 390, height: 844 });
    await q.goto('http://app/index.html?e=' + eid);
    if (await q.isVisible('[data-seguir]').catch(() => false)) await q.click('text=/^No soy/');
    await q.waitForTimeout(800); await q.screenshot({ path: 'c_dbg.png' });
    if (await q.isVisible('[data-seguir]').catch(() => false)) await q.click('text=/^No soy/');
    await q.waitForSelector('#nombre-panelista');
    await q.fill('#nombre-panelista', ['Ana López', 'Bruno Díaz', 'Carla Pérez', 'Diego Ruiz', 'Elena Sosa'][j - 1]); await q.click('button:text-is("Empezar")');
    await q.waitForSelector('text=/elegí la sesión/');
    let muestra = 0;
    for (let ser = 0; ser < 2; ser++) {
      console.log('  jurado', j, 'serie', ser + 1); await q.screenshot({ path: `c_j${j}_s${ser}.png` }); await q.locator('text=Comenzar →').first().click(); await q.waitForSelector('[data-ficha-concurso]');
      for (let k = 0; k < 2; k++) {
        muestra++;
        const nivel = plan[muestra][j - 1];
        if (j === 1 && muestra === 1) { await q.click('text=/Enviar y continuar/'); log('jurado 1 envía vacío →', await q.textContent('p.bg-red-500\\/90').catch(() => '?')); }
        if (nivel === 'E') { await q.check('[data-eliminado]'); await q.fill('textarea[placeholder^="Observaciones"]', 'TCA (corcho) evidente'); }
        else { const filas = await q.$$('[data-ficha-concurso] [id^="attr-"]'); for (const f of filas) await (await f.$$('button'))[nivel].click(); }
        if (j === 1 && muestra === 1) { log('jurado 1 total en pantalla:', await q.textContent('[data-total]')); await q.screenshot({ path: 'c_ficha_movil.png', fullPage: true }); }
        if (j === 5 && muestra === 2) await q.fill('textarea[placeholder^="Observaciones"]', 'Burbuja gruesa, poco persistente');
        await q.click('text=/Enviar y continuar|Finalizar sesión/'); await q.waitForTimeout(150);
      }
      await q.click('text=/Volver a mis sesiones|Mis sesiones|Volver/').catch(() => {}); await q.waitForTimeout(150);
      if (!(await q.isVisible('text=/elegí la sesión/'))) { await q.goto('http://app/index.html?e=' + eid); await q.click('[data-seguir]'); }
    }
    await q.close();
  }
  await p.click('button:text-is("Progreso")'); await p.waitForTimeout(400);
  log('progreso:', (await p.$$eval('[data-panelista]', e => e.map(x => x.textContent.replace(/\s+/g, ' ')))).join(' | '));
  await p.click('button:text-is("Análisis en vivo")'); await p.waitForSelector('[data-ranking]');
  log('resumen:', (await p.textContent('[data-analisis-concurso] p')).replace(/\s+/g, ' '));
  log('ranking:\n   ' + (await p.$$eval('[data-ranking] tbody tr', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim()))).join('\n   '));
  log('jurados:\n   ' + (await p.$$eval('[data-jurados] tbody tr', e => e.map(x => [...x.children].map(c => c.textContent).join(' | ')))).join('\n   '));
  await p.click('[data-ranking] tbody tr >> nth=0'); await p.waitForTimeout(100);
  await p.screenshot({ path: 'c_analisis.png', fullPage: true });
  await p.click('button:text-is("Resultados")'); await p.waitForSelector('text=/respuestas de/');
  log('resultados:', await p.textContent('text=/respuestas de/'), '| columnas:', (await p.$$eval('thead th', e => e.map(x => x.textContent))).filter(x => /Total|Eliminado|Observ|Categoria|Nombre/.test(x)).join(','));
  log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
