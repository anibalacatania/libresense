// recorre la demo en inglés: todas las pestañas de cada estudio y el informe; lista texto que parece español
const { chromium } = require('playwright'); let b;
const { RAIZ } = require('./comun');
const ES = /[áéíóúñ¿¡]|\b(de|del|la|las|los|el|que|con|por|para|una|uno|sin|muestras?|panelistas?|sesi[oó]n|productos?|evaluaciones|respuestas?|todav[ií]a|descargar|tocá|elegí|grupos?|atributos?|consumidores|aceptabilidad|también|está|están|más|menos|entre|cada|según|hay|sus?|se|y|o|en|es|al)\b/i;
(async () => {
  b = await chromium.launch(); const ctx = await b.newContext({ locale: 'en-US', viewport: { width: 1300, height: 950 } });
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== 'site') return r.abort();
    let f = u.pathname.replace(/^\/libresense\//, ''); if (f.endsWith('/') || !f) f += 'index.html';
    return r.fulfill({ path: RAIZ + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const p = await ctx.newPage(); const err = []; p.on('console', m => { if (m.type() === 'error') err.push(m.text()); }); p.on('pageerror', e => err.push(e.message));
  await p.goto('http://site/libresense/demo/'); await p.waitForSelector('[data-estudio]', { timeout: 60000 });
  const nombres = await p.locator('[data-estudio]').evaluateAll(es => es.map(e => e.getAttribute('data-estudio')));
  console.log('ESTUDIOS:', nombres.join(' | '));
  const vistos = new Map();
  const juntar = async (donde) => {
    const t = await p.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const out = []; let n;
      while ((n = w.nextNode())) { const s = n.nodeValue.replace(/\s+/g, ' ').trim(); if (s && !n.parentElement.closest('script,style,code,pre,[data-aviso-demo]')) out.push(s); }
      document.querySelectorAll('[title],[placeholder],option,[aria-label]').forEach(e => { ['title', 'placeholder', 'aria-label'].forEach(a => e.getAttribute(a) && out.push(e.getAttribute(a))); });
      return out; });
    t.forEach(s => { if (ES.test(s) && !vistos.has(s)) vistos.set(s, donde); });
  };
  for (const nom of nombres) {
    await p.goto('http://site/libresense/demo/#admin'); await p.waitForSelector('[data-estudio]');
    await p.click(`[data-estudio="${nom}"] p.font-bold`).catch(() => p.click(`[data-estudio="${nom}"]`)); await p.waitForTimeout(700);
    for (const tab of ['Progress', 'Serving sheet', 'Live analysis', 'Results', 'Settings']) {
      const bt = p.locator(`button:text-is("${tab}")`); if (!(await bt.count())) continue;
      await bt.first().click(); await p.waitForTimeout(1100);
      // abrir vistas internas (botones de vista)
      await juntar(`${nom} › ${tab}`);
      for (const sel of ['[data-vista-ti="parametros"]', '[data-vista-ti="panelistas"]', 'button:text-is("Compare two products")', 'button:text-is("Table")', 'details summary']) {
        const l = p.locator(sel); const n = await l.count(); for (let i = 0; i < Math.min(n, 4); i++) { await l.nth(i).click().catch(() => {}); await p.waitForTimeout(250); }
        if (n) await juntar(`${nom} › ${tab} › ${sel}`);
      }
    }
    const eid = await p.evaluate(n => { const e = Object.entries(window.__falso.docs).find(([k, v]) => /^estudios\/[^/]+$/.test(k) && v.nombre === n); return e && e[0].split('/')[1]; }, nom);
    await p.goto('http://site/libresense/demo/#admin/informe/' + eid); await p.waitForTimeout(1500); await juntar(`${nom} › Report`);
  }
  for (const [s, d] of vistos) console.log(`[${d}] ${s.slice(0, 160)}`);
  console.log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(async e => { console.error('FALLÓ', e.message); try { await (await b.contexts()[0].pages()[0]).screenshot({ path: 'en_fallo.png' }); } catch {} process.exit(1); });
