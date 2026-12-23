/* Piezas de interfaz: panel lateral / hoja móvil, diálogos y avisos. */
'use strict';
const ACC = {};                 // acciones: data-a="nombre" ejecuta ACC.nombre(elemento, id)
let hojaRe = null, foco = null; // cómo volver a pintar el panel abierto; a qué elemento regresar

function abrir(html, repinta) {
  const s = $('#hoja'), nueva = !s.classList.contains('on'); if (nueva) foco = document.activeElement;
  hojaRe = repinta || null; $('#panel').innerHTML = html; s.classList.add('on'); s.setAttribute('aria-hidden', 'false'); document.body.classList.add('fijo');
  if (nueva || !repinta) $('#panel').scrollTop = 0;
  fotos($('#panel')); dibujaTodo($('#panel')); if (nueva) $('#panel').focus({ preventScroll: true });
}
function cerrar() { $('#hoja').classList.remove('on'); $('#hoja').setAttribute('aria-hidden', 'true'); document.body.classList.remove('fijo'); hojaRe = null; draft = null; draftIni = ''; if (foco && foco.isConnected) foco.focus({ preventScroll: true }); }
async function pideCerrar() {
  if (draft && cambioDraft()) { if (!await dialogo({ titulo: '¿Salir sin guardar?', texto: 'Lo que escribiste en este pedido se perderá.', ok: 'Salir sin guardar', no: 'Seguir editando', peligro: true })) return false; borraBorrador(); }
  cerrar(); return true;
}
const hd = (t, extra) => '<header class="ph"><h2>' + t + '</h2><div>' + (extra || '') + '<button class="ib" data-a="cerrar" aria-label="Cerrar">' + ico('x') + '</button></div></header>';

/* Diálogo propio: confirmaciones y capturas cortas. Resuelve true/false, o el valor del campo */
function dialogo(o) {
  return new Promise(ok => {
    const d = $('#dialogo'), antes = document.activeElement;
    d.innerHTML = '<form class="dg" role="alertdialog" aria-modal="true" aria-labelledby="dg-t"><h2 id="dg-t">' + esc(o.titulo) + '</h2>' + (o.texto ? '<p>' + esc(o.texto) + '</p>' : '') + (o.html || '') + '<div class="dgb">' + (o.solo ? '' : '<button type="button" class="btn" value="no">' + esc(o.no || 'Cancelar') + '</button>') + (o.alt ? '<button type="button" class="btn" value="alt">' + esc(o.alt) + '</button>' : '') + '<button type="submit" class="btn ' + (o.peligro ? 'rojo' : 'pri') + '">' + esc(o.ok || 'Entendido') + '</button></div></form>';
    d.classList.add('on'); const f = d.firstChild;
    const fin = v => { d.classList.remove('on'); d.innerHTML = ''; d.onkeydown = d.onclick = null; if (antes && antes.isConnected) antes.focus({ preventScroll: true }); ok(v); };
    f.onsubmit = e => { e.preventDefault(); const v = o.lee ? o.lee(f) : true; if (v === undefined) return; fin(v); };
    d.onclick = e => { const v = e.target.closest('button[value]'); if (v) fin(v.value === 'alt' ? 'alt' : false); else if (e.target === d) fin(false); };
    d.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); fin(false); } if (e.key === 'Tab') atrapa(e, f); };
    const c = f.querySelector('input,select,textarea') || f.querySelector('[type=submit]'); c.focus(); if (c.select) c.select();
  });
}
function atrapa(e, caja) { const L = $all('button,input,select,textarea,a[href],[tabindex="0"]', caja).filter(x => !x.disabled && x.offsetParent); if (!L.length) return; const a = L[0], z = L[L.length - 1]; if (e.shiftKey && (document.activeElement === a || document.activeElement === caja)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), Math.max(2200, m.length * 65)); }

/* Fragmentos que se repiten */
const campo = (t, html, nota) => '<label class="f"><span>' + t + '</span>' + html + (nota ? '<small>' + nota + '</small>' : '') + '</label>';
const seg = (a, ops, on, cls) => '<div class="seg ' + (cls || '') + '" role="group">' + ops.map(o => '<button type="button" data-a="' + a + '" data-id="' + esc(o[0]) + '" aria-pressed="' + (o[0] === on) + '">' + esc(o[1]) + (o[2] != null ? ' <em>' + o[2] + '</em>' : '') + '</button>').join('') + '</div>';
const opciones = (ops, on) => ops.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(v) + '"' + (v === on ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('');
const vacio = (t, m, btn) => '<div class="vacio"><b>' + t + '</b>' + (m ? '<p>' + m + '</p>' : '') + (btn || '') + '</div>';
const delta = (v, ant, inv) => { const c = cambio(v, ant); if (c == null) return ''; const s = Math.round(c * 100); return '<span class="delta ' + (!s ? '' : (s > 0) !== !!inv ? 'sube' : 'baja') + '">' + (s > 0 ? '▲ ' : s < 0 ? '▼ ' : '') + Math.abs(s) + '%</span>'; };
const dato = (t, v, m, a) => '<' + (a ? 'button type="button" data-a="' + a[0] + '" data-id="' + esc(a[1]) + '"' : 'div') + ' class="dato"><span>' + t + '</span><b>' + v + '</b>' + (m ? '<small>' + m + '</small>' : '') + '</' + (a ? 'button' : 'div') + '>';
const TONO = { nuevo: 'oro', anticipo: 'gris', apartado: 'arena', liquidar: 'cobre', confirmar: 'cobre', proceso: 'azul', recibido: 'azul', listo: 'verde', entregado: 'verde2', cancelado: 'gris' };
const chip = p => { const e = etapa(p); return '<span class="chip ' + TONO[e] + '">' + nomEtapa(e) + '</span>'; };
const btnWa = (tel, txt) => tel && tel10(tel).length >= 12 ? '<a class="ib" href="' + esc(wa(tel, txt)) + '" target="_blank" rel="noopener" aria-label="Escribir por WhatsApp">' + ico('wa') + '</a>' : '';
const btn = (a, t, id, cls) => '<button type="button" class="btn ' + (cls || '') + '" data-a="' + a + '"' + (id != null ? ' data-id="' + esc(id) + '"' : '') + '>' + t + '</button>';
