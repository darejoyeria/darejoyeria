/* Respaldos: archivo, copias automáticas del aparato y exportación a hojas de cálculo. */
'use strict';
/* ───── Copias automáticas (IndexedDB): una al día, se guardan las últimas 14 ───── */
function bd() { return new Promise((ok, no) => { const r = indexedDB.open(KEY + '_copias', 1); r.onupgradeneeded = () => r.result.createObjectStore('c', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
async function bdHaz(modo, f) { const d = await bd(); try { return await new Promise((ok, no) => { const t = d.transaction('c', modo), r = f(t.objectStore('c')); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); } finally { d.close(); } }
const copias = () => bdHaz('readonly', s => s.getAll()).then(L => L.sort((a, b) => b.id.localeCompare(a.id))).catch(() => []);
async function guardaCopia(id, motivo) {
  try {
    await bdHaz('readwrite', s => s.put({ id, motivo, n: S.pedidos.length, datos: JSON.stringify(paraRespaldo()) }));
    const L = await copias(); for (const c of L.slice(14)) await bdHaz('readwrite', s => s.delete(c.id)); return true;
  } catch (e) { return false; }
}
let ultimaFoto = '';
function fotoDiaria() { const h = hoy(); if (ultimaFoto === h || !S.pedidos.length) return; ultimaFoto = h; guardaCopia(h, 'Copia del día'); }

/* El link de la hoja lleva la clave: ya no viaja dentro del respaldo */
function paraRespaldo() { const o = clon(S); delete o.ajustes.webUrl; o.formato = 'dare-dueno'; o.version = VERSION; o.hecho = new Date().toISOString(); o.cuenta = { pedidos: S.pedidos.length, clientes: S.clientes.length, eventos: S.eventos.length, gastos: S.gastos.length }; return o; }
const textoRespaldo = () => JSON.stringify(paraRespaldo(), null, 1);

/* Entrega un archivo con lo que permita el aparato: descarga de la demo, compartir o descarga normal */
async function entregaArchivo(nombre, texto, tipo) {
  if (window.claude && window.claude.use) { const d = await window.claude.use('downloads').catch(() => null); if (!d) { toast('Aquí no se pueden descargar archivos'); return false; } try { await d.save({ filename: nombre, data: new Blob([texto], { type: tipo }) }); return true; } catch (e) { return false; } }
  try { const f = new File([texto], nombre, { type: tipo }); if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: nombre }); return true; } } catch (e) { if (e.name === 'AbortError') return false; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); return true;
}
async function exportar() { if (await entregaArchivo('respaldo-dare-' + hoy() + '.json', textoRespaldo(), 'application/json')) { S.respaldo = hoy(); escribe(); toast('Respaldo guardado'); render(); } }

/* Revisa el archivo antes de tocar nada */
function leeRespaldo(texto) {
  let d; try { d = JSON.parse(texto); } catch (e) { throw new Error('El archivo está dañado o no es un respaldo'); }
  if (!d || !Array.isArray(d.pedidos)) throw new Error('Ese archivo no es un respaldo de Daré Dueño');
  ['clientes', 'eventos', 'gastos', 'piezas'].forEach(k => { if (d[k] != null && !Array.isArray(d[k])) throw new Error('El respaldo tiene una parte dañada: ' + k); });
  if (d.pedidos.some(p => !p || !p.id)) throw new Error('El respaldo tiene pedidos dañados');
  if (d.cuenta && d.cuenta.pedidos !== d.pedidos.length) throw new Error('Al respaldo le faltan pedidos: el archivo se cortó');
  return normaliza(d);
}
/* modo 'combinar': suma lo que falte sin quitar nada. modo 'reemplazar': deja todo como en el respaldo */
async function restaura(d, modo) {
  if (S.pedidos.length || S.clientes.length) { if (!await guardaCopia(new Date().toISOString(), 'Antes de restaurar') && !await dialogo({ titulo: 'No pude guardar una copia de lo actual', texto: 'Si sigues, no podrás deshacer la restauración.', ok: 'Seguir', peligro: true })) return false; }
  if (modo === 'combinar') {
    const c = clon(d), ah = Date.now();
    /* Lo que hoy no está (aunque se haya borrado) regresa; lo que está en los dos lados se queda con lo más reciente */
    ['pedidos', 'clientes', 'eventos', 'gastos', 'piezas'].forEach(k => { const hay = new Set(S[k].map(x => x.id)); c[k].forEach(x => { if (!hay.has(x.id)) x.u = Math.max(ah, (S.borr[x.id] || 0) + 1, (x.web && S.borr['w:' + x.web] || 0) + 1); }); });
    aplicaPaquete(mezcla(paquete(S), Object.assign(paquete(c), { borr: {}, ajustes: {} })));
  } else {
    const url = S.ajustes.webUrl || d.ajustes.webUrl || '', av = S.ajustes.avisos, ah = Date.now(), viejos = S.borr;
    const n = normaliza(clon(d)); ['formato', 'version', 'hecho', 'cuenta'].forEach(k => delete n[k]);
    /* Lo que no está en el respaldo se marca como borrado, para que no regrese desde la hoja */
    ['pedidos', 'clientes', 'eventos', 'gastos', 'piezas'].forEach(k => { const hay = new Set(n[k].map(x => x.id)); S[k].forEach(x => { if (!hay.has(x.id)) { n.borr[x.id] = ah; if (x.web) n.borr['w:' + x.web] = ah; } }); n[k].forEach(x => { x.u = ah + 1; }); });
    for (const k in viejos) n.borr[k] = Math.max(n.borr[k] || 0, viejos[k]);
    n.ajustes.webUrl = url; n.ajustes.avisos = av; n.ajustes.u = ah; n.web.ids = Object.assign({}, S.web.ids, n.web.ids); S = n;
  }
  save(); return true;
}

/* ───── Exportar a Excel / Hojas de cálculo (CSV) ───── */
function csv(filas) { return '\ufeff' + filas.map(f => f.map(c => { let t = String(c == null ? '' : c); if (typeof c === 'string' && /^[=+\-@\t]/.test(t)) t = "'" + t; return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }).join(',')).join('\r\n'); }
const EXPORTA = {
  pedidos: () => [['Fecha', 'Cliente', 'Teléfono', 'Estado', 'Piezas', 'Total', 'Pagado', 'Saldo', 'Costo', 'Ganancia estimada', 'Costo confirmado', 'Entrega', 'Entregado el', 'Llegó por', 'Notas']].concat(S.pedidos.map(p => [p.creado, p.cliente, p.tel, nomEtapa(etapa(p)), p.items.map(i => (i.codigo ? i.codigo + ' ' : '') + i.nombre).join('; '), totalP(p), pagadoP(p), saldoP(p), costoP(p), totalP(p) - costoP(p), costoConfirmado(p) ? 'Sí' : 'No', p.entrega.fecha, p.fechaEntregado || '', p.origen, p.notas])),
  pagos: () => [['Fecha', 'Cliente', 'Tipo', 'Monto', 'Forma de pago', 'Piezas']].concat(pagosEn('0000', '9999').sort((a, b) => a.fecha.localeCompare(b.fecha)).map(x => [x.fecha, x.p.cliente, x.tipo, x.monto, x.metodo, resumenItems(x.p)])),
  clientes: () => [['Nombre', 'Teléfono', 'Compras', 'Total comprado', 'Debe', 'Última compra', 'Preferencias', 'Notas']].concat(listaClientes().map(x => [x.nombre, x.tel, x.compras, x.comp, x.debe, x.ultima, x.c.pref, x.c.notas])),
  gastos: () => [['Fecha', 'Categoría', 'Monto', 'Nota']].concat(S.gastos.slice().sort((a, b) => a.fecha.localeCompare(b.fecha)).map(g => [g.fecha, nomCat(g.cat), num(g.monto), g.nota]))
};
