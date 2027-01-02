/* Datos: carga, migración, guardado y mezcla entre aparatos.
   ─────────────────────────────────────────────────────────────
   COMPATIBILIDAD con la app anterior (v1):
   · Ningún campo de v1 cambió de nombre ni de significado.
   · v2 solo AGREGA campos: pedido.{etapa,hist,pagosBorr,np,cupon,cuponUso}, ajustes.cupon, pago.{id,metodo,nota}, pieza.costoConf,
     cliente.{pref,seg,segNota,creado,sep}, evento.{tipo,cliente} y dos listas: gastos y piezas.
   · v1 ignora esos campos y los conserva, así que se puede volver a la app anterior en cualquier momento.
   · Antes del primer guardado queda una copia exacta de lo que había en KEY_ANTES. */
'use strict';
const AVISOS = { web: true, entregas: true, apartados: true, cobros: true, proveedor: true, seguimiento: true, respaldo: true, diasEntrega: 2, diasApartado: 5, diasSinCompra: 90, icono: false };
/* Cupones (js/cupones.js). desde: día en que se activó; quien compró antes es "cliente de antes" */
const CUPON = { on: true, oroVal: 500, oroMin: 5000, plataVal: 250, plataMin: 2500, dias: 0, desde: CUPON_DESDE };

function base() {
  return { pedidos: [], clientes: [], eventos: [], gastos: [], piezas: [],
    ajustes: { mPlata: 1.08, mOro: 1.6, mBroq: 2, pCosto: 50, webUrl: '', costoV: 2, avisos: Object.assign({}, AVISOS), cupon: Object.assign({}, CUPON) },
    web: { ultimo: 0, ids: {}, revisado: '' }, borr: {}, sinc: '' };
}
/* Completa lo que falte sin tocar lo que ya existe */
function normaliza(s) {
  const b = base();
  for (const k in b) if (!(k in s) || s[k] == null) s[k] = b[k];
  s.ajustes = Object.assign(b.ajustes, s.ajustes || {}); delete s.ajustes.pin;
  s.ajustes.avisos = Object.assign({}, AVISOS, s.ajustes.avisos || {});
  s.ajustes.cupon = Object.assign({}, CUPON, s.ajustes.cupon || {});
  s.web = Object.assign(b.web, s.web || {});
  s.pedidos.forEach(p => { p.items = p.items || []; p.pagos = p.pagos || []; p.entrega = p.entrega || { fecha: '', hora: '', tipo: 'domicilio', lugar: '' }; });
  return s;
}
function load() {
  let crudo = null;
  try { crudo = localStorage.getItem(KEY); } catch (e) {}
  if (!crudo) return base();
  try {
    const s = JSON.parse(crudo);
    if (!s || !Array.isArray(s.pedidos)) throw 0;
    if (!s.gastos) { try { if (!localStorage.getItem(KEY_ANTES)) localStorage.setItem(KEY_ANTES, crudo); } catch (e) {} }
    return normaliza(s);
  } catch (e) {
    /* Datos ilegibles: no se borran, se apartan para poder rescatarlos */
    try { localStorage.setItem(KEY + '_danado_' + Date.now(), crudo); } catch (x) {}
    return base();
  }
}
let S = load();

/* Ajuste heredado de v1: los costos viejos se guardaban al 100% del proveedor */
function ajusteCostoV1() {
  if (S.ajustes.costoV === 2) return;
  S.pedidos.forEach(p => p.items.forEach(i => { if (i.material && Math.round(num(i.costo)) === Math.round(precioProv(num(i.precio), i.material, i.tipo))) i.costo = costoDe(num(i.precio), i.material, i.tipo); }));
  S.ajustes.costoV = 2; escribe();
}

let fallaGuardar = false;
function escribe() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); fallaGuardar = false; return true; }
  catch (e) { fallaGuardar = true; return false; }
}
/* Guarda en el aparato primero; la hoja se actualiza después, cuando haya internet */
function save() {
  if (typeof daCupones === 'function') daCupones();
  const ok = escribe();
  if (!ok) dialogo({ titulo: 'No se pudo guardar', texto: 'Este aparato no tiene espacio para guardar el cambio. No cierres la app: haz un respaldo en Configuración y libera espacio.', solo: true });
  if (typeof pideSinc === 'function') pideSinc();
  if (typeof pidePartners === 'function') pidePartners();
  if (typeof fotoDiaria === 'function') fotoDiaria();
  return ok;
}

/* ───── Mezcla entre aparatos ─────
   Gana el registro modificado más recientemente (campo u, igual que v1). Además, si dos aparatos
   agregaron pagos distintos al mismo pedido, se conservan los dos: antes se perdía uno.
   Este bloque va copiado tal cual en el Apps Script. */
/*<mezcla>*/
function unePedido(g, p) {
  if (!g.np && g.np !== 0) return g;
  if (g.np !== (g.pagos || []).length) return g; // lo editó la app anterior: se respeta tal cual
  var borr = Object.assign({}, p.pagosBorr || {}, g.pagosBorr || {}), ya = {}, yaH = {};
  (g.pagos || []).forEach(function (x) { if (x.id) ya[x.id] = 1; });
  (g.hist || []).forEach(function (x) { yaH[x.id] = 1; });
  var pagos = (p.pagos || []).filter(function (x) { return x.id && !ya[x.id] && !borr[x.id]; });
  var hist = (p.hist || []).filter(function (x) { return x.id && !yaH[x.id]; });
  if (!pagos.length && !hist.length) return g;
  var r = JSON.parse(JSON.stringify(g));
  r.pagos = (r.pagos || []).concat(pagos).sort(function (a, b) { return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0; });
  r.hist = (r.hist || []).concat(hist).sort(function (a, b) { return a.f < b.f ? -1 : a.f > b.f ? 1 : 0; });
  r.np = r.pagos.length; r.pagosBorr = borr; r.u = (g.u || 0) + 1;
  return r;
}
function mezcla(A, B) {
  var borr = {};
  [A.borr, B.borr].forEach(function (b) { for (var k in (b || {})) borr[k] = Math.max(borr[k] || 0, b[k]); });
  function une(x, y, llave, junta) {
    var M = {}, orden = [];
    (x || []).concat(y || []).forEach(function (r) {
      var k = llave(r); if (!k) return;
      var o = M[k];
      if (!o) { M[k] = r; orden.push(k); return; }
      var g = (r.u || 0) > (o.u || 0) ? r : o, p = g === r ? o : r;
      M[k] = junta ? junta(g, p) : g;
    });
    return orden.map(function (k) { return M[k]; }).filter(function (r) {
      var b = Math.max(borr[r.id] || 0, r.web ? (borr['w:' + r.web] || 0) : 0);
      return !(b && b >= (r.u || 0));
    });
  }
  function porId(r) { return r.id; }
  var ids = {};
  [A.web, B.web].forEach(function (w) { for (var k in ((w || {}).ids || {})) ids[k] = 1; });
  return {
    v: 2,
    pedidos: une(A.pedidos, B.pedidos, function (r) { return r.web ? 'w:' + r.web : r.id; }, unePedido),
    clientes: une(A.clientes, B.clientes, function (r) { return String(r.nombre || '').trim().toLowerCase() || r.id; }),
    eventos: une(A.eventos, B.eventos, porId),
    gastos: une(A.gastos, B.gastos, porId),
    piezas: une(A.piezas, B.piezas, porId),
    borr: borr,
    web: { ids: ids, ultimo: Math.max((A.web || {}).ultimo || 0, (B.web || {}).ultimo || 0) },
    ajustes: ((B.ajustes || {}).u || 0) > ((A.ajustes || {}).u || 0) ? B.ajustes : A.ajustes
  };
}
/*</mezcla>*/
/* Lo que viaja a la hoja: nunca el link, la sesión ni las preferencias de este aparato */
function paquete(o) {
  const a = o.ajustes || {};
  return { v: 2, pedidos: o.pedidos || [], clientes: o.clientes || [], eventos: o.eventos || [], gastos: o.gastos || [], piezas: o.piezas || [], borr: o.borr || {},
    web: { ids: (o.web || {}).ids || {}, ultimo: (o.web || {}).ultimo || 0 },
    ajustes: { mPlata: a.mPlata, mOro: a.mOro, mBroq: a.mBroq, pCosto: a.pCosto, cupon: a.cupon, u: a.u || 0 } };
}
function firma(o) {
  const f = L => (L || []).map(r => (r.web ? 'w:' + r.web : r.id) + '@' + (r.u || 0)).sort().join(',');
  return [f(o.pedidos), f(o.clientes), f(o.eventos), f(o.gastos), f(o.piezas), Object.keys(o.borr || {}).sort().join(','), Object.keys((o.web || {}).ids || {}).sort().join(','), (o.ajustes || {}).u || 0].join('|');
}
/* Aplica un paquete mezclado sobre los datos de este aparato */
function aplicaPaquete(M) {
  ['pedidos', 'clientes', 'eventos', 'gastos', 'piezas', 'borr'].forEach(k => { S[k] = M[k] || S[k]; });
  S.web.ids = M.web.ids; S.web.ultimo = M.web.ultimo;
  if (M.ajustes) ['mPlata', 'mOro', 'mBroq', 'pCosto', 'cupon', 'u'].forEach(k => { if (M.ajustes[k] != null) S.ajustes[k] = M.ajustes[k]; });
  normaliza(S);
}

/* ───── Operaciones sobre registros ───── */
const pedidoDe = id => S.pedidos.find(p => p.id === id);
function toca(r) { r.u = Math.max(Date.now(), (r.u || 0) + 1); return r; }
function anota(p, t) { (p.hist = p.hist || []).push({ id: uid(), f: new Date().toISOString(), t }); if (p.hist.length > 200) p.hist = p.hist.slice(-200); }
function guardaPedido(p) {
  const i = S.pedidos.findIndex(x => x.id === p.id);
  if (i < 0) juntaNuevo(p, true);
  p.np = (p.pagos || []).length; toca(p);
  if (i < 0) S.pedidos.push(p); else S.pedidos[i] = p;
  aseguraCliente(p.cliente, p.tel);
  return save();
}
function aseguraCliente(nombre, tel) {
  const k = llaveCli(nombre); if (!k) return null;
  let c = S.clientes.find(x => llaveCli(x.nombre) === k);
  if (!c) { c = toca({ id: uid(), nombre: String(nombre).trim(), tel: tel || '', notas: '', creado: hoy() }); S.clientes.push(c); }
  else if (tel && !c.tel) { c.tel = tel; toca(c); }
  return c;
}
/* Cambiar el nombre (o unir con otro cliente): los pedidos y citas siguen a la persona */
function renombraCliente(viejo, nuevo) {
  const kv = llaveCli(viejo), kn = llaveCli(nuevo);
  if (!kn) return;
  const a = S.clientes.find(c => llaveCli(c.nombre) === kv), b = kv !== kn && S.clientes.find(c => llaveCli(c.nombre) === kn);
  if (kv === kn) { if (a) { a.nombre = nuevo.trim(); toca(a); } }
  else {
    const x = Object.assign({}, a || {}, b || {}, { id: uid(), nombre: b ? b.nombre : nuevo.trim() });
    if (a && b) { ['notas', 'pref'].forEach(k => { x[k] = [b[k], a[k]].filter(Boolean).join('\n'); }); x.tel = b.tel || a.tel; if (!b.seg && a.seg) { x.seg = a.seg; x.segNota = a.segNota; } x.creado = [a.creado, b.creado].filter(Boolean).sort()[0] || ''; if (a.sep || b.sep) x.sep = [...new Set([].concat(a.sep || [], b.sep || []))]; }
    [a, b].filter(Boolean).forEach(c => { S.borr[c.id] = Math.max(Date.now(), c.u || 0); });
    S.clientes = S.clientes.filter(c => c !== a && c !== b); S.clientes.push(toca(x)); nuevo = x.nombre;
  }
  S.pedidos.forEach(p => { if (llaveCli(p.cliente) === kv) { p.cliente = nuevo.trim(); p.np = p.pagos.length; toca(p); } });
  S.piezas.forEach(r => { if (r.regalo && llaveCli(r.cliente) === kv) { r.cliente = nuevo.trim(); toca(r); } });
  S.eventos.forEach(e => { if (e.cliente && llaveCli(e.cliente) === kv) { e.cliente = nuevo.trim(); toca(e); } });
}
function borraDe(lista, id) {
  const r = S[lista].find(x => x.id === id); if (!r) return;
  S[lista] = S[lista].filter(x => x.id !== id);
  S.borr[id] = Math.max(Date.now(), r.u || 0); if (r.web) S.borr['w:' + r.web] = S.borr[id];
}
/* Ficha propia de una pieza: disponibilidad confirmada con el proveedor y costo real. No es inventario. */
function pieza(cod) { return S.piezas.find(x => x.id === String(cod).toUpperCase()); }
function guardaPieza(cod, cambios) {
  cod = String(cod).toUpperCase(); let r = pieza(cod);
  if (!r) { r = { id: cod }; S.piezas.push(r); }
  Object.assign(r, cambios); toca(r);
}
