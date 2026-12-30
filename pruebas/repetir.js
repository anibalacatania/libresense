const { chromium } = require('playwright');
const { DIR } = require('./comun');
const log = (...a) => console.log('•', ...a);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1300, height: 950 } }); ctx.setDefaultTimeout(8000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
  const vinos = Array.from({ length: 14 }, (_, i) => 'Vino ' + String.fromCharCode(65 + i)).join('\n');
  // QDA: no debe ofrecer la opción
  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="descriptiva"]');
  await p.fill('textarea.h-40', vinos); await p.locator('input[type=number]').nth(1).fill('7');
  await p.evaluate(() => document.querySelectorAll('[data-avanzadas]').forEach(d => { d.open = true; })); log('QDA ofrece la opción:', await p.isVisible('[data-repetir-codigos]'));
  await p.click('[data-tecnica-elegida] button:text-is("Cambiar")'); await p.click('[data-tecnica="rata"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'RATA 14 vinos');
  await p.fill('textarea.h-40', vinos);
  const n = p.locator('input[type=number]'); await n.nth(0).fill('1'); await n.nth(1).fill('7'); await n.nth(2).fill('6');
  await p.fill('textarea.h-56', 'Frutado\nMadera\nAcidez');
  await p.evaluate(() => document.querySelectorAll('[data-avanzadas]').forEach(d => { d.open = true; })); log('RATA con 2 sesiones ofrece la opción:', await p.isVisible('[data-repetir-codigos]'));
  await p.check('[data-repetir-codigos] input'); await p.screenshot({ path: 'rep_form.png', fullPage: true });
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const info = await p.evaluate(() => { const st = JSON.parse(localStorage.getItem('__falso'));
    const k = Object.keys(st.docs).find(k => /^estudios\/[^/]+$/.test(k) && st.docs[k].nombre === 'RATA 14 vinos');
    const pr = st.docs[k + '/privado/diseno']; const filas = pr.filas.map(t => t.split('|'));
    const cod = s => [...new Set(filas.filter(f => f[0] === s).map(f => f[3]))].sort();
    const vinosDe = s => [...new Set(filas.filter(f => f[0] === s).map(f => f[4]))];
    const map = s => Object.fromEntries(filas.filter(f => f[0] === s).map(f => [f[3], f[4]]));
    const unico = s => { const m = {}; filas.filter(f => f[0] === s).forEach(f => { (m[f[3]] = m[f[3]] || new Set()).add(f[4]); }); return Object.values(m).every(x => x.size === 1); };
    return { k, c1: cod('S1'), c2: cod('S2'), v1: vinosDe('S1').length, v2: vinosDe('S2').length, m1: map('S1'), m2: map('S2'), unico1: unico('S1'), unico2: unico('S2'), param: pr.parametros.repetirCodigos }; });
  log('códigos S1:', info.c1.join(' '), '| S2:', info.c2.join(' '), '| iguales:', JSON.stringify(info.c1) === JSON.stringify(info.c2), '| parámetro guardado:', info.param);
  log('vinos por sesión:', info.v1, info.v2, '| cada código = un solo vino dentro de la sesión:', info.unico1, info.unico2);
  log('ejemplo:', info.c1[0], '→ S1:', info.m1[info.c1[0]], '/ S2:', info.m2[info.c1[0]]);
  await p.click('button:text-is("Planilla de servicio")'); await p.waitForTimeout(300); await p.screenshot({ path: 'rep_servicio.png', fullPage: true });
  // panelista responde una muestra en cada sesión; los resultados deben identificar bien el vino
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  const q = await ctx.newPage(); await q.goto('http://app/index.html?e=' + eid); await q.click('button:text-is("V1")');
  for (const s of [0, 1]) { await q.locator('text=/Comenzar →|Continuar →/').nth(s === 0 ? 0 : 0).click(); await q.click('text=/Enviar y continuar/'); await q.waitForTimeout(150); await q.click('text=Salir de la sesión'); }
  await q.waitForTimeout(600); await q.close();
  await p.reload(); await p.click('button:text-is("Resultados")'); await p.waitForSelector('text=/respuestas de/');
  const filas = await p.$$eval('tbody tr', e => e.map(x => [...x.children].map(c => c.textContent)));
  log('resultados:', filas.map(f => `${f[1]} ${f[3]}º código ${f[6]} → ${f[4]}`).join(' ; '));
  const ok = filas.every(f => (f[1] === 'S1' ? info.m1 : info.m2)[f[6]] === f[4]);
  log('cada respuesta con el vino correcto de su sesión:', ok);
  // editar: la casilla viene tildada
  await p.goto('http://app/index.html#admin'); await p.waitForSelector('[data-estudio]');
  await p.click('[data-estudio="RATA 14 vinos"] [aria-label="Más opciones"]'); await p.click('[role=menu] >> text=Duplicar');
  await p.evaluate(() => document.querySelectorAll('[data-avanzadas]').forEach(d => { d.open = true; })); log('al duplicar viene tildada:', await p.isChecked('[data-repetir-codigos] input'));
  log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
