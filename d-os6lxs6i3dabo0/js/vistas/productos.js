/* Productos: catálogo con disponibilidad del proveedor, piezas en tu poder y rentabilidad. No es inventario. */
'use strict';
let proV = 'catalogo', rentP = 'anio', rentO = 'gan', catF = { mat: 'Todo', orig: 'Todas', tipo: 'Todos', q: '', solo: '', n: 40 };
function filtrarCat() {
  const f = catF;
  return CAT.filter(p => {
    if (f.mat === 'Plata' && esOro(p.material) || f.mat === 'Oro' && !esOro(p.material)) return false;
    if (f.mat === 'Oro' && f.orig !== 'Todas' && p.origen !== f.orig || f.tipo !== 'Todos' && p.tipo !== f.tipo) return false;
    if (f.solo === 'nuevo' && !esNuevo(p)) return false;
    if (f.solo === 'agotado' && !['agotado', 'no'].includes(dispDe(p.codigo).k) || f.solo === 'si' && dispDe(p.codigo).k !== 'si' || f.solo === 'sc' && dispDe(p.codigo).k !== 'sc') return false;
    return !f.q || coincide(p.codigo + ' ' + p.nombre + ' ' + (p.descripcion || '') + ' ' + (p.tallas || []).map(t => t.codigo).join(' '), f.q);
  });
}
function listaCat() {
  const L = filtrarCat();
  return '<p class="gris">' + plural(L.length, 'pieza', 'piezas') + '</p><div class="piezas">' + L.slice(0, catF.n).map(p => { const d = dispDe(p.codigo); return '<button type="button" data-a="ver-pieza" data-id="' + esc(p.codigo.toUpperCase()) + '">' + foto(p.codigo) + '<b>' + esc(p.nombre) + '</b><small>' + esc(p.codigo) + (esNuevo(p) ? ', nuevo' : '') + '</small><span>' + (p.tallas ? 'desde ' : '') + $$(precioV(p, p)) + '</span><small class="d-' + d.k + '">' + DISP[d.k][0] + '</small></button>'; }).join('') + '</div>' + (L.length > catF.n ? btn('cat-mas', 'Ver más (' + (L.length - catF.n) + ')', null, 'ancho') : '');
}
function vProductos() {
  let o = '<div class="tit"><h1>Productos</h1><div>' + seg('pro-v', [['catalogo', 'Catálogo y proveedor'], ['poder', 'En tu poder', recibidas().length], ['renta', 'Rentabilidad']], proV) + '</div></div>';
  if (proV === 'renta') return o + vRenta();
  if (proV === 'poder') { const R = recibidas(); return o + '<p class="nota">Solo piezas de pedidos marcados como Recibido o Listo para entregar. Lo demás del catálogo depende del proveedor.</p><section class="card">' + (R.length ? R.map(({ i, p }) => '<button type="button" class="fila" data-a="ver-pedido" data-id="' + esc(p.id) + '">' + foto(i.codigo) + '<span class="fm"><b>' + esc(i.nombre) + '</b><small>' + esc(i.codigo) + ', para ' + esc(p.cliente) + '</small></span>' + chip(p) + '</button>').join('') : vacio('No tienes piezas por entregar', 'Cuando cambies un pedido a Recibido, sus piezas aparecen aquí.')) + '</section>'; }
  if (!catOk) return o + '<section class="card">' + (catErr ? vacio('No se pudo cargar el catálogo', 'Revisa tu internet e intenta otra vez.', btn('cat-recarga', 'Reintentar', null, 'pri')) : '<div class="cargando"><i></i><i></i><i></i><span>Cargando catálogo…</span></div>') + '</section>';
  const f = catF, tipos = [...new Set(CAT.filter(p => (f.mat === 'Todo' || (f.mat === 'Oro') === esOro(p.material)) && (f.mat !== 'Oro' || f.orig === 'Todas' || p.origen === f.orig)).map(p => p.tipo))].filter(t => !(f.mat === 'Oro' && /Nacional|Italiano|Coreano/.test(f.orig) && t === 'Diamantes')).sort();
  const cu = { si: 0, sc: 0, agotado: 0, no: 0 }; CAT.forEach(p => cu[dispDe(p.codigo).k]++);
  o += '<p class="nota">El catálogo de tu página se leyó ' + (fechaCat() || 'ahora') + (navigator.onLine ? '.' : ' (sin internet, versión guardada).') + ' “Sin confirmar” quiere decir que está en tu página, pero no lo has verificado con el proveedor en los últimos ' + DIAS_CONF + ' días.</p>';
  o += '<div class="filtros"><input type="search" id="cat-q" placeholder="Buscar código o nombre, ej. PAN289 o cartier" value="' + esc(f.q) + '" aria-label="Buscar piezas">' + seg('cat-solo', [['', 'Todas', CAT.length], ['sc', 'Sin confirmar', cu.sc], ['si', 'Confirmadas', cu.si], ['agotado', 'No disponibles', cu.agotado + cu.no], ['nuevo', 'Nuevas', CAT.filter(esNuevo).length]], f.solo) + seg('cat-mat', [['Todo', 'Oro y plata'], ['Plata', 'Plata'], ['Oro', 'Oro']], f.mat, 'fino');
  if (f.mat === 'Oro') o += seg('cat-orig', [['Todas', 'Todo el oro']].concat([['Nacional', 'Nacional'], ['Italiano', 'Italiano'], ['Coreano', 'Coreano'], ['Brillantería', 'Brillantería']].map(x => x.concat(CAT.filter(p => esOro(p.material) && p.origen === x[0]).length))), f.orig, 'fino');
  return o + '<select id="cat-tipo" aria-label="Tipo de pieza">' + opciones([['Todos', 'Todos los tipos']].concat(tipos.map(t => [t, t])), f.tipo) + '</select></div><div id="cat-lista">' + listaCat() + '</div>';
}
ACC['pro-v'] = (t, id) => { proV = id; render(); };
ACC['cat-solo'] = (t, id) => { catF.solo = id; catF.n = 40; render(); };
ACC['cat-mat'] = (t, id) => { catF.mat = id; catF.orig = 'Todas'; catF.tipo = 'Todos'; catF.n = 40; render(); };
ACC['cat-orig'] = (t, id) => { catF.orig = id; catF.tipo = 'Todos'; catF.n = 40; render(); };
ACC['cat-mas'] = () => { catF.n += 60; $('#cat-lista').innerHTML = listaCat(); fotos($('#cat-lista')); };
ACC['cat-recarga'] = () => { catErr = false; render(); cargarCat(); };

/* ───── Ficha de pieza ───── */
function verPieza(cod) {
  const x = enCat(cod); if (!x) return toast('Esa pieza ya no está en el catálogo');
  const p = x.p; let v = x.v; if (v === p && p.tallas && p.tallas.length) v = p.tallas[0];
  const c = (v.codigo || p.codigo), pr = precioV(p, v), k = costoPieza(p, v), d = dispDe(c), nV = suma(S.pedidos.filter(q => q.estado === 'entregado'), q => suma(q.items.filter(i => String(i.codigo).toUpperCase() === c.toUpperCase()), cantI));
  let o = hd(esc(c)) + '<div class="cuerpo"><span class="fotog">' + (p.imagen || p.thumb ? '<img id="fotog" alt="' + esc(p.nombre) + '">' : ico('productos')) + '</span><h3 class="nompieza">' + esc(p.nombre) + '</h3><p class="gris">' + esc([p.material, p.tipo, v.ley || p.ley, p.origen, v.peso || p.peso, v.medidas || p.medidas].filter(Boolean).join(', ')) + '</p>';
  if (p.tallas && p.tallas.length) o += seg('ver-pieza', p.tallas.map(t => [t.codigo.toUpperCase(), 'Talla ' + t.talla]), c.toUpperCase());
  o += '<div class="saldo"><div><span>Precio</span><b>' + $$(pr) + '</b></div><div><span>Te cuesta</span><b>' + $$(k.c) + '</b></div><div><span>Ganancia</span><b>' + $$(pr - k.c) + '</b></div></div><p class="gris">Margen ' + (pr ? pct((pr - k.c) / pr) : '0%') + '. ' + (k.conf ? 'Costo real que registraste' + (k.f ? ' ' + fCorta(k.f).toLowerCase() : '') + '.' : 'Costo estimado con tus porcentajes: precio de proveedor ' + $$(precioProv(pr, p.material, p.tipo)) + '.') + ' ' + (nV ? 'Vendiste ' + plural(nV, 'pieza', 'piezas') + '.' : 'Aún no la has vendido.') + (esOro(p.material) ? ' El precio del oro cambia con la cotización.' : '') + '</p>';
  if (p.descripcion) o += '<p>' + esc(p.descripcion) + '</p>';
  o += '<div class="botones">' + btn('pieza-pedido', 'Hacer pedido', c.toUpperCase(), 'pri') + btn('pieza-manda', 'Mandar a cliente', c.toUpperCase()) + '</div>';
  o += '<h3>Con el proveedor</h3><p><span class="chip ' + (DISP[d.k][1] === 'ok' ? 'verde' : DISP[d.k][1] === 'mal' ? 'cobre' : 'gris') + '">' + DISP[d.k][0] + '</span> <span class="gris">' + (d.f ? 'confirmado ' + fCorta(d.f).toLowerCase() : d.k === 'agotado' ? 'según tu página, leída ' + fechaCat() : 'nunca lo has confirmado') + '</span></p><div class="botones">' + btn('disp-si', 'Sí la tiene', c.toUpperCase()) + btn('disp-no', 'No la tiene', c.toUpperCase()) + btn('pieza-costo', 'Registrar costo real', c.toUpperCase()) + '</div><p class="gris">Esto es solo para ti: no cambia tu página ni significa que tengas la pieza.</p></div>';
  abrir(o, () => verPieza(cod)); if ($('#fotog')) ponFoto($('#fotog'), p, v, true);
}
ACC['ver-pieza'] = (t, id) => verPieza(id);
ACC['disp-si'] = (t, id) => { guardaPieza(id, { disp: 'si', dispF: hoy() }); save(); render(); toast('Confirmada con el proveedor'); };
ACC['disp-no'] = (t, id) => { guardaPieza(id, { disp: 'no', dispF: hoy() }); save(); render(); toast('Marcada como no disponible'); };
ACC['pieza-costo'] = async (t, id) => { const x = enCat(id), k = costoPieza(x.p, x.v), r = await dialogo({ titulo: 'Costo real de ' + id, texto: 'Lo que te cobra el proveedor por una pieza. Déjalo vacío para volver al cálculo automático. No cambia pedidos ya registrados.', ok: 'Guardar costo', html: campo('Costo', '<input name="c" inputmode="decimal" value="' + (k.conf ? k.c : '') + '" placeholder="' + k.c + '">'), lee: f => ({ c: num(f.c.value) }) }); if (!r) return; guardaPieza(id, { costo: r.c, costoF: hoy() }); save(); render(); toast('Costo guardado'); };
ACC['pieza-pedido'] = (t, id) => editaPedido(null, { item: itemDe(id) });
ACC['pieza-manda'] = async (t, id) => {
  const x = enCat(id), p = x.p, v = x.v, txt = p.nombre + ' (' + (v.codigo || p.codigo) + ') – ' + $$(precioV(p, v)) + '\n' + SITIO + '#pieza-' + p.codigo.toLowerCase();
  if (!DEMO && navigator.share) { navigator.share({ text: txt }).catch(() => {}); return; }
  abrir(hd('Mandar a cliente') + '<div class="cuerpo"><p class="pre nota">' + esc(txt) + '</p><div class="botones"><a class="btn pri" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(txt) + '">Abrir WhatsApp</a>' + btn('ver-pieza', 'Regresar', id) + '</div></div>');
};

/* ───── Rentabilidad ───── */
function vRenta() {
  const P = rentP === 'todo' ? { a: '0000-01-01', b: '9999-12-31' } : periodo(rentP, hoy()), V = vendidos(P.a, P.b), ord = { gan: (a, b) => b.gan - a.gan, n: (a, b) => b.n - a.n || b.gan - a.gan, margen: (a, b) => a.margen - b.margen }[rentO];
  let o = '<div class="filtros">' + seg('rent-p', [['mes', 'Este mes'], ['anio', 'Este año'], ['todo', 'Todo']], rentP) + seg('rent-o', [['gan', 'Más rentables'], ['n', 'Más vendidos'], ['margen', 'Menor margen']], rentO, 'fino') + '</div>';
  if (!V.length) o += '<section class="card">' + vacio('Todavía no hay ventas en este periodo', 'La rentabilidad se calcula con pedidos entregados.') + '</section>';
  else {
    o += '<section class="card sinp"><div class="tablaw"><table class="tabla"><thead><tr><th>Pieza</th><th>Material</th><th class="n">Vendidas</th><th class="n">Costo</th><th class="n">Vendido</th><th class="n">Ganancia</th><th class="n">Margen</th></tr></thead><tbody>' + V.sort(ord).slice(0, 25).map(x => '<tr' + (enCat(x.codigo) ? ' data-a="ver-pieza" data-id="' + esc(x.k) + '" tabindex="0"' : '') + '><td data-l="Pieza"><b>' + esc(x.nombre || x.k) + '</b><small>' + esc(x.codigo || 'Sin código') + '</small></td><td data-l="Material">' + esc(x.material || '') + '</td><td class="n" data-l="Vendidas">' + x.n + '</td><td class="n" data-l="Costo">' + $$(x.costo) + (x.conf ? '' : '<small>estimado</small>') + '</td><td class="n" data-l="Vendido">' + $$(x.ingreso) + '</td><td class="n" data-l="Ganancia"><b>' + $$(x.gan) + '</b></td><td class="n" data-l="Margen">' + pct(x.margen) + '</td></tr>').join('') + '</tbody></table></div></section>';
    o += '<div class="cols2"><section class="card"><h2>Ganancia por tipo de pieza</h2>' + barras(agrupa(V, x => x.tipo).slice(0, 7).map(g => ({ t: g.k, v: g.gan, m: plural(g.n, 'pieza', 'piezas') }))) + '</section><section class="card"><h2>Ganancia por material</h2>' + barras(agrupa(V, x => x.material ? (esOro(x.material) ? 'Oro' : 'Plata') : 'Otro').map(g => ({ t: g.k, v: g.gan, m: 'margen ' + pct(g.ingreso ? g.gan / g.ingreso : 0) }))) + '</section></div>';
  }
  /* Para impulsar: de los tipos que ya se venden, las piezas disponibles que más dejan */
  if (catOk && V.length) { const T = agrupa(V, x => x.tipo).filter(g => g.k !== 'Otro').slice(0, 3).map(g => g.k), I = T.reduce((L, t) => L.concat(CAT.filter(p => p.tipo === t && !['agotado', 'no'].includes(dispDe(p.codigo).k)).map(p => ({ p, g: precioV(p, p) - costoPieza(p, p.tallas && p.tallas[0] || p).c })).sort((a, b) => b.g - a.g).slice(0, 4)), []);
    o += '<section class="card"><h2>Conviene impulsar</h2><p class="gris">Piezas que más dejan dentro de los tipos que ya te compran: ' + esc(T.join(', ').toLowerCase()) + '. Confirma con el proveedor antes de ofrecerlas.</p><div class="piezas chicas">' + I.map(({ p, g }) => '<button type="button" data-a="ver-pieza" data-id="' + esc(p.codigo.toUpperCase()) + '">' + foto(p.codigo) + '<b>' + esc(p.nombre) + '</b><small>' + esc(p.codigo) + '</small><span>Deja ' + $$(g) + '</span></button>').join('') + '</div></section>'; }
  return o + '<p class="gris pieg">Costo estimado: sale de tus porcentajes en Configuración, por eso piezas del mismo material muestran márgenes parecidos. Registra el costo real para ver diferencias verdaderas.</p>';
}
ACC['rent-p'] = (t, id) => { rentP = id; render(); };
ACC['rent-o'] = (t, id) => { rentO = id; render(); };
