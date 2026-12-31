/* Arranque, navegación, buscador global y eventos */
'use strict';
const VISTAS = { inicio: ['Inicio', vInicio], pedidos: ['Pedidos', vPedidos], agenda: ['Agenda', vAgenda], clientes: ['Clientes', vClientes], productos: ['Productos', vProductos], finanzas: ['Finanzas', vFinanzas], partners: ['Partners', vPartners], web: ['Página web', vWeb], config: ['Configuración', vConfig] };
const ABAJO = ['inicio', 'pedidos', 'agenda', 'clientes'];
/* Enlace de un solo uso para crear la contraseña de Partners: se lee y se quita de la barra de direcciones */
{ const m = /^#activar-partners=([0-9a-f]{48})$/.exec(location.hash); if (m) { paToken = m[1]; history.replaceState(null, '', '#partners'); } }
let vista = VISTAS[location.hash.slice(1)] ? location.hash.slice(1) : 'inicio', pintada = '';

function render() {
  const f = document.activeElement, fid = f && f.id && $('#vista').contains(f) ? f.id : '', sel = fid && f.type !== 'date' && f.type !== 'number' ? f.selectionStart : null, sc = {}; $all('#vista .seg').forEach((s, i) => { sc[i] = s.scrollLeft; });
  const n = alertas().length, nav = k => '<button type="button" data-a="ir" data-id="' + k + '"' + (vista === k ? ' aria-current="page"' : '') + '>' + ico(k) + '<span>' + VISTAS[k][0] + '</span>' + (k === 'inicio' && n ? '<em>' + n + '</em>' : '') + '</button>';
  $('#lado-nav').innerHTML = Object.keys(VISTAS).map(nav).join('');
  $('#abajo').innerHTML = ABAJO.map(nav).join('') + '<button type="button" data-a="menu"' + (ABAJO.includes(vista) ? '' : ' aria-current="page"') + '>' + ico('mas') + '<span>Más</span></button>';
  const v = $('#vista'); v.innerHTML = VISTAS[vista][1](); v.dataset.v = vista; document.title = VISTAS[vista][0] + ' | Daré Dueño';
  if (pintada === vista) $all('#vista .seg').forEach((s, i) => { s.scrollLeft = sc[i] || 0; });
  pintada = vista; if (fid) { const x = document.getElementById(fid); if (x) { x.focus({ preventScroll: true }); try { if (sel != null) x.setSelectionRange(sel, sel); } catch (e) {} } }
  if (vista === 'config') despuesConfig();
  dibujaTodo(v); fotos(v); pintaEstado(); if (hojaRe && !draft) { const p = $('#panel'), y = p.scrollTop; hojaRe(); p.scrollTop = y; }
  if (!DEMO && S.ajustes.avisos.icono && navigator.setAppBadge) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}
async function ir(k) { if (!VISTAS[k]) return; if ($('#hoja').classList.contains('on') && !await pideCerrar()) return; vista = k; if (location.hash !== '#' + k) history.pushState(null, '', '#' + k); render(); window.scrollTo(0, 0); }
ACC.ir = (t, id) => ir(id);
ACC.cerrar = () => pideCerrar();
ACC.menu = () => abrir(hd('Más') + '<div class="cuerpo menu">' + Object.keys(VISTAS).filter(k => !ABAJO.includes(k)).map(k => '<button type="button" data-a="ir" data-id="' + k + '">' + ico(k) + '<b>' + VISTAS[k][0] + '</b></button>').join('') + '<span data-estado class="estado"></span></div>') || pintaEstado();
ACC.nuevo = () => abrir(hd('Registrar') + '<div class="cuerpo menu">' + [['nuevo-pedido', 'pedidos', 'Pedido', 'Con anticipo o por entregar'], ['nueva-venta', 'ok', 'Venta', 'Ya entregada y cobrada'], ['nuevo-pago', 'pago', 'Pago', 'De un cliente que debe'], ['nuevo-gasto', 'finanzas', 'Gasto', 'Publicidad, empaques, envíos'], ['nuevo-cliente', 'clientes', 'Cliente', ''], ['nuevo-evento', 'agenda', 'Recordatorio o cita', 'De la joyería'], ['nuevo-personal', 'agenda', 'Pendiente personal', 'Tus cosas del día a día']].map(x => '<button type="button" data-a="' + x[0] + '">' + ico(x[1]) + '<span><b>' + x[2] + '</b><small>' + x[3] + '</small></span></button>').join('') + '</div>');

/* ───── Buscador global ───── */
ACC.buscar = () => { abrir(hd('Buscar') + '<div class="cuerpo"><input type="search" id="bus" placeholder="Cliente, teléfono, código, pieza o nota" aria-label="Buscar en toda la app" autocomplete="off"><div id="bus-r"><p class="gris">Busca en pedidos, clientes, productos, agenda y gastos.</p></div></div>'); $('#bus').focus(); };
function buscaTodo(q) {
  if (q.trim().length < 2) return '<p class="gris">Escribe al menos dos letras.</p>';
  const f = (a, id, t, m, v) => '<button type="button" class="fila" data-a="' + a + '" data-id="' + esc(id) + '"><span class="fm"><b>' + esc(t) + '</b><small>' + esc(m) + '</small></span><span class="fd"><b>' + (v || '') + '</b></span></button>';
  const G = [['Clientes', listaClientes().filter(x => coincide([x.nombre, x.tel, x.c.notas, x.c.pref].join(' '), q)).map(x => f('ver-cliente', x.nombre, x.nombre, x.tel || 'Sin teléfono', x.debe ? 'Debe ' + $$(x.debe) : ''))],
    ['Pedidos', S.pedidos.filter(p => coincide([p.cliente, p.tel, p.notas, p.items.map(i => i.codigo + ' ' + i.nombre).join(' ')].join(' '), q)).sort((a, b) => (b.creado || '').localeCompare(a.creado || '')).map(p => f('ver-pedido', p.id, p.cliente, nomEtapa(etapa(p)) + ', ' + resumenItems(p), $$(totalP(p))))],
    ['Productos', buscaPiezas(q, 6).map(c => f('ver-pieza', c, IDX[c].p.nombre, c, $$(precioV(IDX[c].p, IDX[c].v))))],
    ['Agenda', S.eventos.filter(e => coincide([e.titulo, e.nota, e.cliente].join(' '), q)).map(e => f('ver-evento', e.id, e.titulo, fCorta(e.fecha)))],
    ['Gastos', S.gastos.filter(g => coincide([g.nota, nomCat(g.cat)].join(' '), q)).map(g => f('ver-gasto', g.id, g.nota || nomCat(g.cat), fCorta(g.fecha), $$(g.monto)))]].filter(g => g[1].length);
  return G.map(g => '<h3>' + g[0] + '</h3>' + g[1].slice(0, 6).join('') + (g[1].length > 6 ? '<p class="gris">y ' + (g[1].length - 6) + ' más. Escribe algo más preciso.</p>' : '')).join('') || vacio('Nada coincide con “' + esc(q) + '”');
}

/* ───── Eventos ───── */
document.addEventListener('click', e => {
  const pon = e.target.closest('[data-pon]'); if (pon) { const m = pon.closest('form').querySelector('[name=m]'); m.value = pon.dataset.pon; m.focus(); return; }
  const t = e.target.closest('[data-a]'); if (!t || e.target.closest('a[href]')) return;
  const f = ACC[t.dataset.a]; if (f) f(t, t.dataset.id == null ? null : t.dataset.id);
});
document.addEventListener('keydown', e => {
  if ($('#lock').classList.contains('on') || $('#dialogo').classList.contains('on')) return;
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('tr[data-a],div[data-a]')) { e.preventDefault(); e.target.click(); }
  if (e.key === 'Escape' && $('#hoja').classList.contains('on')) pideCerrar();
  if (e.key === 'Tab' && $('#hoja').classList.contains('on')) atrapa(e, $('#panel'));
  if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); if (!draft) ACC.buscar(); }
});
$('#hoja').addEventListener('click', e => { if (e.target === e.currentTarget) pideCerrar(); });
const luego = (f, ms) => { let t; return x => { clearTimeout(t); t = setTimeout(() => f(x), ms); }; };
const pintaLista = luego(k => { const [a, b] = { p: ['#ped-lista', listaPedidos], c: ['#cli-lista', listaCli], k: ['#cat-lista', listaCat] }[k], x = $(a); if (x) { x.innerHTML = b(); fotos(x); } }, 160);
const pintaVentasP = luego(() => { if (vista === 'partners') render(); }, 220);
const pintaBus = luego(q => { const x = $('#bus-r'); if (x) x.innerHTML = buscaTodo(q); }, 160);
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'pa-q') { paF.q = t.value; pintaVentasP(); } else if (t.id === 'ped-q') { pedF.q = t.value; pedF.n = 40; pintaLista('p'); } else if (t.id === 'cli-q') { cliF.q = t.value; pintaLista('c'); } else if (t.id === 'cat-q') { catF.q = t.value; catF.n = 40; pintaLista('k'); }
  else if (t.id === 'bus') pintaBus(t.value); else if (t.closest('#form-ped')) inputForm(t); else if (t.closest('#form-cli')) t.closest('form').dataset.sucio = 1;
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'p-etapa') ponEtapa(d.id, t.value); else if (t.id === 'e-k') { const per = t.value === 'personal'; $('#e-cli').hidden = t.value !== 'compromiso'; $('#e-t').placeholder = per ? 'Ej. Cita con el dentista' : 'Ej. Revisar piezas nuevas'; } else if (t.id === 'e-h' || t.id === 'e-z') $('#e-hn').textContent = notaHoras($('#e-h').value, $('#e-z').value); else if (t.id === 'cli-o') { cliF.o = t.value; render(); } else if (t.id === 'cat-tipo') { catF.tipo = t.value; catF.n = 40; render(); }
  else if (t.id === 'fin-a' || t.id === 'fin-b') { if (t.value) { finF[t.id === 'fin-a' ? 'a' : 'b'] = t.value; render(); } } else if (t.id === 'g-c') $('#g-nota').hidden = t.value !== 'proveedor';
  else if (t.id === 'a-lt') { const c = leeCandado(); if (c) { c.min = +t.value; guardaCandado(c); toast('Guardado'); } }
  else if (t.id === 'imp') { const f = t.files[0]; t.value = ''; if (f) importa(f); }
  else if (d.av) { S.ajustes.avisos[d.av] = t.type === 'checkbox' ? t.checked : Math.max(0, Math.min(365, Math.round(num(t.value)))); if (d.av === 'icono') { if (t.checked && window.Notification && Notification.requestPermission) Notification.requestPermission(); if (!t.checked && navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {}); } save(); toast('Guardado'); render(); }
});
document.addEventListener('submit', e => {
  const f = e.target; if (f.closest('#dialogo')) return; e.preventDefault();
  if (f.id === 'form-pa') paEntra(f); else if (f.id === 'form-niv') guardaNiv(f); else if (f.id === 'form-pag') guardaReglas(f);
  else if (f.id === 'form-ped') guardaForm(); else if (f.id === 'form-cli') guardaCli(f); else if (f.id === 'form-evt') guardaEvento(f); else if (f.id === 'form-gasto') guardaGasto(f);
  else if (f.id === 'form-link') { const u = $('#a-web').value.trim(); if (u && !URLOK.test(u)) return toast('Ese no parece el link de tu hoja'); S.ajustes.webUrl = u; SY.sinSoporte = false; SY.error = ''; save(); toast(u ? 'Link guardado' : 'Hoja desconectada'); render(); if (u) { sincWeb(true); sincDatos(); } }
  else if (f.id === 'form-cupon') guardaCfgCupon();
  else if (f.id === 'form-costos') { const v = ['a-pc', 'a-mp', 'a-mo', 'a-mb'].map(i => num($('#' + i).value)); if (v.some(x => !(x > 0))) return toast('Todos los valores deben ser mayores a cero'); [S.ajustes.pCosto, S.ajustes.mPlata, S.ajustes.mOro, S.ajustes.mBroq] = v; S.ajustes.u = Date.now(); save(); toast('Cálculo guardado'); render(); }
});
window.addEventListener('popstate', () => { const k = location.hash.slice(1) || 'inicio'; if (!VISTAS[k] || k === vista) return; if (draft && cambioDraft()) { history.pushState(null, '', '#' + vista); pideCerrar(); return; } if ($('#hoja').classList.contains('on')) cerrar(); vista = k; render(); });
/* Otra pestaña abierta guardó: se mezcla en vez de encimar */
window.addEventListener('storage', e => { if (e.key !== KEY || !e.newValue) return; try { const o = normaliza(JSON.parse(e.newValue)); aplicaPaquete(mezcla(paquete(S), paquete(o))); if (!draft) render(); } catch (x) {} });

let oculto = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) { oculto = Date.now(); guardaBorrador(); candadoSalio(); } else { candadoRegresa(); if (Date.now() - oculto > 6e5) cargarCat(); sincWeb(); sincDatos().then(() => paSinc()); if (!$('#hoja').classList.contains('on')) render(); } });
window.addEventListener('online', () => { cargarCat(); sincWeb(); sincDatos(); toast('De vuelta en línea'); });
window.addEventListener('offline', () => { pintaEstado(); toast('Sin internet. Todo sigue funcionando aquí'); });

/* ───── Arranque ───── */
(async function () {
  if (leeCandado()) pedirPin('entrar');
  if (DEMO) { document.body.classList.add('demo'); await cargarCat(); if (!S.pedidos.length && !S.clientes.length) creaDemo(); }
  else ajusteCostoV1();
  render(); fotoDiaria();
  if (!DEMO) {
    cargarCat(); sincWeb().then(() => sincDatos()).then(() => paSinc()); cargarStats().then(ok => { if (ok && vista !== 'config' && !$('#hoja').classList.contains('on')) render(); }).catch(() => {});
    setInterval(() => { if (!document.hidden) { sincWeb(); sincDatos().then(() => paSinc()); } }, 120000);
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
