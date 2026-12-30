const { chromium } = require('playwright');
const { DIR } = require('./comun');
const log = (...a) => console.log('•', ...a);
// GitHub simulado: un repositorio privado, inicialmente vacío
const G = { user: 'anibalacatania', repo: 'libresense-respaldos', priv: true, token: 'github_pat_PRUEBA', blobs: {}, trees: {}, commits: {}, head: null, n: 0, llamadas: [] };
const id = p => p + (++G.n).toString(16).padStart(8, '0');
const archivosDe = sha => (sha ? G.trees[G.commits[sha].tree] : {});
async function api(route) {
  const req = route.request(), url = new URL(req.url()), path = url.pathname, m = req.method();
  G.llamadas.push(m + ' ' + path);
  const json = (st, o) => route.fulfill({ status: st, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
  if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  if ((req.headers()['authorization'] || '') !== 'Bearer ' + G.token) return json(401, { message: 'Bad credentials' });
  const body = req.postData() ? JSON.parse(req.postData()) : null;
  const base = `/repos/${G.user}/${G.repo}`;
  if (path === '/user') return json(200, { login: G.user });
  if (path === base) return json(200, { name: G.repo, private: G.priv, html_url: `https://github.com/${G.user}/${G.repo}`, default_branch: 'main' });
  if (path === base + '/git/ref/heads/main') return G.head ? json(200, { object: { sha: G.head } }) : json(409, { message: 'Git Repository is empty.' });
  if (path === base + '/contents/README.md' && m === 'PUT') { const t = id('t'); G.trees[t] = { 'README.md': Buffer.from(body.content, 'base64').toString() }; const c = id('c'); G.commits[c] = { tree: t, msg: body.message }; G.head = c; return json(201, {}); }
  if (path.startsWith(base + '/git/commits/') && m === 'GET') { const sha = path.split('/').pop(); return json(200, { sha, tree: { sha: G.commits[sha].tree } }); }
  if (path === base + '/contents/estudios.json') { const f = archivosDe(url.searchParams.get('ref') && G.commits[url.searchParams.get('ref')] ? url.searchParams.get('ref') : G.head)['estudios.json']; return f ? json(200, { content: Buffer.from(f).toString('base64') }) : json(404, { message: 'Not Found' }); }
  if (path === base + '/git/blobs') { const b = id('b'); G.blobs[b] = body.content; return json(201, { sha: b }); }
  if (path === base + '/git/trees') { const t = id('t'); G.trees[t] = { ...G.trees[body.base_tree] }; body.tree.forEach(x => { G.trees[t][x.path] = G.blobs[x.sha]; }); return json(201, { sha: t }); }
  if (path === base + '/git/commits' && m === 'POST') { const c = id('c'); G.commits[c] = { tree: body.tree, msg: body.message, parent: body.parents[0] }; return json(201, { sha: c }); }
  if (path === base + '/git/refs/heads/main' && m === 'PATCH') {
    if (G.carrera) { G.carrera--; const t = id('t'); const prev = archivosDe(G.head); const ind = JSON.parse(prev['estudios.json'] || '[]'); ind.push({ id: 'OTRO', nombre: 'Guardado desde otra pestaña' });
      G.trees[t] = { ...prev, 'estudios.json': JSON.stringify(ind), 'estudios/otro/README.md': 'x' }; const c = id('c'); G.commits[c] = { tree: t, msg: 'otro', parent: G.head }; G.head = c; G.rechazos = (G.rechazos || 0) + 1; }
    if (G.commits[body.sha].parent !== G.head) return json(422, { message: 'Update is not a fast forward' });
    G.head = body.sha; return json(200, {}); }
  return json(404, { message: 'Not Found' });
}
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'es-AR', viewport: { width: 1300, height: 950 } }); ctx.setDefaultTimeout(8000);
  await ctx.route('http://app/**', r => { const f = r.request().url().slice('http://app/'.length).split('?')[0].split('#')[0] || 'index.html';
    return r.fulfill({ path: DIR + '/' + f, contentType: f.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  await ctx.route('https://api.github.com/**', api);
  const err = []; const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto('http://app/index.html#admin'); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=Entrar con Google'); await p.waitForTimeout(300);
  const reg = await p.$('text=Registrarme como administrador'); if (reg) { await reg.click(); await p.waitForTimeout(300); }
  // un estudio RATA con respuestas y cuestionario
  await p.click('text=+ Nuevo estudio'); await p.click('[data-tecnica="rata"]');
  await p.fill('input[placeholder="Ej: Yogures bebibles 2026"]', 'Malbec Luján 2026'); await p.fill('textarea[placeholder^="Ej: Efecto"]', 'Efecto de la altitud en Malbec de Luján.');
  await p.fill('textarea.h-40', 'Malbec 900 m\nMalbec 1100 m\nMalbec 1300 m');
  const n = p.locator('input[type=number]'); await n.nth(0).fill('1'); await n.nth(1).fill('3'); await n.nth(2).fill('3');
  await p.fill('textarea.h-56', 'Frutado\nAcidez'); await p.evaluate(() => document.querySelectorAll('[data-avanzadas]').forEach(d => { d.open = true; })); await p.check('[data-editor-cuestionario] input[type=checkbox] >> nth=0');
  await p.click('button:has-text("Generar vista previa")'); await p.click('text=Crear y publicar este estudio'); await p.waitForSelector('text=sesiones completadas');
  const eid = (await p.evaluate(() => location.hash)).split('/')[2];
  const q = await ctx.newPage(); await q.goto('http://app/index.html?e=' + eid); await q.click('button:text-is("V1")'); await q.locator('text=Comenzar →').first().click();
  for (let i = 0; i < 3; i++) { await q.click('text=/Enviar y continuar|Finalizar sesión/'); await q.waitForTimeout(120); }
  for (const [preg, op] of [['preg-edad', '25 a 34'], ['preg-genero', 'Mujer'], ['preg-frecuencia', 'Una vez por semana'], ['preg-compra', 'Supermercado'], ['preg-conocimiento', 'Poco']]) await q.click(`#${preg} button:text-is("${op}")`);
  await q.click('button:has-text("Enviar y terminar")'); await q.waitForTimeout(600); await q.close();
  await p.reload(); await p.goto('http://app/index.html#admin'); await p.waitForSelector('[data-estudio]');
  // sin configurar: el menú lleva a la configuración
  await p.click('[data-estudio="Malbec Luján 2026"] [aria-label="Más opciones"]'); await p.click('[role=menu] >> text=Guardar en GitHub');
  log('sin configurar →', (await p.textContent('[role=dialog] p')).slice(0, 60)); await p.click('[role=dialog] button:text-is("Configurar GitHub")');
  await p.waitForSelector('[data-config-github]'); log('pestaña:', await p.evaluate(() => location.hash));
  // token incorrecto
  await p.fill('[data-config-github] input[type=password]', 'github_pat_MAL'); await p.click('button:text-is("Probar y guardar")'); await p.waitForTimeout(300);
  await p.waitForSelector('text=/rechazó el token/'); log('token incorrecto →', await p.textContent('text=/rechazó el token/'));
  await p.fill('[data-config-github] input[type=password]', G.token); await p.click('button:text-is("Probar y guardar")'); await p.waitForSelector('text=/Conectado con/');
  log('token correcto →', (await p.textContent('[data-config-github] p.text-sm.mb-3')).replace(/\s+/g, ' '));
  log('token en Firebase:', await p.evaluate(t => localStorage.getItem('__falso').includes(t), G.token), '| en el navegador:', await p.evaluate(() => !!localStorage.getItem('pf_github')));
  await p.screenshot({ path: 'gh_config.png', fullPage: true });
  // desde adentro del estudio: Resultados
  await p.click('text=Estudios'); await p.waitForSelector('[data-estudio]');
  await p.click('[data-estudio="Malbec Luján 2026"] p.font-bold'); await p.click('button:text-is("Resultados")'); await p.waitForSelector('[data-barra-github]');
  G.carrera = 2;  // las dos primeras veces alguien guarda otra cosa justo antes
  log('Resultados antes:', (await p.textContent('[data-barra-github]')).replace(/\s+/g, ' '));
  await p.click('[data-barra-github] button:has-text("Guardar en GitHub")'); await p.click('[role=dialog] button:text-is("Guardar en GitHub")'); await p.waitForSelector('[data-enlace-github]');
  await p.click('[role=dialog] button:text-is("Cerrar")'); await p.waitForTimeout(400);
  log('Resultados después:', (await p.textContent('[data-barra-github]')).replace(/\s+/g, ' '));
  await p.screenshot({ path: 'gh_resultados.png' });
  await p.click('button:text-is("Configuración")'); await p.waitForSelector('text=Respaldo en GitHub');
  log('Configuración:', (await p.textContent('section:has-text("Respaldo en GitHub")')).replace(/\s+/g, ' ').slice(0, 170));
  log('archivos en el repo:', Object.keys(archivosDe(G.head)).length, '| commits:', Object.values(G.commits).map(c => c.msg).join(' → '));
  const ind = JSON.parse(archivosDe(G.head)['estudios.json']); log('rechazos 422 simulados:', G.rechazos, '| índice:', ind.map(x => x.nombre).join(' / '), '| carpeta del otro conservada:', 'estudios/otro/README.md' in archivosDe(G.head));
  log('errores:', err.length ? err : 'ninguno'); await b.close(); if (err.length) process.exitCode = 1;
})().catch(e => { console.error('FALLÓ', e.message); process.exit(1); });
