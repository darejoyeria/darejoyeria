/* Entrada en Cloudflare Workers. Traduce la petición web y la pasa a api.js. */
import { atiende } from './api.js';
import { aplicaPromo, fechaHora } from '../../partners/js/reglas.js';

let guardado = null; // catálogo ya leído, por 5 minutos y por día (la promoción cambia por día)
function catalogo(env) {
  return async ahora => {
    const dia = fechaHora(ahora).fecha;
    if (guardado && guardado.dia === dia && ahora - guardado.t < 3e5) return guardado.L;
    try {
      const r = await fetch(env.SITIO + 'productos.json', { cf: { cacheTtl: 300 } }); if (!r.ok) throw new Error('catálogo ' + r.status);
      guardado = { t: ahora, dia, L: aplicaPromo(await r.json(), dia) }; return guardado.L;
    } catch (e) { console.error(e); return guardado && guardado.dia === dia ? guardado.L : null; }
  };
}
function galletas(t) { const o = {}; (t || '').split(/;\s*/).forEach(x => { const i = x.indexOf('='); if (i > 0) o[x.slice(0, i)] = x.slice(i + 1); }); return o; }

export default {
  async fetch(pet, env) {
    const u = new URL(pet.url);
    if (!env.PIMIENTA || !env.DB) return new Response('Falta configurar', { status: 503 });
    if (Number(pet.headers.get('content-length')) > 900000) return new Response('', { status: 413 });
    const s = await atiende({ DB: env.DB, PIMIENTA: env.PIMIENTA, SITIO: env.SITIO, ORIGENES: env.ORIGENES.split(','), catalogo: catalogo(env) }, {
      metodo: pet.method, ruta: u.pathname, q: Object.fromEntries(u.searchParams), cuerpo: pet.method === 'POST' ? await pet.text() : '', galletas: galletas(pet.headers.get('cookie')),
      ip: pet.headers.get('cf-connecting-ip') || 'sin-ip', origen: pet.headers.get('origin') || '', tipo: pet.headers.get('content-type') || '', ahora: Date.now() });
    const h = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'" });
    if (s.galleta) h.append('Set-Cookie', s.galleta);
    return new Response(JSON.stringify(s.cuerpo), { status: s.estado, headers: h });
  }
};
