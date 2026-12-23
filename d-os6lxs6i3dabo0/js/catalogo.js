/* Catálogo: se lee de productos.json de la página (solo lectura) y se guarda para usarlo sin internet. */
'use strict';
let CAT = [], IDX = {}, catOk = false, catErr = false;
const MAR = 'dare_cat_fecha';

function cargarCat() {
  return fetch(BASE + 'productos.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => {
    if (navigator.onLine) { try { localStorage.setItem(MAR, new Date().toISOString()); } catch (e) {} }
    ponCatalogo(d);
  }).catch(() => { catErr = true; }).then(() => { if (typeof render === 'function') render(); });
}
function ponCatalogo(d) {
  CAT = d.filter(p => !p.ejemplo); IDX = {};
  CAT.forEach(p => { IDX[p.codigo.toUpperCase()] = { p, v: p }; (p.tallas || []).forEach(t => { IDX[String(t.codigo).toUpperCase()] = { p, v: t }; }); });
  catOk = true; catErr = false;
}
const fechaCat = () => { try { return cuando(localStorage.getItem(MAR)); } catch (e) { return ''; } };
const precioV = (p, v) => v.precio != null ? v.precio : (p.tallas && p.tallas[0] ? p.tallas[0].precio : p.precio);
const esNuevo = p => p.nuevo && diff(p.nuevo, hoy()) <= 7;
const enCat = cod => IDX[String(cod || '').toUpperCase()];

/* Costo de una pieza: el que confirmaste con el proveedor o, si no hay, el calculado */
function costoPieza(p, v) {
  const r = pieza(v.codigo || p.codigo) || pieza(p.codigo);
  if (r && num(r.costo) > 0) return { c: num(r.costo), conf: true, f: r.costoF };
  return { c: costoDe(precioV(p, v), p.material, p.tipo), conf: false };
}
/* Disponibilidad CON EL PROVEEDOR. Nunca significa que la pieza esté en tu poder. */
const DIAS_CONF = 7;
const DISP = { si: ['Confirmada con proveedor', 'ok'], sc: ['Sin confirmar', ''], agotado: ['Agotada en catálogo', 'mal'], no: ['Proveedor no la tiene', 'mal'], fuera: ['No está en el catálogo', ''] };
function dispDe(cod) {
  const x = enCat(cod), r = pieza(cod) || (x && pieza(x.p.codigo));
  if (r && r.disp === 'no') return { k: 'no', f: r.dispF };
  if (x && (x.p.agotado || x.v.agotado)) return { k: 'agotado', f: '' };
  if (r && r.disp === 'si' && diff(r.dispF, hoy()) <= DIAS_CONF) return { k: 'si', f: r.dispF };
  if (!x) return { k: catOk ? 'fuera' : 'sc', f: '' };
  return { k: 'sc', f: r && r.disp === 'si' ? r.dispF : '' };
}
/* Piezas que sí tienes físicamente: las de pedidos marcados Recibido o Listo */
const recibidas = () => S.pedidos.filter(p => ['recibido', 'listo'].includes(etapa(p))).reduce((L, p) => L.concat(p.items.map(i => ({ i, p }))), []);

function itemDe(cod) {
  const x = enCat(cod); if (!x) return null;
  const p = x.p; let v = x.v; if (v === p && p.tallas && p.tallas.length) v = p.tallas[0];
  const c = costoPieza(p, v), it = { codigo: v.codigo || p.codigo, nombre: p.nombre + (v.talla ? ' (talla ' + v.talla + ')' : ''), material: p.material, tipo: p.tipo, precio: precioV(p, v) || 0, costo: c.c };
  if (c.conf) it.costoConf = true;
  return it;
}
function buscaPiezas(q, max) {
  const out = [];
  for (const c in IDX) { const x = IDX[c]; if (x.p.tallas && x.p.tallas.length && x.v === x.p) continue; if (coincide(c + ' ' + x.p.nombre, q)) { out.push(c); if (out.length >= max) break; } }
  return out;
}

/* ───── Fotos (mismos archivos que usa la página) ───── */
const jsonCache = {};
function cargarJson(u) { if (!jsonCache[u]) jsonCache[u] = fetch(BASE + u).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { delete jsonCache[u]; throw e; }); return jsonCache[u]; }
function ponFoto(img, p, v, grande) {
  v = v || p; const lista = () => img.classList.add('lista');
  if (v.imagen || p.imagen) { img.onload = lista; img.src = BASE + (v.imagen || p.imagen); return; }
  if (grande && !DEMO && (v.thumb || p.thumb)) ponFoto(img, p, v, false);
  const u = grande && !DEMO ? (v.pack || p.pack) : (v.thumb || p.thumb); if (!u) return;
  cargarJson(u).then(d => { const s = d[String(v.codigo).toLowerCase()] || d[String(p.codigo).toLowerCase()]; if (s) { img.src = s; lista(); } }).catch(() => {});
}
const ojo = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { ojo.unobserve(e.target); const x = IDX[e.target.dataset.foto]; if (x) ponFoto(e.target, x.p, x.v, false); } }), { rootMargin: '300px' }) : null;
function fotos(r) { $all('img[data-foto]:not(.lista)', r).forEach(i => { if (ojo) ojo.observe(i); else { const x = IDX[i.dataset.foto]; if (x) ponFoto(i, x.p, x.v, false); } }); }
const foto = cod => { const x = enCat(cod); return '<span class="foto">' + (x && (x.p.imagen || x.p.thumb) ? '<img alt="" data-foto="' + esc(String(cod).toUpperCase()) + '">' : ico('productos')) + '</span>'; };

/* Descarga de fotos para usar sin internet.
   En la app anterior se guardaban en una caja que el modo sin internet no leía; aquí las dos usan 'dare-dueno-fotos'. */
async function bajarFotos(btn) {
  if (!('caches' in window)) return toast('Este navegador no permite guardar fotos');
  if (!navigator.onLine) return toast('Necesitas internet para descargarlas');
  const U = new Set(); CAT.forEach(p => [p].concat(p.tallas || []).forEach(v => { if (v.imagen) U.add(BASE + v.imagen); if (v.thumb) U.add(BASE + v.thumb); }));
  const L = [...U], total = L.length; if (!total) return toast('El catálogo aún no carga');
  btn.disabled = true; let n = 0, mal = 0;
  const c = await caches.open('dare-dueno-fotos');
  await Promise.all([1, 2, 3, 4].map(async () => { while (L.length) { const u = new URL(L.shift(), location.href).href; try { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw 0; await c.put(u, r); } catch (e) { mal++; } btn.textContent = 'Descargando… ' + pct(++n / total); } }));
  btn.disabled = false; btn.textContent = mal ? 'Faltaron ' + mal + ', intenta otra vez' : 'Fotos guardadas';
}
