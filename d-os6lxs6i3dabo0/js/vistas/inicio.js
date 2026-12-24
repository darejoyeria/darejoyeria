/* Inicio: centro de control */
'use strict';
const ORO = '#B07D2B', ORO_O = '#D9B877', GRIS_O = '#8F877B', AZUL = '#2F6EA5', GRIS = '#C9BFAF';

/* Acumulado día por día del mes contra el mes anterior: responde "¿voy arriba o abajo?" */
function graficaMes(alto) {
  const P = periodo('mes', hoy()), ini = P.a, ant = addM(ini, -1), dA = pd(P.b).getDate(), dB = pd(addD(ini, -1)).getDate(), n = Math.max(dA, dB), hD = pd(hoy()).getDate();
  const ac = (a, tope, max) => { let s = 0; return Array.from({ length: n }, (_, i) => { if (i >= max || i >= tope) return null; const d = addD(a, i); s += suma(ventasEn(d, d), totalP); return s; }); };
  return grafica({ tipo: 'lineas', oscuro: true, alto: alto || 190, titulo: 'Ventas acumuladas del mes', cortes: Array.from({ length: n }, (_, i) => ({ t: String(i + 1), largo: 'Día ' + (i + 1) })),
    series: [{ n: may(MES[pd(ant).getMonth()]), c: GRIS_O, v: ac(ant, dB, n), tenue: true }, { n: may(MES[pd(ini).getMonth()]), c: ORO_O, v: ac(ini, dA, hD) }] });
}
/* Lectura del mes en frases, solo con cifras que existen */
function lectura() {
  const P = periodo('mes', hoy()), A = resumen(P.a, P.b), B = resumen(P.pa, P.pb), L = [], c = cambio(A.ventas, B.ventas);
  if (c != null) L.push(Math.abs(c) < .03 ? 'Vas igual que en ' + nomAnterior(P) + '.' : 'Vendes ' + pct(Math.abs(c)) + (c > 0 ? ' más' : ' menos') + ' que en ' + nomAnterior(P) + '.');
  else if (A.ventas) L.push('No hay ventas en ' + nomAnterior(P) + ' para comparar.');
  const V = vendidos(P.a, P.b).filter(x => x.gan > 0).sort((a, b) => b.gan - a.gan)[0];
  if (V) L.push('Lo que más te ha dejado: ' + V.nombre + ' (' + $$(V.gan) + ').');
  return L;
}
const filaAlerta = a => '<button type="button" class="alerta n' + a.n + '" data-a="' + a.a + '" data-id="' + esc(a.id) + '">' + ico('alerta') + '<span><b>' + esc(a.t) + '</b><small>' + esc(a.m) + '</small></span></button>';
const fechaTile = f => { const d = pd(f), n = diff(hoy(), f); return '<span class="ftile' + (n < 0 ? ' tarde' : n === 0 ? ' hoy' : '') + '"><b>' + d.getDate() + '</b>' + MES[d.getMonth()].slice(0, 3) + '</span>'; };
function filaEntrega(p) {
  return '<button type="button" class="fila" data-a="ver-pedido" data-id="' + esc(p.id) + '">' + fechaTile(p.entrega.fecha) + '<span class="fm"><b>' + esc(p.cliente || 'Sin nombre') + '</b><small>' + esc([p.entrega.hora ? hora(p.entrega.hora) : fCorta(p.entrega.fecha), p.entrega.lugar || (p.entrega.tipo === 'punto' ? 'Punto medio' : 'Domicilio')].join(', ')) + '</small></span><span class="fd">' + (saldoP(p) ? '<b>' + $$(saldoP(p)) + '</b><small>por cobrar</small>' : '<small>Pagado</small>') + '</span></button>';
}
function vInicio() {
  const h = hoy(), P = periodo('mes', h), M = resumen(P.a, P.b), B = resumen(P.pa, P.pb), D = resumen(h, h), C = porCobrar(), A = alertas(), act = S.pedidos.filter(activo);
  const cli = listaClientes(), nue = cli.filter(x => x.creado >= P.a).length, web = S.pedidos.filter(p => (p.web || p.origen === 'Página web') && p.estado !== 'cancelado' && enRango(p.creado, P.a, P.b));
  const nuevos = act.filter(p => p.nuevo).length, ent = entregasPend(), st = leeStats(), mes = MES[pd(h).getMonth()];
  const libre = diasLibres(14)[0];
  let o = '<div class="saludo"><div><h1 id="hola">Hola, David</h1><p>' + may(fLarga(h)) + (libre ? '</p><p>' + btn('ag-ver', libre === h ? 'Hoy tienes el día libre' : 'Próximo día libre: ' + fLarga(libre), libre, 'link') : '') + '</p></div><div class="rapidos">' + btn('nueva-venta', 'Venta') + btn('nuevo-pedido', 'Pedido') + btn('nuevo-pago', 'Pago') + btn('nuevo-cliente', 'Cliente') + '</div></div>';
  if (!S.pedidos.length && !S.clientes.length) o += '<section class="card">' + vacio('Aquí verás tu negocio de un vistazo', 'Registra tu primer pedido o conecta tu hoja para traer lo que ya tienes en otro aparato.', btn('nuevo-pedido', 'Registrar pedido', null, 'pri') + btn('ir', 'Conectar mi hoja', 'config')) + '</section>';
  o += '<div class="tablero"><section class="heroe"><div class="hv"><div><h2>Vendido en ' + mes + '</h2><div class="cifra">' + $$(M.ventas) + '</div><p>' + (lectura().join(' ') || 'Una venta cuenta cuando marcas el pedido como entregado.') + '</p></div>' + (M.ventas || B.ventas ? leyenda([{ n: may(mes), c: ORO_O }, { n: may(MES[pd(addM(P.a, -1)).getMonth()]), c: GRIS_O }]) : '') + '</div>' + graficaMes() +
    '<div class="tira">' + dato('Hoy', $$(D.ventas), plural(D.V.length, 'venta', 'ventas'), ['ir', 'finanzas']) + dato('Dinero cobrado', $$(M.cobrado), 'este mes', ['fin-ver', 'cobrado']) + dato('Por cobrar', $$(C.total), plural(C.act.length + C.ent.length, 'pedido', 'pedidos'), ['fin-ver', 'deben']) + dato('Ganancia estimada', $$(M.neta), M.gastos ? 'ya sin gastos' : 'sin gastos registrados', ['ir', 'finanzas']) + '</div></section>';
  o += '<section class="card atender"><h2>Qué atender' + (A.length ? ' <em>' + A.length + '</em>' : '') + '</h2>' + (A.length ? A.slice(0, 5).map(filaAlerta).join('') + (A.length > 5 ? btn('ver-alertas', 'Ver las ' + A.length, null, 'link') : '') : vacio('Todo en orden', 'No hay entregas, apartados ni cobros que urjan.')) + '</section></div>';
  const cu = {}; act.forEach(p => { const e = etapa(p); cu[e] = (cu[e] || 0) + 1; });
  o += '<section class="card"><h2>Pedidos en curso <em>' + act.length + '</em>' + btn('ir', 'Ver todos', 'pedidos', 'link') + '</h2><div class="tubo">' + ETAPAS.slice(0, 8).map(e => '<button type="button" data-a="ped-etapa" data-id="' + e[0] + '" class="' + (cu[e[0]] ? 'con ' : '') + TONO[e[0]] + '"><b>' + (cu[e[0]] || 0) + '</b><span>' + e[1] + '</span></button>').join('') + '</div></section>';
  o += '<div class="cols3"><section class="card"><h2>Próximas entregas' + btn('ir', 'Agenda', 'agenda', 'link') + '</h2>' + (ent.length ? ent.slice(0, 5).map(filaEntrega).join('') : vacio('Sin entregas con fecha', 'Ponle fecha de entrega a tus pedidos para verlas aquí.')) + '</section>';
  o += '<section class="card"><h2>Actividad reciente</h2>' + (actividad(6).map(x => '<button type="button" class="fila mini" data-a="' + (x.id ? 'ver-pedido' : 'ver-gasto') + '" data-id="' + esc(x.id || x.g) + '"><span class="fm"><b>' + esc(x.t) + '</b><small>' + fCorta(x.f) + '</small></span><span class="fd"><b>' + x.v + '</b></span></button>').join('') || vacio('Aún no hay movimientos')) + '</section>';
  o += '<section class="card"><h2>Este mes</h2><div class="lista-datos">' + dato('Pedidos nuevos sin atender', nuevos, '', ['ped-etapa', 'nuevo']) + dato('Pedidos por terminar', act.length, '', ['ir', 'pedidos']) + dato('Clientes nuevos', nue, '', ['cli-filtro', 'nuevos']) + dato('Pedidos de la página', web.length, web.length ? $$(suma(web, totalP)) + ' en total' : '', ['ir', 'web']) + dato('Visitas a la página, 7 días', st && st.d7 != null ? st.d7 : 'Sin dato', st ? (st.ejemplo ? 'cifra de ejemplo' : 'leído ' + cuando(st.leido)) : DEMO ? 'no disponible en la demo' : 'se lee de tu hoja', ['ir', 'web']) + '</div></section></div>';
  return o;
}
ACC['ver-alertas'] = () => { const A = alertas(); abrir(hd('Qué atender') + '<div class="cuerpo">' + A.map(filaAlerta).join('') + '</div>', ACC['ver-alertas']); };
/* Atajo heredado: 3 toques en "Hola, David" abren las visitas */
let toques = 0, toqueT = 0;
document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('#hola')) return; const n = Date.now(); toques = n - toqueT < 700 ? toques + 1 : 1; toqueT = n; if (toques >= 3) { toques = 0; ir('web'); } });
