const { chromium } = require('playwright');
const { afirmar } = require('./comun');
const { RAIZ } = require('./comun');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1280, height: 900 }, acceptDownloads: true }); ctx.setDefaultTimeout(20000);
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== 'site') return r.abort();
    let f = u.pathname.replace(/^\/libresense\//, ''); if (f.endsWith('/') || !f) f += 'index.html';
    const ext = f.split('.').pop(); return r.fulfill({ path: RAIZ + '/' + f, contentType: { js: 'text/javascript', woff2: 'font/woff2', html: 'text/html', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml' }[ext] || 'text/plain' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  const t0 = Date.now();
  await p.goto('http://site/libresense/demo/'); await p.waitForSelector('[data-estudio]', { timeout: 60000 });
  console.log('• carga y siembra:', ((Date.now() - t0) / 1000).toFixed(1), 's · hash', await p.evaluate(() => location.hash));
  console.log('• aviso:', (await p.textContent('[data-aviso-demo]')).replace(/\s+/g, ' ').slice(0, 120));
  console.log('• estudios:', (await p.locator('[data-estudio]').evaluateAll(es => es.map(e => e.getAttribute('data-estudio')))).join(' | '));
  await p.screenshot({ path: 'demo_lista.png' });
  for (const nom of ['Yogures bebibles de frutilla (ejemplo)', 'Corcho natural vs. tapón sintético (ejemplo)', 'Consumidores: jugos de naranja (ejemplo)', 'Mermeladas: ¿justo como me gusta? (ejemplo)', 'Chocolates: la sensación dominante (ejemplo)']) {
    await p.goto('http://site/libresense/demo/#admin'); await p.waitForSelector('[data-estudio]');
    await p.click(`[data-estudio="${nom}"] h3, [data-estudio="${nom}"]`, { position: { x: 30, y: 20 } }).catch(() => p.click(`[data-estudio="${nom}"]`));
    await p.waitForSelector('text=sesiones completadas').catch(() => {});
    await p.click('button:text-is("Análisis en vivo")'); await p.waitForTimeout(1200);
    const txt = (await p.textContent('main, #root')).replace(/\s+/g, ' ');
    const i = txt.indexOf('Análisis en vivo');
    console.log(`== ${nom}:`, txt.slice(i + 40, i + 260));
    await p.screenshot({ path: `demo_${nom.split(' ')[0].replace(/[^A-Za-z0-9]/g, '')}.png`, fullPage: false });
  }
  // desempeño QDA con nombres del fichero
  await p.goto('http://site/libresense/demo/#admin'); await p.click('[data-estudio="Yogures bebibles de frutilla (ejemplo)"]', { position: { x: 30, y: 20 } });
  await p.click('button:text-is("Análisis en vivo")'); await p.click('[data-ver="desempeno"]'); await p.waitForSelector('[data-tabla-desempeno]');
  console.log('• desempeño:', (await p.textContent('[data-tabla-desempeno] tbody')).replace(/\s+/g, ' ').slice(0, 300));
  // informe
  await p.click('[data-abrir-informe]'); await p.waitForSelector('[data-informe] article h2');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-informe-word]')]); console.log('• informe Word:', dl.suggestedFilename());
  // panelista en otra pestaña
  const eid = await p.evaluate(() => Object.entries(window.__falso.docs).find(([k, v]) => k.startsWith('estudios/') && k.split('/').length === 2 && v.nombre.startsWith('Mermeladas'))[0].split('/')[1]);
  const q = await ctx.newPage(); q.on('pageerror', e => err.push('P: ' + e.message)); await q.goto('http://site/libresense/demo/?e=' + eid); await q.waitForTimeout(1500);
  console.log('• panelista:', (await q.textContent('body')).replace(/\s+/g, ' ').slice(220, 420)); await q.screenshot({path:'demo_panelista.png'});
  // reiniciar
  await p.goto('http://site/libresense/demo/#admin'); await p.waitForSelector('[data-estudio]');
  await p.evaluate(() => localStorage.setItem('pf_prueba_real', 'x'));
  await p.click('text=Volver a empezar'); await Promise.all([p.waitForEvent('load'), p.click('[data-reiniciar-demo]')]); await p.waitForSelector('[data-estudio]', { timeout: 60000 }); await p.waitForTimeout(1500);
  afirmar(await p.locator('[data-estudio]').count() === 8, 'la demo se reinicia con sus 8 estudios de ejemplo');
  console.log('• tras reiniciar:', await p.locator('[data-estudio]').count(), 'estudios · otras claves intactas:', await p.evaluate(() => localStorage.getItem('pf_prueba_real')));
  console.log('• links pie:', await p.$$eval('footer a', as => as.map(a => a.getAttribute('href')).join(' ')));
  console.log('• errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
