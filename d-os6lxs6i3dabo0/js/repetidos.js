/* Clientes repetidos: mismo teléfono, un solo cliente.
   · En esta app un cliente ES su nombre: pedidos, citas y cupones lo buscan por ahí. Unir es dejarles el mismo nombre (renombraCliente).
   · Lo que ya estaba repetido NO se une solo: un teléfono puede ser de una pareja o de quien pidió por otro. Se enseña y el dueño toca "Unir".
   · Pedido NUEVO (a mano, de la página o de un Partner): si su teléfono ya es de un solo cliente, entra directo con ese cliente.
     Si el nombre escrito ya es de otro cliente, o el teléfono es de varios, no se adivina: queda en la lista para decidir.
   · "Son personas distintas" se guarda en cliente.sep = [teléfonos], y deja de avisar entre quienes lo tienen.
   · Nada se pierde: el nombre anterior y el otro teléfono quedan en las notas, y cada pedido lo apunta en su historial. */
'use strict';
/* Últimos 10 dígitos: junta 614…, 52 614… y 52 1 614… */
const telCli = t => { const d = String(t || '').replace(/\D/g, ''); return d.length >= 10 && !/^(\d)\1+$/.test(d.slice(-10)) ? d.slice(-10) : ''; };
const palabrasN = n => sinAcento(n).split(/[^a-z0-9ñ]+/).filter(Boolean);
const cabeEn = (a, b) => { const B = palabrasN(b), A = palabrasN(a); return A.length > 0 && A.every(w => B.includes(w)); };
const parecidos = (a, b) => cabeEn(a, b) || cabeEn(b, a);
const masCompleto = (a, b) => cabeEn(b, a) && palabrasN(a).length > palabrasN(b).length;
const cuidado = n => (n.match(/[A-ZÁÉÍÓÚÑáéíóúñ]/g) || []).length; // mismo nombre: gana el que trae mayúsculas y acentos

/* Cada nombre con los teléfonos de su ficha y de sus pedidos. menos: pedido que no cuenta */
function nombresConTel(menos) {
  const M = new Map(), de = n => { const k = llaveCli(n); if (!k) return null; if (!M.has(k)) M.set(k, { k, nombre: String(n).trim(), tels: new Set(), sep: [], n: 0, total: 0 }); return M.get(k); };
  S.clientes.forEach(c => { const x = de(c.nombre); if (!x) return; x.sep = c.sep || []; if (telCli(c.tel)) x.tels.add(telCli(c.tel)); });
  S.pedidos.forEach(p => { if (p === menos) return; const x = de(p.cliente); if (!x) return; if (telCli(p.tel)) x.tels.add(telCli(p.tel)); if (p.estado !== 'cancelado') { x.n++; x.total += totalP(p); } });
  return M;
}
function gruposRepetidos() {
  const L = [...nombresConTel().values()], T = new Map(), jefe = new Map(L.map(x => [x, x])), raiz = x => { while (jefe.get(x) !== x) x = jefe.get(x); return x; };
  L.forEach(x => x.tels.forEach(t => { if (!T.has(t)) T.set(t, []); T.get(t).push(x); }));
  const tels = new Map();
  T.forEach((X, t) => { X.forEach((a, i) => X.slice(i + 1).forEach(b => { if (a.sep.includes(t) && b.sep.includes(t)) return; jefe.set(raiz(a), raiz(b)); [a, b].forEach(y => { if (!tels.has(y)) tels.set(y, new Set()); tels.get(y).add(t); }); })); });
  const G = new Map(); L.forEach(x => { const r = raiz(x); if (!G.has(r)) G.set(r, []); G.get(r).push(x); });
  return [...G.values()].filter(g => g.length > 1).map(g => {
    /* Se propone el nombre más completo; si no se parecen, el que más pedidos tiene */
    g.sort((a, b) => b.n - a.n || a.k.localeCompare(b.k)); const m = g.reduce((a, b) => masCompleto(b.nombre, a.nombre) || (cabeEn(a.nombre, b.nombre) && cabeEn(b.nombre, a.nombre) && cuidado(b.nombre) > cuidado(a.nombre)) ? b : a); g.splice(g.indexOf(m), 1); g.unshift(m);
    return { L: g, nombre: g[0].nombre, tels: [...new Set(g.flatMap(x => [...(tels.get(x) || [])]))], igual: g.every(x => parecidos(x.nombre, g[0].nombre)) };
  }).sort((a, b) => b.igual - a.igual || a.nombre.localeCompare(b.nombre, 'es'));
}
function apuntaNota(c, t) { if (!sinAcento(c.notas).includes(sinAcento(t))) { c.notas = [c.notas, t].filter(Boolean).join('\n'); toca(c); } }

/* Deja a todos con un solo nombre. No guarda */
function uneClientes(nombres, final) {
  const kf = llaveCli(final), tel = (clienteDe(final) || {}).tel; aseguraCliente(final, tel);
  nombres.filter(n => llaveCli(n) !== kf).forEach(n => {
    const x = clienteDe(n); if (!x) return;
    S.pedidos.forEach(p => { if (llaveCli(p.cliente) === llaveCli(n)) anota(p, 'Cliente unido: antes decía ' + p.cliente); });
    renombraCliente(n, final); const c = S.clientes.find(y => llaveCli(y.nombre) === kf);
    apuntaNota(c, 'También aparecía como ' + x.nombre);
    if (!c.tel && x.tel) { c.tel = x.tel; toca(c); } else if (telCli(x.tel) && telCli(x.tel) !== telCli(c.tel)) apuntaNota(c, 'Otro teléfono: ' + x.tel);
  });
}
function separaClientes(nombres, tels) { nombres.forEach(n => { const c = aseguraCliente(n, (clienteDe(n) || {}).tel); c.sep = [...new Set((c.sep || []).concat(tels))]; toca(c); }); }
/* El único cliente con ese teléfono, o null si nadie, varios, o ya se dijo que lo comparten */
function duenoDe(tel, M, menos) {
  const t = telCli(tel); if (!t) return null;
  const L = [...M.values()].filter(x => x.tels.has(t) && !(menos || []).includes(x.k)); return L.length === 1 && !L[0].sep.includes(t) ? L[0] : null;
}
/* Pedido recién llegado. La marca u sube en 1 para que gane esta versión si otro aparato lo recibió sin unirlo */
function juntaNuevo(p, aMano) {
  const M = nombresConTel(p), k = llaveCli(p.cliente); if (!k || M.has(k)) return false;
  const d = duenoDe(p.tel, M); if (!d) return false;
  if (aMano && masCompleto(p.cliente, d.nombre)) { renombraCliente(d.nombre, p.cliente); return true; }
  anota(p, 'Mismo teléfono que ' + d.nombre + '. Venía como ' + p.cliente); p.cliente = d.nombre; p.u = (p.u || 0) + 1; return true;
}

/* ───── Pantalla ───── */
let REP = [];
function avisoRepetidos() { const n = gruposRepetidos().length; return n ? '<div class="nota linea"><span>' + (n === 1 ? 'Hay un teléfono repetido en varios clientes.' : 'Hay ' + n + ' teléfonos repetidos en varios clientes.') + '</span>' + btn('repetidos', 'Revisar y unir', null, 'pri') + '</div>' : ''; }
function verRepetidos() {
  REP = gruposRepetidos(); if (!REP.length) { cerrar(); return; }
  const P = REP.filter(g => g.igual).length, tarjeta = (g, i) => '<div class="rep"><div class="linea"><b>' + esc(g.tels.map(t => t.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3')).join(', ')) + '</b></div>' +
    g.L.map(x => '<div class="mov"><span class="fm"><b>' + esc(x.nombre) + '</b><small>' + (x.n ? plural(x.n, 'pedido', 'pedidos') + ', ' + $$(x.total) : 'Sin pedidos') + '</small></span></div>').join('') +
    campo('Se queda como', '<select data-rep="' + i + '">' + opciones(g.L.map(x => x.nombre), g.nombre) + '</select>') + '<div class="botones">' + btn('rep-une', 'Unir', i, 'pri') + btn('rep-separa', 'Son personas distintas', i) + '</div></div>';
  let o = hd('Clientes repetidos') + '<div class="cuerpo"><p>Al unirlos quedan juntos sus pedidos, citas, cupones y notas.</p>';
  if (P) o += '<h3>Nombres parecidos</h3>' + (P > 1 ? '<div class="botones">' + btn('rep-todos', 'Unir los ' + P, null, 'pri') + '</div>' : '');
  REP.forEach((g, i) => { if (i === P) o += '<h3>Nombres diferentes</h3><p class="gris">Comparten teléfono, pero revisa que sean la misma persona.</p>'; o += tarjeta(g, i); });
  abrir(o + '</div>', verRepetidos);
}
const elegidoRep = i => { const s = $('[data-rep="' + i + '"]'); return s ? s.value : REP[i].nombre; };
async function uneGrupos(I) {
  const L = I.map(i => [REP[i], elegidoRep(i)]);
  if (!await guardaCopia(new Date().toISOString(), 'Antes de unir clientes') && !await dialogo({ titulo: 'No pude guardar una copia de lo actual', texto: 'Si sigues, no podrás regresar a como estaba.', ok: 'Unir de todos modos', peligro: true })) return;
  L.forEach(([g, n]) => uneClientes(g.L.map(x => x.nombre), n));
  if (!save()) return; render(); verRepetidos(); toast(L.length === 1 ? 'Ahora es un solo cliente: ' + L[0][1] : plural(L.length, 'cliente unido', 'clientes unidos'));
}
ACC.repetidos = () => verRepetidos();
ACC['rep-une'] = (t, id) => uneGrupos([+id]);
ACC['rep-todos'] = async () => { const I = REP.map((g, i) => i).filter(i => REP[i].igual); if (await dialogo({ titulo: '¿Unir ' + I.length + ' clientes repetidos?', texto: 'Solo los de nombres parecidos. Antes guardo una copia, que queda en Configuración.', ok: 'Unir' })) uneGrupos(I); };
ACC['rep-separa'] = (t, id) => { const g = REP[+id]; separaClientes(g.L.map(x => x.nombre), g.tels); if (!save()) return; render(); verRepetidos(); toast('Quedan como clientes distintos'); };
