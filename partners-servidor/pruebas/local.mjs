/* Copia local completa: archivos del repo + el servidor real en workerd (Miniflare) con D1. Nada sale a internet.
   Necesita: npm i miniflare esbuild (fuera del repo) y NODE_MODULES apuntando ahí. */
import { createRequire } from 'node:module'; import https from 'node:https'; import { readFileSync, existsSync, statSync, mkdtempSync } from 'node:fs'; import { execSync } from 'node:child_process'; import { join, dirname, extname } from 'node:path'; import { fileURLToPath } from 'node:url'; import { tmpdir } from 'node:os';
import { enlaceDueno } from '../herramientas/enlace-dueno.mjs';
const req = createRequire(process.env.NODE_MODULES + '/'), { Miniflare, Response } = req('miniflare'), esbuild = req('esbuild');
export const REPO = join(dirname(fileURLToPath(import.meta.url)), '../..'), SITIO = 'https://darejoyeria.com/';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
export async function monta(puerto = 8443, archivos = REPO, opciones = {}) {
  const js = esbuild.buildSync({ entryPoints: [join(REPO, 'partners-servidor/src/worker.js')], bundle: true, format: 'esm', write: false }).outputFiles[0].text;
  const mf = new Miniflare({ modules: true, script: js, compatibilityDate: '2026-08-01', d1Databases: ['DB'], bindings: { PIMIENTA: 'secreto-local', SITIO, ORIGENES: 'https://darejoyeria.com' },
    outboundService: p => { const f = join(archivos, new URL(p.url).pathname); return p.url.startsWith(SITIO) && existsSync(f) ? new Response(readFileSync(f)) : new Response('', { status: 404 }); } });
  const db = await mf.getD1Database('DB'), sql = readFileSync(join(REPO, 'partners-servidor/esquema.sql'), 'utf8').replace(/--.*$/gm, '');
  for (const s of sql.replace(/;\s*END;/g, '¬ END;').split(/;\s*\n/).map(x => x.replace(/¬/g, ';').trim()).filter(Boolean)) await db.prepare(s).run();
  const e = enlaceDueno(); for (const s of e.sql) await db.prepare(s).run();
  const d = mkdtempSync(join(tmpdir(), 'cert-')); execSync('openssl req -x509 -newkey rsa:2048 -nodes -keyout k.pem -out c.pem -days 2 -subj /CN=darejoyeria.com 2>/dev/null', { cwd: d });
  const log = [], srv = https.createServer({ key: readFileSync(d + '/k.pem'), cert: readFileSync(d + '/c.pem') }, async (q, r) => {
    const u = new URL(q.url, SITIO), host = q.headers.host; if (host !== 'darejoyeria.com') { log.push(host + u.pathname); r.writeHead(404); return r.end(); }
    if (u.pathname.startsWith('/partners-api/')) {
      const c = []; for await (const x of q) c.push(x); const h = { ...q.headers }; delete h.host; delete h.connection; delete h['transfer-encoding'];
      const s = await mf.dispatchFetch(u.href, { method: q.method, headers: h, body: q.method === 'POST' ? Buffer.concat(c) : undefined }); log.push(q.method + ' ' + u.pathname + ' ' + s.status);
      const o = {}; s.headers.forEach((v, k) => { o[k] = v; }); delete o['content-encoding']; r.writeHead(s.status, o); return r.end(Buffer.from(await s.arrayBuffer()));
    }
    let ruta = decodeURIComponent(u.pathname), noHay = false;
    if (opciones.regla !== false && /^\/[^/.]{3,}$/.test(ruta) && !/^\/(partners|d-|cdn-cgi)/.test(ruta)) ruta = '/'; // la regla de Cloudflare (ver LEEME)
    let f = join(archivos, ruta); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!existsSync(f)) { f = join(archivos, '404.html'); noHay = true; } r.writeHead(noHay ? 404 : 200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); r.end(readFileSync(f));
  });
  await new Promise(x => srv.listen(puerto, x));
  return { mf, db, opciones, enlace: e.enlace, log, cierra: async () => { srv.close(); srv.closeAllConnections(); await mf.dispose(); } };
}
export const navegador = puerto => ({ args: ['--proxy-server=direct://', '--host-resolver-rules=MAP * 127.0.0.1:' + puerto] });
