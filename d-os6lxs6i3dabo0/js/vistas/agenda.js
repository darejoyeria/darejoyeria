/* Agenda: mes, semana y día */
'use strict';
let ag = { v: 'mes', d: hoy() };
const filaCosa = (c, conF) => '<button type="button" class="cosa ' + c.k + (c.hecho ? ' hecho' : '') + '" data-a="' + c.a + '" data-id="' + esc(c.id) + '"><span class="ch">' + (conF ? fCorta(c.f) + '<br>' : '') + (c.h ? hora(c.h) : conF ? '' : 'Sin hora') + '</span><span class="fm"><small>' + TIPOS_AG[c.k] + '</small><b>' + esc(c.t) + '</b>' + (c.m ? '<small>' + esc(c.m) + '</small>' : '') + '</span>' + (c.cobrar ? '<span class="fd"><b>' + $$(c.cobrar) + '</b><small>cobrar</small></span>' : '') + '</button>';
function vAgenda() {
  const d = pd(ag.d), P = periodo('semana', ag.d), t = ag.v === 'mes' ? may(MES[d.getMonth()]) + ' ' + d.getFullYear() : ag.v === 'semana' ? P.t : may(fLarga(ag.d));
  let o = '<div class="tit"><h1>Agenda</h1><div>' + btn('nuevo-evento', 'Recordatorio', ag.d) + btn('nuevo-pedido', 'Entrega', ag.d, 'pri') + '</div></div><div class="agbar"><div class="paso"><button class="ib" data-a="ag-mueve" data-id="-1" aria-label="Anterior">' + ico('izq') + '</button><button class="ib" data-a="ag-mueve" data-id="1" aria-label="Siguiente">' + ico('der') + '</button><h2>' + t + '</h2>' + (ag.d !== hoy() ? btn('ag-hoy', 'Ir a hoy', null, 'link') : '') + '</div>' + seg('ag-v', [['mes', 'Mes'], ['semana', 'Semana'], ['dia', 'Día']], ag.v) + '</div><div class="agcols"><section class="card sinp">';
  if (ag.v === 'mes') {
    const ini = ag.d.slice(0, 7) + '-01', off = (pd(ini).getDay() + 6) % 7, n = Math.ceil((off + pd(addD(addM(ini, 1), -1)).getDate()) / 7) * 7;
    o += '<div class="cal">' + ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(x => '<span class="w">' + x + '</span>').join('');
    for (let i = 0; i < n; i++) { const f = addD(ini, i - off), C = cosasDe(f); o += '<button type="button" data-a="ag-dia" data-id="' + f + '" class="' + (f.slice(0, 7) !== ag.d.slice(0, 7) ? 'fuera ' : '') + (f === hoy() ? 'hoy ' : '') + '" aria-pressed="' + (f === ag.d) + '" aria-label="' + fLarga(f) + ', ' + plural(C.length, 'actividad', 'actividades') + '"><b>' + pd(f).getDate() + '</b>' + C.slice(0, 3).map(c => '<i class="' + c.k + (c.hecho ? ' hecho' : '') + '">' + esc(c.t) + '</i>').join('') + (C.length > 3 ? '<em>+' + (C.length - 3) + '</em>' : '') + '</button>'; }
    o += '</div>';
  } else if (ag.v === 'semana') {
    o += '<div class="semana">'; for (let i = 0; i < 7; i++) { const f = addD(P.a, i), C = cosasDe(f); o += '<div class="' + (f === hoy() ? 'hoy' : '') + '"><button type="button" class="sd" data-a="ag-abre" data-id="' + f + '">' + may(DIA[pd(f).getDay()].slice(0, 3)) + ' <b>' + pd(f).getDate() + '</b></button>' + (C.length ? C.map(c => filaCosa(c)).join('') : '<p class="gris">Libre</p>') + '</div>'; } o += '</div>';
  } else { const C = cosasDe(ag.d); o += '<div class="dia">' + (C.length ? C.map(c => filaCosa(c)).join('') : vacio('Día libre', 'No hay entregas ni recordatorios.')) + '</div>'; }
  o += '<div class="leyag">' + Object.keys(TIPOS_AG).map(k => '<span><i class="' + k + '"></i>' + TIPOS_AG[k] + '</span>').join('') + '</div></section><aside>';
  if (ag.v === 'mes') { const C = cosasDe(ag.d); o += '<section class="card"><h2>' + may(fLarga(ag.d)) + '</h2>' + (C.length ? C.map(c => filaCosa(c)).join('') : '<p class="gris">Día libre.</p>') + '</section>'; }
  const at = entregasPend().filter(p => p.entrega.fecha < hoy()), X = proximas(7).filter(c => ag.v !== 'mes' || c.f !== ag.d), li = porCobrar().ent;
  if (at.length) o += '<section class="card"><h2>Entregas atrasadas <em>' + at.length + '</em></h2>' + at.map(filaEntrega).join('') + '</section>';
  o += '<section class="card"><h2>Próximos 7 días <em>' + X.length + '</em></h2>' + (X.length ? X.slice(0, 8).map(c => filaCosa(c, true)).join('') : '<p class="gris">Nada agendado.</p>') + '</section>';
  if (li.length) o += '<section class="card"><h2>Liquidaciones pendientes</h2>' + li.map(p => '<button type="button" class="fila" data-a="ver-pedido" data-id="' + esc(p.id) + '"><span class="fm"><b>' + esc(p.cliente) + '</b><small>Entregado ' + fCorta(fechaVenta(p)).toLowerCase() + '</small></span><span class="fd"><b>' + $$(saldoP(p)) + '</b></span></button>').join('') + '</section>';
  return o + '</aside></div>';
}
ACC['ag-v'] = (t, id) => { ag.v = id; render(); };
ACC['ag-mueve'] = (t, id) => { ag.d = ag.v === 'mes' ? addM(ag.d, +id) : addD(ag.d, id * (ag.v === 'semana' ? 7 : 1)); render(); };
ACC['ag-hoy'] = () => { ag.d = hoy(); render(); };
ACC['ag-dia'] = (t, id) => { ag.d = id; render(); };
ACC['ag-abre'] = (t, id) => { ag = { v: 'dia', d: id }; render(); };

function verEvento(id, pre) {
  const e = id ? S.eventos.find(x => x.id === id) : null, x = e || Object.assign({ titulo: '', fecha: hoy(), hora: '', nota: '', tipo: 'recordatorio', cliente: '' }, pre);
  abrir(hd(e ? 'Actividad' : 'Nueva actividad') + '<form class="cuerpo" id="form-evt" data-id="' + esc(id || '') + '">' + campo('Tipo', '<select id="e-k">' + opciones([['recordatorio', 'Recordatorio'], ['compromiso', 'Compromiso con cliente']], x.tipo || 'recordatorio') + '</select>') + campo('Qué', '<input id="e-t" required value="' + esc(x.titulo) + '" placeholder="Ej. Revisar piezas nuevas">') + campo('Cliente', '<input id="e-c" list="dl-cli2" value="' + esc(x.cliente || '') + '" placeholder="Opcional"><datalist id="dl-cli2">' + listaClientes().map(c => '<option value="' + esc(c.nombre) + '">').join('') + '</datalist>') + '<div class="dos">' + campo('Fecha', '<input id="e-f" type="date" required value="' + esc(x.fecha) + '">') + campo('Hora', '<input id="e-h" type="time" value="' + esc(x.hora || '') + '">') + '</div>' + campo('Nota', '<textarea id="e-n">' + esc(x.nota || '') + '</textarea>') + (e ? '' : campo('Repetir', '<select id="e-r">' + opciones([['', 'No se repite'], ['7', 'Cada semana (8 semanas)'], ['m', 'Cada mes (6 meses)']], '') + '</select>')) + '<div class="pie">' + (e ? btn('evt-hecho', e.hecho ? 'Marcar pendiente' : 'Marcar hecho', id) : '') + '<button class="btn pri">Guardar</button></div>' + (e ? '<div class="botones">' + btn('ics-evento', 'Agregar a mi calendario', id) + btn('evt-borrar', 'Borrar', id, 'peli') + '</div>' : '') + '</form>');
}
function guardaEvento(f) {
  const id = f.dataset.id, ti = $('#e-t').value.trim(); if (!ti) { toast('Escribe de qué se trata'); return; }
  const x = { titulo: ti, fecha: $('#e-f').value || hoy(), hora: $('#e-h').value, nota: $('#e-n').value, tipo: $('#e-k').value, cliente: $('#e-c').value.trim() };
  if (id) toca(Object.assign(S.eventos.find(e => e.id === id), x));
  else { const r = $('#e-r').value; for (let i = 0; i < (r === '7' ? 8 : r === 'm' ? 6 : 1); i++) S.eventos.push(toca(Object.assign({ id: uid(), hecho: false }, x, { fecha: r === '7' ? addD(x.fecha, 7 * i) : r === 'm' ? addM(x.fecha, i) : x.fecha }))); }
  if (save()) { cerrar(); render(); toast('Actividad guardada'); }
}
ACC['ver-evento'] = (t, id) => verEvento(id);
ACC['nuevo-evento'] = (t, id) => verEvento(null, Object.assign({ fecha: id || hoy() }, t && t.dataset.cli ? { cliente: t.dataset.cli, tipo: 'compromiso' } : {}));
ACC['evt-hecho'] = (t, id) => { const e = S.eventos.find(x => x.id === id); e.hecho = !e.hecho; toca(e); save(); cerrar(); render(); toast(e.hecho ? 'Hecho' : 'Pendiente otra vez'); };
ACC['evt-borrar'] = async (t, id) => { if (!await dialogo({ titulo: '¿Borrar esta actividad?', ok: 'Borrar', peligro: true })) return; borraDe('eventos', id); save(); cerrar(); render(); toast('Actividad borrada'); };
ACC['ics-evento'] = (t, id) => icsAbre(icsEvento(S.eventos.find(x => x.id === id)), 'recordatorio.ics');
