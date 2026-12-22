const { chromium } = require('playwright');
const { RAIZ } = require('./comun');
const ruta = ctx => ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== 'site') return r.abort();
  let f = u.pathname.replace(/^\/libresense\//, ''); if (f.endsWith('/') || !f) f += 'index.html';
  return r.fulfill({ path: RAIZ + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
const ES = /\b(de|la|las|los|que|con|una|muestras?|sesi[oó]n|tocá|elegí|probá|marcá|enviar|siguiente|volver|panelista|cuánto|gusta|falta|términos|descriptores)\b/i;
(async () => {
  const b = await chromium.launch(); const err = [];
  const ctx = await b.newContext({ locale: 'en-US', viewport: { width: 420, height: 900 } }); await ruta(ctx);
  const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto('http://site/libresense/demo/'); await p.waitForSelector('[data-estudio]');
  const ids = await p.evaluate(() => Object.fromEntries(Object.entries(window.__falso.docs).filter(([k]) => /^estudios\/[^/]+$/.test(k)).map(([k, v]) => [v.nombre.split(' ')[0].replace(':', ''), [k.split('/')[1], v.panelistas.length]])));
  // borra lo del último panelista de cada estudio para poder evaluar
  const st = await p.evaluate(ids => { const st = JSON.parse(JSON.stringify(window.__falso));
    for (const [eid, n] of Object.values(ids)) for (const k of Object.keys(st.docs)) if (k.startsWith(`estudios/${eid}/`) && new RegExp(`V${n}(\\b|_)`).test(k)) delete st.docs[k];
    return JSON.stringify(st); }, ids);
  const q = await ctx.newPage(); q.on('pageerror', e => err.push('P ' + e.message));
  await q.goto('http://site/libresense/demo/?x'); await q.evaluate(s => localStorage.setItem('__falso', s), st);
  for (const [nom, [eid, n]] of Object.entries(ids)) {
    await q.goto('http://site/libresense/demo/?e=' + eid); await q.waitForTimeout(700);
    const t0 = (await q.textContent('body')).replace(/\s+/g, ' ');
    await q.click(`button:text-is("V${n}")`); await q.waitForTimeout(400);
    const t1 = (await q.textContent('body')).replace(/\s+/g, ' ');
    const s = await q.$('[data-sesion]'); if (s) await s.click(); await q.waitForTimeout(600);
    const t2 = (await q.textContent('body')).replace(/\s+/g, ' ');
    await q.screenshot({ path: `en_${nom}.png`, fullPage: true });
    // enviar vacío para ver el aviso de faltantes
    const env = await q.$('button:has-text("Send and continue"), button:has-text("Finish session")'); if (env) { await env.click(); await q.waitForTimeout(300); }
    const t3 = (await q.textContent('body')).replace(/\s+/g, ' ');
    console.log(`\n== ${nom}\n[elegir] ${t0.slice(0, 250)}\n[sesiones] ${t1.slice(0, 300)}\n[evaluación] ${t2.slice(0, 700)}\n[aviso] ${t3.match(/(Please|Still|Choose|First|You did)[^.]*\.?/g)}`);
  }
  console.log('\nerrores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
