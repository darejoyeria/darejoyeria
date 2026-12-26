/* Catálogo público de la página, con la promoción del día. Precios de venta; aquí no existe ningún costo. */
import { aplicaPromo, claseDe, fechaHora } from './reglas.js';
import { CATALOGO } from './red.js';
import { $$ } from './base.js';

export const cat = { L: [], idx: {}, listo: false, error: false };
export async function cargaCatalogo(clases) {
  try {
    const r = await fetch(CATALOGO + 'productos.json', { cache: 'no-cache' }); if (!r.ok) throw 0;
    const L = aplicaPromo(await r.json(), fechaHora(Date.now()).fecha);
    cat.L = L.filter(p => !p.ejemplo && clases.includes(claseDe(p))); cat.idx = {};
    cat.L.forEach(p => { cat.idx[p.codigo.toUpperCase()] = { p, v: p }; (p.tallas || []).forEach(t => { cat.idx[String(t.codigo).toUpperCase()] = { p, v: t }; }); });
    cat.listo = true; cat.error = false;
  } catch { cat.error = true; }
}
export const precio = (p, v = p) => v.precio != null ? v.precio : p.tallas && p.tallas.length ? p.tallas[0].precio : p.precio;
export const vendible = p => !p.agotado && precio(p) > 0;

const archivos = {};
const json = u => archivos[u] || (archivos[u] = fetch(CATALOGO + u).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { delete archivos[u]; throw e; }));
function pon(img) {
  const x = cat.idx[img.dataset.foto]; if (!x) return; const { p, v } = x, si = () => img.classList.add('lista');
  if (v.imagen || p.imagen) { img.onload = si; img.src = CATALOGO + (v.imagen || p.imagen); return; }
  const u = v.thumb || p.thumb; if (u) json(u).then(d => { const s = d[String(v.codigo).toLowerCase()] || d[p.codigo.toLowerCase()]; if (s) { img.src = s; si(); } }).catch(() => {});
}
const ojo = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { ojo.unobserve(e.target); pon(e.target); } }), { rootMargin: '300px' });
export const fotos = r => $$('img[data-foto]:not(.lista)', r).forEach(i => ojo.observe(i));
