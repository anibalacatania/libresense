// Respaldo de estudios en un repositorio privado de GitHub (uno solo, con una carpeta por estudio).
// Usa un token "fine-grained" del administrador, con acceso solo a ese repositorio y permiso Contents: read and write.
// El token se guarda únicamente en este navegador (localStorage): no va a Firebase.
const API = 'https://api.github.com';
const CLAVE = 'pf_github';

export const configGithub = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || null; } catch { return null; } };
export const guardarConfigGithub = c => { try { c ? localStorage.setItem(CLAVE, JSON.stringify(c)) : localStorage.removeItem(CLAVE); } catch {} };

class ErrorGithub extends Error { constructor(m, status) { super(m); this.status = status; } }

async function gh(token, ruta, { method = 'GET', body } = {}) {
  let r;
  try {
    // cache: 'no-store': el navegador guarda las respuestas de GitHub hasta 60 s; una rama o un índice viejos
    // hacían fallar el segundo guardado seguido con 'Update is not a fast forward'
    r = await fetch(API + ruta, { method, cache: 'no-store', headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28',
      ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  } catch { throw new ErrorGithub('No se pudo conectar con GitHub. Revisá la conexión a internet.', 0); }
  if (r.status === 204) return null;
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const m = r.status === 401 ? 'GitHub rechazó el token: puede estar mal copiado o vencido.'
      : r.status === 403 ? 'El token no tiene permiso para esto. Revisá que tenga acceso al repositorio y el permiso “Contents: Read and write”.'
      : r.status === 404 ? 'No se encontró el repositorio (o el token no tiene acceso a él).'
      : `GitHub respondió con un error (${r.status}): ${j.message || ''}`;
    throw new ErrorGithub(m, r.status);
  }
  return j;
}

// verifica el token y el repositorio; devuelve { usuario, repo, privado, url, rama }
export async function probarGithub({ token, repo }) {
  const u = await gh(token, '/user');
  const rp = await gh(token, `/repos/${u.login}/${repo}`);
  return { usuario: u.login, repo: rp.name, privado: !!rp.private, url: rp.html_url, rama: rp.default_branch || 'main' };
}

const b64 = s => { const bytes = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(bin); };

// sube varios archivos en un solo commit. archivos: { 'ruta/archivo': 'contenido' }.
// actualizarIndice(indiceActual) -> { indice, archivosExtra } permite leer y reescribir el índice general en el mismo commit.
export async function subirAGithub({ token, repo }, archivos, mensaje, actualizarIndice) {
  const { usuario, rama, url, privado } = await probarGithub({ token, repo });
  const base = `/repos/${usuario}/${repo}`;
  // repositorio vacío (sin ningún commit): se crea el primero con la API de contenidos
  let ref = await gh(token, `${base}/git/ref/heads/${rama}`).catch(e => { if (e.status === 404 || e.status === 409) return null; throw e; });
  if (!ref) {
    await gh(token, `${base}/contents/README.md`, { method: 'PUT', body: { message: 'Inicio del repositorio de respaldos', content: b64('# Respaldos de LibreSense\n'), branch: rama } });
    ref = await gh(token, `${base}/git/ref/heads/${rama}`);
  }
  // los archivos del estudio se suben una sola vez; el commit se arma sobre la última versión de la rama.
  // Si alguien guardó otra cosa mientras tanto (422: no es "fast forward"), se vuelve a leer y se reintenta.
  const blobs = {};
  const subirBlob = async (path, contenido) => {
    // texto o { base64 } (imágenes)
    const bin = contenido && typeof contenido === 'object', clave = bin ? 'b64:' + contenido.base64 : contenido;
    if (blobs[path]?.clave !== clave) blobs[path] = { clave, sha: (await gh(token, `${base}/git/blobs`, { method: 'POST', body: bin ? { content: contenido.base64, encoding: 'base64' } : { content: contenido, encoding: 'utf-8' } })).sha };
    return { path, mode: '100644', type: 'blob', sha: blobs[path].sha };
  };
  for (let intento = 1; ; intento++) {
    if (intento > 1) ref = await gh(token, `${base}/git/ref/heads/${rama}`);
    const ultimo = await gh(token, `${base}/git/commits/${ref.object.sha}`);
    let todos = { ...archivos };
    if (actualizarIndice) {
      let indice = [];
      try { const c = await gh(token, `${base}/contents/estudios.json?ref=${ultimo.sha}`); indice = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(c.content.replace(/\n/g, '')), ch => ch.charCodeAt(0)))); }
      catch (e) { if (e.status !== 404) throw e; }
      const x = actualizarIndice(Array.isArray(indice) ? indice : []);
      todos = { ...todos, ...x.archivosExtra };
    }
    const tree = [];
    for (const [path, contenido] of Object.entries(todos)) tree.push(await subirBlob(path, contenido));
    const arbol = await gh(token, `${base}/git/trees`, { method: 'POST', body: { base_tree: ultimo.tree.sha, tree } });
    const commit = await gh(token, `${base}/git/commits`, { method: 'POST', body: { message: mensaje, tree: arbol.sha, parents: [ultimo.sha] } });
    try {
      await gh(token, `${base}/git/refs/heads/${rama}`, { method: 'PATCH', body: { sha: commit.sha } });
      return { url, usuario, rama, privado, commit: commit.sha };
    } catch (e) {
      if (e.status !== 422 || intento >= 4) throw e;
      await new Promise(r => setTimeout(r, 600 * intento));
    }
  }
}
