/* Cupones de cliente, de un solo uso. El primero sale por su compra; los demás los da el dueño cuando quiere.
   · Cuánto: si compró oro, el de oro (500 / mínimo 5,000); si fue plata, acero o laminado, el de plata (250 / 2,500).
     Con oro y plata va el de oro. Si no se reconoce el material, no se adivina: lo elige el dueño.
   · Cliente nuevo: nace solo cuando su PRIMERA venta queda entregada y pagada.
   · Cliente de antes (compró antes de ajustes.cupon.desde): sale en "Cupones por mandar" y se crea cuando el dueño
     lo toca. Nada se reparte en masa. Vive en su primera venta pagada, para que dos aparatos lleguen al mismo.
   · Regalo ("Darle otro cupón"): no nace de una venta. Vive en S.piezas como { id: 'CUPON-…', regalo: 1, cliente, tel, socio, cupon },
     porque esa lista ya viaja entre aparatos y así no hay que cambiar el Apps Script.
   · pedido.cupon = { cod, val, min, mat, vence, f, ant, env, no }. Monto y mínimo quedan fijos desde ese día;
     ant: era cliente de antes (cambia el mensaje); env: día en que se abrió su chat; no: anulado.
   · Sirve una vez: el pedido donde se usa guarda pedido.cuponUso = { cod, val, min, monto }.
     No hay una marca aparte de "usado": se mira si algún pedido no cancelado lo tiene. Así, al cancelar
     ese pedido el código vuelve a servir, y dos aparatos nunca se contradicen.
   · pedido.descuento sigue siendo el descuento TOTAL (el escrito a mano + el del código), así que
     finanzas, Partners y las versiones anteriores de la app no necesitan saber nada de códigos.
   · El código sale del id del pedido: dos aparatos que lo generen a la vez llegan al mismo. */
'use strict';
const cfgCupon = () => S.ajustes.cupon;
const LETRAS_C = 'ACDEFGHJKLMNPQRTUVWXY34679';
function codigoDe(id) { let h = 2166136261, o = ''; for (let k = 0; k < 5; k++) { for (const c of id + '#' + k) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; o += LETRAS_C[(h >>> 9) % LETRAS_C.length]; } return 'GRACIAS-' + o; }
const limpiaCod = t => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^GRACIAS/, '');
const mismoCod = (a, b) => !!limpiaCod(a) && limpiaCod(a) === limpiaCod(b);

/* La misma persona: mismo nombre o mismo teléfono */
const mismoCliente = (a, b) => (!!llaveCli(a.cliente) && llaveCli(a.cliente) === llaveCli(b.cliente)) || (tel10(a.tel).length >= 12 && tel10(a.tel) === tel10(b.tel));
const antesQue = (a, b) => fechaVenta(a) !== fechaVenta(b) ? fechaVenta(a) < fechaVenta(b) : a.id < b.id;
const ventaPagada = p => p.estado === 'entregado' && totalP(p) > 0 && saldoP(p) === 0;
function esPrimeraVenta(p) { return !S.pedidos.some(q => q !== p && mismoCliente(p, q) && (q.cupon || (q.estado === 'entregado' && antesQue(q, p)))); }
/* ───── Material: 'oro', 'plata' (incluye acero y laminado) o '' si no se reconoce ───── */
function matItem(i) {
  const k = claseItem(i); if (k === 'envio') return 'envio';
  if (/^oro_/.test(k)) return 'oro'; if (k !== 'otro') return 'plata';
  if (String(i.material || '').trim()) return '';
  /* Pieza escrita a mano: solo vale si el nombre lo dice claro */
  const n = sinAcento(i.nombre); if (/\b(lamin|chapa|bano de oro|banad|acero|gold filled)/.test(n)) return 'plata';
  const oro = /\boro\b|\b(8|10|14|18) ?k(t|ilates)?\b/.test(n), plata = /\bplata\b|\.?\b925\b/.test(n);
  return oro === plata ? '' : oro ? 'oro' : 'plata';
}
function matVentas(V) {
  const M = V.reduce((L, p) => L.concat(p.items.map(matItem)), []).filter(m => m !== 'envio');
  return M.includes('oro') ? 'oro' : !M.length || M.includes('') ? '' : 'plata';
}
/* Todo lo que lleva cupón: ventas y regalos */
const regalos = () => S.piezas.filter(r => r.regalo && r.cupon);
const conCupon = () => S.pedidos.filter(p => p.cupon).concat(regalos());
const portador = id => pedidoDe(id) || regalos().find(r => r.id === id);
/* Un regalo no tiene pagos ni piezas: no pasa por cambia() */
function cambiaCupon(id, f, aviso) { if (pedidoDe(id)) return cambia(id, f, aviso); const r = portador(id); if (!r) return; f(r); toca(r); const ok = save(); render(); if (ok) toast(aviso); }
const telDe = p => p.tel || (S.clientes.find(c => llaveCli(c.nombre) === llaveCli(p.cliente)) || {}).tel || '';
const montosDe = mat => { const c = cfgCupon(); return { val: num(c[mat + 'Val']), min: num(c[mat + 'Min']) }; };
function nuevoCupon(id, mat) {
  const c = cfgCupon(), m = montosDe(mat), otros = conCupon().filter(q => q.id !== id); let cod = codigoDe(id); for (let n = 2; otros.some(q => q.cupon.cod === cod); n++) cod = codigoDe(id + '/' + n);
  return { cod, val: m.val, min: m.min, mat, vence: c.dias > 0 ? addD(hoy(), c.dias) : '', f: hoy() };
}
function creaCupon(p, mat) {
  p.cupon = nuevoCupon(p.id, mat); if (fechaVenta(p) < cfgCupon().desde) p.cupon.ant = 1;
  anota(p, 'Cupón ' + p.cupon.cod + ' de ' + $$(p.cupon.val) + ' generado');
}
/* Regalo: guarda el Partner de su última compra, para que salude quien lo atendió */
function regalaCupon(x, mat) {
  const u = S.pedidos.filter(p => p.estado !== 'cancelado' && mismoCliente(p, { cliente: x.nombre, tel: x.tel })).sort((a, b) => antesQue(a, b) ? 1 : -1)[0], r = { id: 'CUPON-' + uid(), regalo: 1, cliente: x.nombre, tel: x.tel || '', creado: hoy() };
  if (u && u.socio) r.socio = { id: u.socio.id, nombre: u.socio.nombre }; r.cupon = nuevoCupon(r.id, mat); S.piezas.push(toca(r)); return save() && r;
}
/* La llama save(). Solo ventas hechas desde que se activó */
function daCupones() {
  const c = cfgCupon(); if (!c.on || !esFecha(c.desde)) return;
  S.pedidos.forEach(p => {
    if (p.cupon || !ventaPagada(p) || fechaVenta(p) < c.desde || !esPrimeraVenta(p)) return;
    const mat = matVentas([p]); if (mat) { creaCupon(p, mat); toca(p); }
  });
}
/* Clientes con una compra entregada y pagada que aún no tienen cupón: { p: su primera venta, V: todas, mat } */
function sinCupon() {
  const de = p => [llaveCli(p.cliente) && 'n' + llaveCli(p.cliente), tel10(p.tel).length >= 12 && 't' + tel10(p.tel)].filter(Boolean), ya = new Set(), M = new Map(), G = [];
  conCupon().forEach(p => de(p).forEach(k => ya.add(k)));
  S.pedidos.filter(ventaPagada).sort((a, b) => antesQue(a, b) ? -1 : 1).forEach(p => {
    const K = de(p); if (!K.length || K.some(k => ya.has(k))) return;
    let g = K.map(k => M.get(k)).find(Boolean); if (!g) { g = { p, V: [] }; G.push(g); } g.V.push(p); K.forEach(k => M.set(k, g));
  });
  G.forEach(g => { g.mat = matVentas(g.V); g.ult = g.V[g.V.length - 1]; });
  return G.sort((a, b) => fechaVenta(b.ult).localeCompare(fechaVenta(a.ult)));
}
const sinMandar = () => conCupon().filter(p => !p.cupon.env && estadoCupon(p).k === 'ok').sort((a, b) => fechaVenta(b).localeCompare(fechaVenta(a)));

/* ───── Consultas ───── */
const cuponDeCod = cod => conCupon().find(p => mismoCod(p.cupon.cod, cod));
const usosDe = (cod, menos) => S.pedidos.filter(p => p.estado !== 'cancelado' && p.id !== menos && p.cuponUso && mismoCod(p.cuponUso.cod, cod));
function estadoCupon(p) {
  const c = p.cupon, u = usosDe(c.cod)[0];
  if (u) return { k: 'usado', t: 'Usado', u };
  if (c.no) return { k: 'no', t: 'Anulado' };
  if (!p.regalo && !ventaPagada(p)) return { k: 'pausa', t: 'En pausa' };
  if (c.vence && c.vence < hoy()) return { k: 'vencido', t: 'Vencido' };
  return { k: 'ok', t: 'Disponible' };
}
const cuponesDe = quien => conCupon().filter(p => mismoCliente(p, quien));
const cuponesLibres = d => cuponesDe(d).filter(p => p.id !== d.id && estadoCupon(p).k === 'ok');
const textoCupon = c => $$(c.val) + ' de descuento' + (c.min > 0 ? ' en su siguiente compra de ' + $$(c.min) + ' o más' : ' en su siguiente compra');
/* Saluda el Partner si la venta fue suya; si no, el dueño */
const primerNombre = n => String(n || '').trim().split(/\s+/)[0];
const quienSaluda = p => 'Te saluda ' + (primerNombre(p.socio && p.socio.nombre) || 'David') + ' de parte de DARÉ JOYERÍA';
function mensajeCupon(p) {
  const c = p.cupon, n = primerNombre(p.cliente), v = c.vence ? ', hasta el ' + pd(c.vence).getDate() + ' de ' + MES[pd(c.vence).getMonth()] + ' de ' + c.vence.slice(0, 4) : '';
  const regalo = '*' + $$(c.val) + ' de descuento* en tu próxima compra' + (c.min > 0 ? ' de ' + $$(c.min) + ' o más' : '') + '.', cod = 'Tu código es *' + c.cod + '*, es solo tuyo y se usa una sola vez' + v + '.';
  if (p.regalo) return '¡Hola, ' + n + '! 😊 ¿Cómo estás? ' + quienSaluda(p) + '.\n\n¡Hoy te toca consentirte! ✨ Te aparté un regalo especial, solo para ti:\n\n🎁 ' + regalo + '\n' + cod + '\n\n¿Qué se te antoja estrenar? Dime qué te gusta y te mando opciones. 💎';
  if (c.ant) return '¡Hola, ' + n + '! 😊 ¿Cómo estás? ' + quienSaluda(p) + '.\n\n¿Te acuerdas de la joya que te llevaste con nosotros? ✨ Nos encantó que nos eligieras, y como a los buenos clientes hay que consentirlos, te tenemos un regalo:\n\n🎁 ' + regalo + '\n' + cod + '\n\n¿Ya tienes en mente un regalo especial, o te vas a consentir tú? Dime qué te gusta y te mando opciones. ✨';
  return '¡Hola, ' + n + '! 😊 ' + quienSaluda(p) + '.\n\n¡Muchísimas gracias por tu primera compra! 🎉✨ Estamos felices de tenerte con nosotros y te tenemos un regalo: ' + regalo + ' 🎁\n\n' + cod + ' ¡Ya queremos ver qué pieza eliges! 💎';
}

/* ───── Cuentas del descuento ───── */
const manualP = p => Math.max(0, num(p.descuento) - (p.cuponUso ? num(p.cuponUso.monto) : 0));
/* El mínimo se mide en piezas, sin envío y después de otros descuentos */
const baseCupon = (d, manual) => suma(d.items.filter(i => claseItem(i) !== 'envio'), i => num(i.precio)) - manual;
function ponDescuento(d, manual) {
  const u = d.cuponUso; if (!u) { d.descuento = manual; return; }
  const b = baseCupon(d, manual); u.monto = b > 0 && b >= num(u.min) ? Math.min(num(u.val), b) : 0; d.descuento = manual + u.monto;
}
const faltaCupon = d => d.cuponUso ? Math.max(0, num(d.cuponUso.min) - baseCupon(d, manualP(d))) : 0;
/* Regresa el motivo por el que no se puede usar, o '' si sí */
function noSirve(cod, d) {
  const p = cuponDeCod(cod); if (!p) return 'Ese código no existe';
  if (p.id === d.id) return 'Ese código nació de esta misma venta: es para la siguiente';
  if (!llaveCli(d.cliente)) return 'Primero escribe el nombre del cliente';
  if (!mismoCliente(p, d)) return 'Ese código es de ' + p.cliente + ' y no es transferible';
  const u = usosDe(cod, d.id)[0]; if (u) return 'Ese código ya se usó en el pedido de ' + (u.cliente || 'otro cliente');
  const e = estadoCupon(p); return e.k === 'no' ? 'Ese código está anulado' : e.k === 'pausa' ? 'La venta que dio ese código ya no está entregada y pagada' : e.k === 'vencido' ? 'Ese código venció el ' + fCorta(p.cupon.vence).toLowerCase() : '';
}
function ponCupon(d, cod) {
  const no = noSirve(cod, d); if (no) return no;
  const c = cuponDeCod(cod).cupon, m = manualP(d);
  d.cuponUso = { cod: c.cod, val: c.val, min: c.min, monto: 0 }; ponDescuento(d, m); return '';
}
function quitaCupon(d) { const m = manualP(d); delete d.cuponUso; d.descuento = m; }

/* ───── El cupón en imagen ─────
   Los diseños del dueño traen impresos el monto y el mínimo: cada uno solo se usa con códigos de esos montos. Con otros va solo el mensaje. */
const IMGS_CUPON = [{ src: 'cupon-fidelidad.jpg', val: 500, min: 5000 }, { src: 'cupon-fidelidad-250.jpg', val: 250, min: 2500 }], CAJA_C = { x: 619, y: 996, ancho: 740, alto: 62 };
const conImagen = c => IMGS_CUPON.find(i => i.val === num(c.val) && i.min === num(c.min));
async function pintaImagenCupon(cupon) {
  const I = CAJA_C, cod = cupon.cod, img = new Image(); img.src = conImagen(cupon).src; await img.decode();
  try { await document.fonts.load(I.alto + 'px Marcellus', cod); } catch (e) {}
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0); g.fillStyle = '#1D1A17'; g.textBaseline = 'middle';
  /* Letra por letra: no todos los iPhone saben separar letras en un lienzo */
  let t = I.alto, sep, w; do { g.font = t + 'px Marcellus, Georgia, serif'; sep = t * .09; w = suma([...cod], l => g.measureText(l).width + sep) - sep; t -= 2; } while (w > I.ancho && t > 20);
  let x = I.x - w / 2; for (const l of cod) { g.fillText(l, x, I.y); x += g.measureText(l).width + sep; }
  return c;
}
/* La foto se prepara al pintar la ficha: compartir debe empezar en el mismo toque */
const FOTO_CUPON = {};
function fotoCupon(cupon) {
  const cod = cupon.cod;
  if (!FOTO_CUPON[cod]) { const v = Object.keys(FOTO_CUPON); if (v.length > 5) delete FOTO_CUPON[v[0]];
    FOTO_CUPON[cod] = pintaImagenCupon(cupon).then(c => new Promise((ok, no) => c.toBlob(b => b ? ok(new File([b], 'cupon-dare-' + cod.toLowerCase() + '.jpg', { type: 'image/jpeg' })) : no(new Error('imagen')), 'image/jpeg', .93))); FOTO_CUPON[cod].catch(() => { delete FOTO_CUPON[cod]; }); }
  return FOTO_CUPON[cod];
}
/* iPhone y iPad: una página solo puede guardar en Fotos desde el menú de compartir ("Guardar imagen"). En los demás se descarga. */
const esIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
function bajaFoto(f) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
ACC['cupon-foto'] = async (t, id) => {
  const p = portador(id); let f; try { f = await fotoCupon(p.cupon); } catch (e) { return toast('No se pudo preparar la foto. Intenta otra vez'); }
  if (!DEMO && !esIOS()) { bajaFoto(f); return toast('Foto guardada en tus descargas'); }
  if (!DEMO && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  await dialogo({ titulo: 'Cupón de ' + p.cliente, texto: 'Mantén presionada la foto y elige guardarla.', html: '<img class="cupimg" alt="Cupón con el código ' + esc(p.cupon.cod) + '" src="' + (await pintaImagenCupon(p.cupon)).toDataURL('image/jpeg', .9) + '">', ok: 'Listo', solo: true });
};
/* Al tocar "Mandarle el cupón" se apunta el día, para que salga de la lista. Se repinta después: el enlace tiene que abrir primero */
function marcaMandado(id) { const p = portador(id); if (!p || !p.cupon) return; p.cupon.env = hoy(); toca(p); save(); setTimeout(render, 700); }
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[data-cupon]'); if (a) marcaMandado(a.dataset.cupon); });
ACC['cupon-demo'] = (t, id) => { const p = portador(id); marcaMandado(id); dialogo({ titulo: 'Se abre el chat de ' + p.cliente, texto: 'Es una demostración, así que no se abre WhatsApp. En tu app, el chat se abre con este mensaje escrito:', html: '<p class="pre">' + esc(mensajeCupon(p)) + '</p>', solo: true }); };

/* ───── Pantallas ───── */
const chipCupon = e => '<span class="chip ' + ({ ok: 'verde', usado: 'gris', pausa: 'cobre' }[e.k] || 'gris') + '">' + e.t + '</span>';
function tarjetaCupon(p) {
  const c = p.cupon, e = estadoCupon(p), tel = tel10(telDe(p)).length >= 12;
  if (e.k === 'ok' && conImagen(c)) fotoCupon(c).catch(() => {});
  return '<div class="cupon' + (['ok', 'pausa'].includes(e.k) ? '' : ' gastado') + '"><div class="linea"><b class="cod">' + esc(c.cod) + '</b>' + chipCupon(e) + '</div><p>' + textoCupon(c) + '. Sirve una vez' + (c.vence ? ', hasta el ' + fCorta(c.vence).toLowerCase() : '') + '.</p>' +
    (e.k === 'usado' ? btn('ver-pedido', 'Ver dónde se usó', e.u.id, 'link') : e.k === 'pausa' ? '<p class="gris">Vuelve a servir cuando esta venta esté entregada y pagada.</p>' : e.k === 'ok' ? '<div class="botones">' + (conImagen(c) ? btn('cupon-foto', 'Guardar foto', p.id) : '') + (!tel ? '' : DEMO ? btn('cupon-demo', 'Mandarle el cupón', p.id, 'pri') : '<a class="btn pri" data-cupon="' + esc(p.id) + '" href="' + esc(wa(telDe(p), mensajeCupon(p))) + '" target="_blank" rel="noopener">Mandarle el cupón</a>') + '</div><p class="gris">' + (!tel ? 'Agrega su teléfono para poder abrir su chat.' : conImagen(c) ? 'Primero guarda la foto. Luego se abre su chat con el mensaje escrito y ahí la adjuntas.' : 'Se abre su chat con el mensaje escrito.') + '</p>' + (c.env ? '<p class="gris">Abriste su chat para mandarlo: ' + fCorta(c.env).toLowerCase() + '.</p>' : '') + btn('cupon-no', 'Anular código', p.id, 'link') : e.k === 'no' ? btn('cupon-si', 'Volver a activar', p.id, 'link') : '') + '</div>';
}
const queCompro = g => ({ oro: 'Compró oro', plata: 'Compró plata, acero o laminado' }[g.mat] || 'No sé si fue oro o plata');
function ofreceCupon(g) {
  const b = (mat, t, cls) => '<button type="button" class="btn ' + cls + '" data-a="cupon-da" data-id="' + esc(g.p.id) + '" data-mat="' + mat + '">' + t + '</button>';
  return '<h3>Cupón</h3><div class="cupon"><p>' + (g.mat ? queCompro(g) + ': le toca uno de ' + textoCupon(montosDe(g.mat)) + '.' : 'No se reconoce el material de ' + esc(resumenItems(g.ult)) + '. ¿Qué compró?') + '</p><div class="botones">' + (g.mat ? b(g.mat, 'Darle su cupón', 'pri') : b('oro', 'Oro: ' + $$(montosDe('oro').val), '') + b('plata', 'Plata, acero o laminado: ' + $$(montosDe('plata').val), '')) + '</div></div>';
}
/* Primero los que sirven, luego los usados, en gris, como historial */
const cuponesOrden = quien => { const o = p => ['ok', 'pausa'].indexOf(estadoCupon(p).k) + 1 || 3; return cuponesDe(quien).map(p => [o(p), p]).sort((a, b) => a[0] - b[0] || (b[1].cupon.f || '').localeCompare(a[1].cupon.f || '')).map(x => x[1]); };
/* Columna de la lista de Clientes. G: sinCupon() ya calculado, para no repetirlo por renglón */
function columnaCupon(x, G) {
  const q = { cliente: x.nombre, tel: x.tel }, Q = cuponesOrden(q), L = Q.filter(p => estadoCupon(p).k === 'ok'), c = (cls, a, id, t, m) => '<button type="button" class="cup ' + cls + '" data-a="' + a + '" data-id="' + esc(id) + '"><b>' + t + '</b><small>' + m + '</small></button>';
  if (L.length > 1) return c('', 'cupon-cliente', x.nombre, L.length + ' cupones disponibles', L.map(p => $$(p.cupon.val)).join(', ').replace(/, (\S*)$/, ' y $1'));
  if (L.length) return c('', 'cupon-cliente', x.nombre, esc(L[0].cupon.cod), 'Cupón de ' + $$(L[0].cupon.val) + (L[0].cupon.env ? ', mandado' : ''));
  if (Q.length) return c('gastado', 'cupon-cliente', x.nombre, esc(Q[0].cupon.cod), estadoCupon(Q[0]).t);
  const g = G.find(y => y.V.some(p => mismoCliente(p, q)));
  return g ? c('falta', 'cupon-crea', g.p.id, 'Darle cupón', g.mat ? 'De ' + $$(montosDe(g.mat).val) : 'Elegir monto') : '<span class="cup nada"></span>';
}
function verCupones(nombre) {
  const x = clienteDe(nombre); if (!x) return cerrar();
  abrir(hd((cuponesDe({ cliente: x.nombre, tel: x.tel }).length > 1 ? 'Cupones de ' : 'Cupón de ') + esc(x.nombre)) + '<div class="cuerpo">' + cuponCliente(x) + '<div class="botones">' + btn('ver-cliente', 'Ver ficha del cliente', x.nombre) + '</div></div>', () => verCupones(nombre));
}
ACC['cupon-cliente'] = (t, id) => verCupones(id);
ACC['cupon-crea'] = (t, id) => { const g = sinCupon().find(x => x.p.id === id); if (!g) return render(); if (g.mat && !cambia(id, p => creaCupon(p, g.mat), 'Cupón listo para mandar')) return; verCupones(g.p.cliente); };
/* En la ficha del cliente */
function cuponCliente(x) {
  const Q = cuponesOrden({ cliente: x.nombre, tel: x.tel }), g = !Q.length && sinCupon().find(y => y.V.some(p => mismoCliente(p, { cliente: x.nombre, tel: x.tel }))), n = sinCupon().length + sinMandar().length;
  const o = g ? ofreceCupon(g) : '<h3>' + (Q.length > 1 ? 'Cupones' : 'Cupón') + '</h3>' + Q.map(tarjetaCupon).join('') + '<div class="botones">' + btn('cupon-otro', Q.length ? 'Darle otro cupón' : 'Darle un cupón', x.nombre) + '</div>';
  return n ? o + btn('cupon-lista', 'Ver cupones por mandar (' + n + ')', null, 'link') : o;
}
ACC['cupon-otro'] = async (t, id) => {
  const x = clienteDe(id); if (!x) return; const A = montosDe('oro'), B = montosDe('plata'), n = cuponesDe({ cliente: x.nombre, tel: x.tel }).filter(p => estadoCupon(p).k === 'ok').length;
  const r = await dialogo({ titulo: 'Nuevo cupón para ' + x.nombre, texto: (n ? 'Ya tiene ' + plural(n, 'cupón disponible', 'cupones disponibles') + '. ' : '') + '¿De cuánto se lo das? ' + $$(A.val) + (A.min > 0 ? ' pide una compra de ' + $$(A.min) : '') + ' y ' + $$(B.val) + (B.min > 0 ? ' una de ' + $$(B.min) : '') + '.', alt: 'De ' + $$(B.val), ok: 'De ' + $$(A.val) });
  if (!r || !regalaCupon(x, r === 'alt' ? 'plata' : 'oro')) return; render(); toast('Cupón listo para mandar');
};
/* Lista para mandarlos uno por uno */
function listaCupones() {
  const A = sinMandar(), G = sinCupon(), deben = new Set(S.pedidos.filter(p => p.estado === 'entregado' && saldoP(p) > 0 && !p.cupon).map(p => llaveCli(p.cliente))).size, ya = conCupon().filter(p => p.cupon.env).length;
  const fila = (a, p, nom, m, v) => '<button type="button" class="fila" data-a="' + a + '" data-id="' + esc(p) + '"><span class="fm"><b>' + esc(nom) + '</b><small>' + esc(m) + '</small></span><span class="fd"><b>' + v + '</b></span></button>';
  let o = hd('Cupones por mandar') + '<div class="cuerpo">';
  if (A.length) o += '<h3>Listos para mandar (' + A.length + ')</h3>' + A.map(p => fila('ver-cliente', p.cliente, p.cliente, (p.regalo ? 'Regalo tuyo' : resumenItems(p)) + ', ' + fCorta(fechaVenta(p)).toLowerCase() + (tel10(telDe(p)).length < 12 ? '. Sin teléfono' : ''), $$(p.cupon.val))).join('');
  if (G.length) o += '<h3>Ya te compraron y no tienen cupón (' + G.length + ')</h3><p class="gris">Toca un nombre: se crea su cupón y lo mandas desde su ficha.</p>' + G.map(g => fila('cupon-abre', g.p.id, g.ult.cliente || g.p.cliente, queCompro(g) + '. ' + plural(g.V.length, 'compra', 'compras') + ', la última ' + fCorta(fechaVenta(g.ult)).toLowerCase(), g.mat ? $$(montosDe(g.mat).val) : 'Elegir')).join('');
  if (!A.length && !G.length) o += vacio('No hay cupones por mandar', 'Aquí salen los clientes con una compra entregada y pagada.');
  o += '<p class="gris">' + (ya ? plural(ya, 'cupón mandado', 'cupones mandados') + '. ' : '') + (deben ? plural(deben, 'cliente te debe y saldrá', 'clientes te deben y saldrán') + ' aquí al liquidar. ' : '') + 'Solo aparecen compras registradas en la app.</p></div>';
  abrir(o, listaCupones);
}
ACC['cupon-lista'] = () => listaCupones();
ACC['cupon-abre'] = (t, id) => { const g = sinCupon().find(x => x.p.id === id); if (!g) return listaCupones(); if (g.mat && !cambia(id, p => creaCupon(p, g.mat))) return; verCliente(g.p.cliente); };
ACC['cupon-da'] = (t, id) => { if (!sinCupon().some(x => x.p.id === id)) return toast('Ese cliente ya tiene cupón'); cambia(id, p => creaCupon(p, t.dataset.mat), 'Cupón listo para mandar'); };

/* En la ficha del pedido: el que nació aquí, el que se usó aquí o el que el cliente tiene guardado */
function cuponPedido(p) {
  let o = '';
  if (!p.cupon && ventaPagada(p)) { const g = sinCupon().find(x => x.V.includes(p)); if (g) o += ofreceCupon(g); }
  if (p.cupon) o += '<h3>Cupón para su siguiente compra</h3>' + tarjetaCupon(p);
  (!p.cuponUso && activo(p) ? cuponesLibres(p) : []).forEach(l => { const f = num(l.cupon.min) - baseCupon(p, manualP(p)); o += '<div class="nota"><b>Tiene un cupón de ' + $$(l.cupon.val) + ' sin usar: ' + esc(l.cupon.cod) + '</b><br>' + (f > 0 ? 'Le faltan ' + $$(f) + ' en piezas para llegar a ' + $$(l.cupon.min) + '.' : 'Descuenta ' + $$(l.cupon.val) + ' de este pedido. No lo combines con otra promoción.<div class="botones izq"><button type="button" class="btn ch" data-a="cupon-usa" data-id="' + esc(p.id) + '" data-cod="' + esc(l.cupon.cod) + '">Usar código</button></div>') + '</div>'; });
  return o;
}
function cuponForm() {
  const d = draft, u = d.cuponUso;
  if (u) { const f = faltaCupon(d); return '<div class="cupon"><div class="linea"><b class="cod">' + esc(u.cod) + '</b>' + btn('cupon-quita', 'Quitar', null, 'link') + '</div>' + (f > 0 ? '<p class="rojo-t">Faltan ' + $$(f) + ' en piezas para llegar a ' + $$(u.min) + '.</p>' : '<p>Descuenta ' + $$(u.monto) + '.' + (manualP(d) > 0 ? ' <span class="rojo-t">Ya hay otro descuento: el código no se combina con promociones.</span>' : '') + '</p>') + (d.socio ? '<p class="gris">Es venta de un Partner: tendrás que autorizar el descuento para que cuente su comisión.</p>' : '') + '</div>'; }
  return '<div class="cupf">' + campo('Código promocional', '<input id="f-cod" autocapitalize="characters" autocomplete="off" placeholder="GRACIAS-…">') + btn('cupon-pon', 'Aplicar') + '</div>' + cuponesLibres(d).map(l => btn('cupon-pon', 'Usar ' + esc(l.cupon.cod) + ' (' + $$(l.cupon.val) + ')', l.cupon.cod, 'ch')).join(' ');
}
function pintaCupon() { const x = $('#f-cup'); if (x && document.activeElement !== $('#f-cod')) x.innerHTML = cuponForm(); }
function configCupon() {
  const c = cfgCupon(), L = conCupon(), n = k => L.filter(p => estadoCupon(p).k === k).length, nu = (id, t, k) => campo(t, '<input id="' + id + '" inputmode="decimal" value="' + c[k] + '">');
  return '<section class="card"><h2>Cupones para clientes</h2><p>Cada cupón sirve una vez. A los clientes nuevos se les crea solo cuando su primera venta queda entregada y pagada. Los demás los das tú desde la ficha del cliente.</p><form id="form-cupon"><label class="ck"><input type="checkbox" id="u-on"' + (c.on ? ' checked' : '') + '> Crear cupón a clientes nuevos</label><h3>Si compró oro</h3><div class="dos">' + nu('u-ov', 'Descuento', 'oroVal') + nu('u-om', 'Compra mínima', 'oroMin') + '</div><h3>Si compró plata, acero o laminado</h3><div class="dos">' + nu('u-pv', 'Descuento', 'plataVal') + nu('u-pm', 'Compra mínima', 'plataMin') + '</div>' + nu('u-dias', 'Días para usarlo', 'dias') + '<button class="btn">Guardar cupones</button></form><p class="gris">Con 0 días no vence. Los cambios aplican a cupones nuevos. Las fotos traen impresos $500 con mínimo de $5,000 y $250 con mínimo de $2,500: con otros montos se manda solo el mensaje. ' + (L.length ? 'Van ' + plural(L.length, 'cupón', 'cupones') + ': ' + plural(n('ok'), 'disponible', 'disponibles') + ' y ' + plural(n('usado'), 'usado', 'usados') + '.' : 'Aún no hay ninguno.') + '</p><div class="botones">' + btn('cupon-lista', 'Cupones por mandar') + '</div></section>';
}
function guardaCfgCupon() {
  const [ov, om, pv, pm, d] = ['u-ov', 'u-om', 'u-pv', 'u-pm', 'u-dias'].map(i => num($('#' + i).value)), on = $('#u-on').checked;
  if (!(ov > 0 && pv > 0)) return toast('El descuento debe ser mayor a cero'); if (om < 0 || pm < 0 || d < 0) return toast('Los valores no pueden ser negativos'); if ((om > 0 && ov >= om) || (pm > 0 && pv >= pm)) return toast('El descuento debe ser menor que la compra mínima');
  const a = cfgCupon(); S.ajustes.cupon = { on, oroVal: ov, oroMin: om, plataVal: pv, plataMin: pm, dias: Math.round(d), desde: on && !a.on ? hoy() : a.desde }; S.ajustes.u = Date.now(); save(); toast('Cupones guardados'); render();
}

ACC['cupon-pon'] = (t, id) => { leeForm(); const cod = id || $('#f-cod').value; if (!limpiaCod(cod)) return toast('Escribe el código'); const no = ponCupon(draft, cod); if (no) return toast(no); t.blur(); $('#f-cup').innerHTML = cuponForm(); pintaTot(); guardaBorrador(); };
ACC['cupon-quita'] = () => { leeForm(); quitaCupon(draft); $('#f-cup').innerHTML = cuponForm(); pintaTot(); guardaBorrador(); };
ACC['cupon-usa'] = (t, id) => { const l = cuponesLibres(pedidoDe(id)).find(x => x.cupon.cod === t.dataset.cod); if (!l) return toast('Ese código ya no está disponible'); cambia(id, p => { const no = ponCupon(p, l.cupon.cod); if (no) { toast(no); return false; } if (faltaCupon(p) > 0) { toast('No llega a la compra mínima'); return false; } p.nuevo = false; anota(p, 'Código ' + p.cuponUso.cod + ': −' + $$(p.cuponUso.monto)); }, 'Código aplicado'); };
ACC['cupon-no'] = async (t, id) => { if (!await dialogo({ titulo: '¿Anular este código?', texto: 'Ya no se podrá usar. Lo puedes volver a activar cuando quieras.', ok: 'Anular código', peligro: true })) return; cambiaCupon(id, p => { p.cupon.no = 1; anota(p, 'Código ' + p.cupon.cod + ' anulado'); }, 'Código anulado'); };
ACC['cupon-si'] = (t, id) => cambiaCupon(id, p => { delete p.cupon.no; anota(p, 'Código ' + p.cupon.cod + ' activado otra vez'); }, 'Código activado');
