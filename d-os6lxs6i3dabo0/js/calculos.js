/* Cálculos del negocio. Funciones puras sobre S: no pintan ni guardan.
   Definiciones (las mismas en todas las pantallas):
   · Pedido registrado: pedido no cancelado, por su fecha de creación.
   · Venta: pedido ENTREGADO, por su fecha de entrega (regla de la app anterior).
   · Cobrado: pagos realmente recibidos, por la fecha de cada pago.
   · Por cobrar: lo que falta pagar hoy de pedidos activos y de entregados sin liquidar.
   · Ganancia estimada: venta − costo calculado.  · Ganancia real: solo entregado + liquidado + costo confirmado.
   · Pago a proveedor: sale del efectivo, pero no se resta otra vez a la ganancia (ya está en el costo). */
'use strict';

/* ───── Costos ───── */
const esOro = m => /oro/i.test(m || '');
function precioProv(precio, material, tipo) { const a = S.ajustes; if (!precio) return 0; return precio / (esOro(material) ? (/broquel/i.test(tipo || '') ? a.mBroq : a.mOro) : a.mPlata); }
const costoDe = (precio, material, tipo) => Math.round(precioProv(precio, material, tipo) * (num(S.ajustes.pCosto) || 50) / 100);

/* ───── Un pedido ───── */
const subtotalP = p => suma(p.items || [], i => num(i.precio));
const totalP = p => subtotalP(p) - num(p.descuento);
const costoP = p => suma(p.items || [], i => num(i.costo));
const pagadoP = p => suma(p.pagos || [], x => num(x.monto));
const saldoP = p => p.estado === 'cancelado' ? 0 : Math.max(0, totalP(p) - pagadoP(p));
const favorP = p => p.estado === 'cancelado' ? 0 : Math.max(0, pagadoP(p) - totalP(p));
const activo = p => p.estado !== 'entregado' && p.estado !== 'cancelado';
const fechaVenta = p => p.fechaEntregado || p.creado || '';
const cantI = i => { const m = /^(\d+)×/.exec(i.nombre || ''); return m ? +m[1] : 1; };
const costoConfirmado = p => (p.items || []).length > 0 && p.items.every(i => i.costoConf);
const gananciaRealDe = p => p.estado === 'entregado' && saldoP(p) === 0 && costoConfirmado(p);
const fApartado = p => (p.pagos || []).map(x => x.fecha).sort()[0] || null;
const vence = p => { const f = fApartado(p); return f && saldoP(p) > 0 ? addD(f, 30) : null; };
const resumenItems = p => !(p.items || []).length ? 'Sin piezas' : p.items.map(i => i.codigo || i.nombre).join(', ');

/* Los 10 estados. Los de la app anterior salen solos de los pagos; los demás se eligen y se guardan en p.etapa */
const ETAPAS = [
  ['nuevo', 'Nuevo', 'Llegó y aún no lo atiendes'],
  ['anticipo', 'Pendiente de anticipo', 'Todavía no hay ningún pago'],
  ['apartado', 'Apartado', 'Ya dio anticipo'],
  ['liquidar', 'Pendiente de liquidación', 'Falta que pague el resto'],
  ['confirmar', 'Por confirmar con proveedor', 'Falta saber si el proveedor la tiene'],
  ['proceso', 'Pedido en proceso', 'Ya se pidió al proveedor'],
  ['recibido', 'Recibido', 'Ya tienes la pieza'],
  ['listo', 'Listo para entregar', 'Falta entregarla'],
  ['entregado', 'Entregado', 'Venta terminada'],
  ['cancelado', 'Cancelado', '']
];
const nomEtapa = k => (ETAPAS.find(e => e[0] === k) || ['', k])[1];
function etapa(p) {
  if (!activo(p)) return p.estado;
  if (p.nuevo) return 'nuevo';
  if (p.etapa) return p.etapa;
  return etapaAuto(p);
}
function etapaAuto(p) {
  if (pagadoP(p) <= 0) return 'anticipo';
  if (saldoP(p) <= 0) return 'confirmar';
  const v = vence(p);
  return v && diff(hoy(), v) <= S.ajustes.avisos.diasApartado ? 'liquidar' : 'apartado';
}
/* Etiqueta de cada pago según su lugar en el pedido */
function pagosDe(p) {
  const L = (p.pagos || []).map((x, k) => ({ x, k })).sort((a, b) => (a.x.fecha || '').localeCompare(b.x.fecha || '') || a.k - b.k);
  const t = totalP(p); let ac = 0, n = 0;
  return L.map(({ x, k }) => {
    const m = num(x.monto); ac += m;
    let tipo; if (m < 0) tipo = 'Devolución'; else { tipo = ac >= t - 0.5 && t > 0 ? (n ? 'Liquidación' : 'Pago completo') : n ? 'Abono' : 'Anticipo'; n++; }
    return { id: x.id, k, monto: m, fecha: x.fecha || '', metodo: x.metodo || '', nota: x.nota || '', tipo, p };
  });
}

/* ───── Periodos ───── */
function periodo(tipo, ref, ini, fin) {
  let a, b, pa, pb, t;
  if (tipo === 'dia') { a = b = ref; pa = pb = addD(a, -1); t = may(fLarga(a)); }
  else if (tipo === 'semana') { a = addD(ref, -((pd(ref).getDay() + 6) % 7)); b = addD(a, 6); pa = addD(a, -7); pb = addD(a, -1); t = 'Semana del ' + pd(a).getDate() + ' ' + MES[pd(a).getMonth()].slice(0, 3) + ' al ' + pd(b).getDate() + ' ' + MES[pd(b).getMonth()].slice(0, 3); }
  else if (tipo === 'anio') { const y = ref.slice(0, 4); a = y + '-01-01'; b = y + '-12-31'; pa = (y - 1) + '-01-01'; pb = (y - 1) + '-12-31'; t = y; }
  else if (tipo === 'otro') { a = ini <= fin ? ini : fin; b = ini <= fin ? fin : ini; const n = diff(a, b) + 1; pb = addD(a, -1); pa = addD(a, -n); t = fCorta(a) + ' a ' + fCorta(b); }
  else { a = ref.slice(0, 7) + '-01'; b = addD(addM(a, 1), -1); pa = addM(a, -1); pb = addD(a, -1); t = may(MES[pd(a).getMonth()]) + ' ' + a.slice(0, 4); }
  /* Si el periodo va a la mitad, se compara contra los mismos días del anterior */
  const h = hoy(), parcial = a <= h && h < b;
  if (parcial) { let c = tipo === 'anio' ? addM(h, -12) : addD(pa, diff(a, h)); if (c < pb) pb = c; }
  return { tipo, a, b, pa, pb, t, parcial };
}
const nomAnterior = P => ({ dia: 'el día anterior', semana: 'la semana anterior', anio: 'el año anterior', otro: 'el periodo anterior' }[P.tipo] || MES[pd(P.pa).getMonth()]) + (P.parcial && P.tipo !== 'dia' ? ' a estas alturas' : '');

const enRango = (f, a, b) => !!f && f >= a && f <= b;
const ventasEn = (a, b) => S.pedidos.filter(p => p.estado === 'entregado' && enRango(fechaVenta(p), a, b));
const pagosEn = (a, b) => S.pedidos.reduce((L, p) => L.concat(pagosDe(p).filter(x => enRango(x.fecha, a, b))), []);
const gastosEn = (a, b) => S.gastos.filter(g => enRango(g.fecha, a, b));

const CATS = [['publicidad', 'Publicidad'], ['empaques', 'Empaques'], ['envios', 'Envíos'], ['comisiones', 'Comisiones'], ['compras', 'Compras adicionales'], ['otros', 'Otros gastos'], ['proveedor', 'Pago a proveedor']];
const nomCat = k => (CATS.find(c => c[0] === k) || ['', k])[1];

function resumen(a, b) {
  const V = ventasEn(a, b), G = gastosEn(a, b), PG = pagosEn(a, b), R = V.filter(gananciaRealDe);
  const reg = S.pedidos.filter(p => p.estado !== 'cancelado' && enRango(p.creado, a, b));
  const r = { V, G, PG, registrados: reg.length, montoReg: suma(reg, totalP), ventas: suma(V, totalP), costo: suma(V, costoP), piezas: suma(V, p => suma(p.items, cantI)), cobrado: suma(PG, x => x.monto) };
  r.anticipos = suma(PG.filter(x => x.tipo === 'Anticipo'), x => x.monto);
  r.abonos = suma(PG.filter(x => x.tipo === 'Abono'), x => x.monto);
  r.liquidaciones = suma(PG.filter(x => x.tipo === 'Liquidación' || x.tipo === 'Pago completo'), x => x.monto);
  r.devoluciones = suma(PG.filter(x => x.monto < 0), x => x.monto);
  r.proveedor = suma(G.filter(g => g.cat === 'proveedor'), g => num(g.monto));
  r.gastos = suma(G.filter(g => g.cat !== 'proveedor'), g => num(g.monto));
  r.bruta = r.ventas - r.costo; r.neta = r.bruta - r.gastos;
  r.flujo = r.cobrado - r.gastos - r.proveedor;
  r.nReal = R.length; r.real = suma(R, p => totalP(p) - costoP(p)); r.ventasReal = suma(R, totalP);
  r.sinCosto = V.filter(p => p.items.some(i => num(i.precio) > 0 && !num(i.costo))).length;
  return r;
}
/* Cambio contra el periodo anterior; null si no hay con qué comparar */
const cambio = (v, ant) => ant > 0 ? (v - ant) / ant : null;

function porCobrar() {
  const act = S.pedidos.filter(p => activo(p) && saldoP(p) > 0), ent = S.pedidos.filter(p => p.estado === 'entregado' && saldoP(p) > 0);
  return { act, ent, total: suma(act, saldoP) + suma(ent, saldoP), activos: suma(act, saldoP), entregados: suma(ent, saldoP) };
}
/* Serie por día (hasta 45 días), semana (hasta 200) o mes */
function cortes(a, b) {
  const n = diff(a, b) + 1, L = [];
  if (n <= 45) for (let i = 0; i < n; i++) { const d = addD(a, i); L.push({ a: d, b: d, t: String(pd(d).getDate()), largo: may(fLarga(d)) }); }
  else if (n <= 200) for (let d = a; d <= b; d = addD(d, 7)) { const f = addD(d, 6) < b ? addD(d, 6) : b; L.push({ a: d, b: f, t: pd(d).getDate() + ' ' + MES[pd(d).getMonth()].slice(0, 3), largo: 'Del ' + fCorta(d) + ' al ' + fCorta(f) }); }
  else for (let d = a.slice(0, 7) + '-01'; d <= b; d = addM(d, 1)) { const f = addD(addM(d, 1), -1); L.push({ a: d < a ? a : d, b: f < b ? f : b, t: MES[pd(d).getMonth()].slice(0, 3), largo: may(MES[pd(d).getMonth()]) + ' ' + d.slice(0, 4) }); }
  return L;
}

/* ───── Productos vendidos ───── */
function vendidos(a, b) {
  const M = {};
  ventasEn(a, b).forEach(p => {
    const st = subtotalP(p) || 1, d = num(p.descuento);
    p.items.forEach(i => {
      const k = String(i.codigo || i.nombre || 'Sin código').toUpperCase(), x = M[k] = M[k] || { k, codigo: i.codigo, nombre: String(i.nombre || '').replace(/^\d+× /, ''), material: i.material, tipo: i.tipo, n: 0, ingreso: 0, costo: 0, conf: true };
      const pr = num(i.precio); x.n += cantI(i); x.ingreso += pr - d * pr / st; x.costo += num(i.costo); if (!i.costoConf) x.conf = false;
    });
  });
  return Object.values(M).map(x => { x.gan = x.ingreso - x.costo; x.margen = x.ingreso > 0 ? x.gan / x.ingreso : 0; return x; });
}
const agrupa = (L, f) => { const M = {}; L.forEach(x => { const k = f(x) || 'Otro', g = M[k] = M[k] || { k, n: 0, ingreso: 0, gan: 0 }; g.n += x.n; g.ingreso += x.ingreso; g.gan += x.gan; }); return Object.values(M).sort((a, b) => b.gan - a.gan); };

/* ───── Clientes ───── */
function creadoDe(c, peds) {
  const f = peds.map(p => p.creado).filter(esFecha).sort()[0];
  if (c.creado && f) return c.creado < f ? c.creado : f;
  if (c.creado || f) return c.creado || f;
  const t = parseInt(String(c.id || '').slice(0, 8), 36); // los ids de la app llevan la fecha adentro
  return t > 1.6e12 && t < Date.now() + 864e5 ? ymd(new Date(t)) : '';
}
function listaClientes() {
  const M = {}, dias = S.ajustes.avisos.diasSinCompra;
  S.clientes.forEach(c => { M[llaveCli(c.nombre)] = { c, P: [] }; });
  S.pedidos.forEach(p => { const k = llaveCli(p.cliente); if (!k) return; if (!M[k]) M[k] = { c: { id: '', nombre: p.cliente, tel: p.tel || '' }, P: [] }; M[k].P.push(p); });
  return Object.values(M).map(x => {
    const P = x.P, E = P.filter(p => p.estado === 'entregado');
    x.nombre = x.c.nombre; x.tel = x.c.tel || (P.find(p => p.tel) || {}).tel || '';
    x.ped = P.length; x.compras = E.length; x.comp = suma(E, totalP); x.debe = suma(P, saldoP);
    x.ultima = E.map(fechaVenta).sort().pop() || ''; x.creado = creadoDe(x.c, P);
    x.act = P.filter(activo).length; x.web = P.some(p => p.web || p.origen === 'Página web');
    x.frec = x.compras >= 3;
    x.nuevo = !!x.creado && diff(x.creado, hoy()) <= 30;
    x.seg = '';
    if (x.c.seg && x.c.seg <= hoy()) x.seg = x.c.segNota || 'Seguimiento agendado';
    else if (P.some(p => p.estado === 'entregado' && saldoP(p) > 0)) x.seg = 'Tiene una entrega sin liquidar';
    else if (P.some(p => activo(p) && vence(p) && vence(p) < hoy())) x.seg = 'Su apartado ya cumplió el mes';
    else if (x.compras && !x.act && !(x.c.seg > hoy()) && diff(x.ultima, hoy()) >= dias) x.seg = 'No compra desde hace ' + diff(x.ultima, hoy()) + ' días';
    return x;
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}
const clienteDe = n => listaClientes().find(x => llaveCli(x.nombre) === llaveCli(n));

/* ───── Agenda ───── */
const TIPOS_AG = { e: 'Entrega', a: 'Apartado cumple un mes', c: 'Compromiso con cliente', r: 'Recordatorio', p: 'Personal' };
function cosasDe(d) {
  const L = [];
  S.pedidos.forEach(p => {
    if (activo(p) && p.entrega.fecha === d) L.push({ k: 'e', oc: true, h: p.entrega.hora || '', t: p.cliente || 'Cliente', m: [resumenItems(p), (p.entrega.tipo === 'punto' ? 'Punto medio' : 'Domicilio') + (p.entrega.lugar ? ', ' + p.entrega.lugar : '')].join('. '), cobrar: saldoP(p), a: 'ver-pedido', id: p.id });
    if (activo(p) && vence(p) === d) L.push({ k: 'a', h: '', t: p.cliente || 'Cliente', m: 'Se cumple el mes del apartado. Si no liquida, se cobra al precio actual', cobrar: saldoP(p), a: 'ver-pedido', id: p.id });
  });
  S.eventos.forEach(e => { if (e.fecha === d) L.push({ k: { compromiso: 'c', personal: 'p' }[e.tipo] || 'r', oc: !e.noOcupa && !e.hecho, h: e.hora || '', hf: e.hora && e.fin || '', t: e.titulo, m: [e.cliente, e.nota].filter(Boolean).join('. '), a: 'ver-evento', id: e.id, hecho: e.hecho }); });
  S.clientes.forEach(c => { if (c.seg === d) L.push({ k: 'c', h: '', t: 'Dar seguimiento a ' + c.nombre, m: c.segNota || '', a: 'ver-cliente', id: c.nombre }); });
  return L.sort((x, y) => (x.h || '99').localeCompare(y.h || '99'));
}
function proximas(dias) { const L = []; for (let i = 0; i <= dias; i++) { const f = addD(hoy(), i); cosasDe(f).forEach(c => { if (!c.hecho) L.push(Object.assign(c, { f })); }); } return L; }
/* Día libre: sin entregas, compromisos, recordatorios ni pendientes personales por hacer.
   Los vencimientos de apartado y los seguimientos se muestran, pero no ocupan el día;
   tampoco lo que se marcó hecho o con "no me ocupa el día" (e.noOcupa). */
const diaLibre = d => !cosasDe(d).some(c => c.oc);
function diasLibres(dias) { const L = []; for (let i = 0; i < dias; i++) { const f = addD(hoy(), i); if (diaLibre(f)) L.push(f); } return L; }
const entregasPend = () => S.pedidos.filter(p => activo(p) && p.entrega.fecha).sort((a, b) => (a.entrega.fecha + (a.entrega.hora || '99')).localeCompare(b.entrega.fecha + (b.entrega.hora || '99')));

/* ───── Alertas: cada una sale de un dato real y lleva a donde se resuelve ───── */
function alertas() {
  const A = [], v = S.ajustes.avisos, h = hoy(), pon = (n, t, m, a, id) => A.push({ n, t, m, a, id });
  { const U = {}; S.pedidos.forEach(p => { if (p.cuponUso && p.estado !== 'cancelado') { if (U[p.cuponUso.cod]) pon(3, 'El código ' + p.cuponUso.cod + ' se usó dos veces', 'También en el pedido de ' + (U[p.cuponUso.cod].cliente || 'otro cliente') + '. Quítalo de uno', 'ver-pedido', p.id); else U[p.cuponUso.cod] = p; } }); }
  S.pedidos.filter(activo).forEach(p => {
    const nom = p.cliente || 'Sin nombre', f = p.entrega.fecha, ve = vence(p), et = etapa(p);
    if (v.web && p.nuevo) pon(2, 'Pedido nuevo de ' + nom, resumenItems(p) + ', ' + $$(totalP(p)) + (p.ref && typeof nomRef === 'function' ? '. Llegó por el enlace de ' + nomRef(p) : ''), 'ver-pedido', p.id);
    if (v.entregas && f) { const n = diff(h, f); if (n < 0) pon(3, 'Entrega atrasada: ' + nom, 'Era ' + fLarga(f), 'ver-pedido', p.id); else if (n <= v.diasEntrega && !['recibido', 'listo'].includes(et)) pon(2, 'Se entrega ' + fCorta(f).toLowerCase() + ' y no está lista: ' + nom, 'Estado: ' + nomEtapa(et), 'ver-pedido', p.id); }
    if (v.apartados && ve) { const n = diff(h, ve); if (n < 0) pon(3, 'Apartado vencido: ' + nom, 'Cumplió el mes hace ' + plural(-n, 'día', 'días') + '. Debe ' + $$(saldoP(p)), 'ver-pedido', p.id); else if (n <= v.diasApartado) pon(1, 'Apartado por vencer: ' + nom, (n ? 'En ' + plural(n, 'día', 'días') : 'Hoy') + '. Debe ' + $$(saldoP(p)), 'ver-pedido', p.id); }
    if (v.proveedor && !['recibido', 'listo'].includes(et)) p.items.forEach(i => { if (dispDe(i.codigo).k === 'agotado' || dispDe(i.codigo).k === 'no') pon(3, 'Pieza no disponible: ' + i.codigo, 'La pidió ' + nom + ' y el proveedor no la tiene', 'ver-pedido', p.id); });
  });
  if (v.cobros) porCobrar().ent.forEach(p => pon(2, 'Entregado sin liquidar: ' + (p.cliente || ''), 'Debe ' + $$(saldoP(p)), 'ver-pedido', p.id));
  if (v.seguimiento) S.clientes.forEach(c => { if (c.seg && c.seg <= h) pon(1, 'Dar seguimiento a ' + c.nombre, c.segNota || 'Lo agendaste para ' + fCorta(c.seg).toLowerCase(), 'ver-cliente', c.nombre); });
  { const n = gruposRepetidos().length; if (n) pon(1, n === 1 ? 'Un teléfono está en varios clientes' : n + ' teléfonos están en varios clientes', 'Únelos para no tener clientes repetidos', 'repetidos'); }
  if (typeof alertasPartners === 'function') alertasPartners(pon);
  if (v.respaldo && !DEMO && S.pedidos.length) { const u = S.respaldo, n = u ? diff(u, h) : 999; if (n > 14) pon(1, 'Haz un respaldo', u ? 'El último fue ' + fCorta(u).toLowerCase() : 'Aún no guardas ninguno desde esta versión', 'ir', 'config'); }
  return A.sort((a, b) => b.n - a.n);
}

/* ───── Movimientos recientes ───── */
function actividad(n) {
  const L = [];
  S.pedidos.forEach(p => {
    const id = p.id, c = p.cliente || 'Sin nombre';
    if (p.creado) L.push({ f: p.creado, o: 0, t: (p.web ? 'Pedido de la página: ' : 'Pedido registrado: ') + c, v: $$(totalP(p)), id });
    pagosDe(p).forEach(x => L.push({ f: x.fecha, o: 1, t: x.tipo + ' de ' + c, v: (x.monto >= 0 ? '+' : '') + $$(x.monto), id }));
    if (p.estado === 'entregado') L.push({ f: fechaVenta(p), o: 2, t: 'Entregado a ' + c, v: '', id });
  });
  S.gastos.forEach(g => L.push({ f: g.fecha, o: 1, t: nomCat(g.cat) + (g.nota ? ': ' + g.nota : ''), v: '−' + $$(g.monto), g: g.id }));
  return L.filter(x => x.f && x.f <= hoy()).sort((a, b) => b.f.localeCompare(a.f) || b.o - a.o).slice(0, n);
}
