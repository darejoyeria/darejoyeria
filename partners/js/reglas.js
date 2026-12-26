/* Reglas comerciales de Daré Partners. Funciones puras, sin red ni base de datos.
   Las usan el servidor (que decide) y el portal (que solo muestra). Todo el dinero va en centavos enteros. */

export const ZONA = 'America/Chihuahua';

/* Propuesta inicial. Los valores vigentes viven en la base de datos y se cambian desde Daré Dueño. */
export const NIVELES_INICIALES = [
  { k: 'bronce', nombre: 'Bronce', desde: 1, pct: 8 },
  { k: 'plata', nombre: 'Plata', desde: 5000, pct: 10 },
  { k: 'oro', nombre: 'Oro', desde: 11000, pct: 12 },
  { k: 'diamante', nombre: 'Diamante', desde: 20000, pct: 18 }
];

export const CLASES = {
  plata: 'Plata .925', acero: 'Acero inoxidable', laminado: 'Oro laminado 18K',
  oro_nacional: 'Oro sólido nacional', oro_italiano: 'Oro italiano', oro_otro: 'Oro de otro origen', otro: 'Otro material'
};

/* A qué grupo pertenece una pieza del catálogo */
export function claseDe(p) {
  const m = String(p.material || '').toLowerCase(), o = String(p.origen || '').toLowerCase();
  if (/lamin/.test(m)) return 'laminado';
  if (/oro/.test(m)) return /italian/.test(o) ? 'oro_italiano' : /nacional/.test(o) ? 'oro_nacional' : 'oro_otro';
  if (/plata/.test(m)) return 'plata';
  if (/acero/.test(m)) return 'acero';
  return 'otro';
}

export const centavos = pesos => Math.round((Number(pesos) || 0) * 100);
export const suma = (L, f) => L.reduce((s, x) => s + f(x), 0);

/* ───── Niveles y comisión ───── */
/* El nivel lo da la facturación del mes: el más alto cuyo mínimo ya se alcanzó. */
export function nivelDe(facturacion, niveles) {
  const L = niveles.slice().sort((a, b) => a.desde - b.desde);
  let i = 0;
  L.forEach((n, k) => { if (facturacion >= centavos(n.desde)) i = k; });
  const sig = L[i + 1] || null;
  return { nivel: L[i], indice: i, siguiente: sig, falta: sig ? centavos(sig.desde) - facturacion : 0 };
}
/* El porcentaje se aplica a TODO lo vendido en el mes. Si un material tiene tope, se usa el menor de los dos.
   porClase: { plata: centavos, … }  topes: { oro_nacional: 8, … } */
export function comisionDe(porClase, pct, topes) {
  let t = 0;
  for (const c in porClase) {
    const tope = topes && topes[c] != null && topes[c] !== '' ? Number(topes[c]) : null;
    t += porClase[c] * Math.round((tope == null ? pct : Math.min(pct, tope)) * 100);
  }
  return Math.round(t / 10000);
}
export function juntaClases(L) { const r = {}; L.forEach(m => { for (const c in m) r[c] = (r[c] || 0) + m[c]; }); return r; }
export function calcula(ventas, niveles, topes) {
  const facturacion = suma(ventas, v => v.elegible), n = nivelDe(facturacion, niveles);
  return { facturacion, pedidos: ventas.length, nivel: n.nivel, siguiente: n.siguiente, falta: n.falta, pct: n.nivel.pct,
    comision: comisionDe(juntaClases(ventas.map(v => v.clases)), n.nivel.pct, topes) };
}

/* Reparte un importe entre los materiales de un pedido, sin perder centavos */
export function reparte(porClase, neto) {
  const total = suma(Object.values(porClase), x => x), k = Object.keys(porClase).filter(c => porClase[c] > 0), r = {};
  if (!total || neto <= 0) return r;
  let queda = neto;
  k.forEach((c, i) => { const x = i === k.length - 1 ? queda : Math.round(porClase[c] * neto / total); r[c] = x; queda -= x; });
  return r;
}

/* ───── Meses de comisión ───── */
export function fechaHora(ms) {
  const p = {};
  new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; });
  return { fecha: p.year + '-' + p.month + '-' + p.day, hora: p.hour + ':' + p.minute, periodo: p.year + '-' + p.month };
}
export function mueveMes(periodo, n) { const [a, m] = periodo.split('-').map(Number), d = new Date(Date.UTC(a, m - 1 + n, 1)); return d.toISOString().slice(0, 7); }
export function ultimoDia(periodo) { const [a, m] = periodo.split('-').map(Number); return periodo + '-' + String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2, '0'); }
/* ¿Ya pasó la hora límite del último día de ese mes? */
export function yaCerro(periodo, ms, horaCorte) { const f = fechaHora(ms); return f.fecha + 'T' + f.hora >= ultimoDia(periodo) + 'T' + horaCorte; }
/* Lo que se confirma después de la hora límite cuenta para el mes siguiente */
export function periodoDe(ms, horaCorte) { const p = fechaHora(ms).periodo; return yaCerro(p, ms, horaCorte) ? mueveMes(p, 1) : p; }

/* ───── Promoción de quincena ─────
   Copia EXACTA de la regla de la página (index.html) y del Apps Script de pedidos. Si cambia allá, cambia aquí. */
export const PROMO = { pct: 20, piezas: 20 };
export function esDiaPromo(f) { const d = +f.slice(8, 10); return d === 15 || f === ultimoDia(f.slice(0, 7)); }
function semilla(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function azar(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function aplicaPromo(data, hoy) {
  data.forEach(p => { if (!p.tallas) return; const hay = p.tallas.filter(t => !t.agotado); if (hay.length) p.tallas = hay; else p.agotado = true; });
  if (!esDiaPromo(hoy)) return data;
  const cand = data.filter(p => !p.agotado && !p.ejemplo && (p.imagen || p.thumb) && (p.precio != null || (p.tallas && p.tallas.length)))
    .sort((a, b) => a.codigo < b.codigo ? -1 : a.codigo > b.codigo ? 1 : 0);
  const rnd = azar(semilla('dare-' + hoy)), elegidas = [], tipos = {};
  for (let n = 0; n < 4000 && elegidas.length < PROMO.piezas && cand.length; n++) {
    const p = cand[Math.floor(rnd() * cand.length)];
    if (elegidas.indexOf(p) !== -1 || (tipos[p.tipo] && n < 3000)) continue;
    elegidas.push(p); tipos[p.tipo] = 1;
  }
  const baja = v => Math.round(v * (100 - PROMO.pct) / 100);
  elegidas.forEach(p => { p.promo = true; if (p.precio != null) p.precio = baja(p.precio); (p.tallas || []).forEach(t => { if (t.precio != null) t.precio = baja(t.precio); }); });
  return data;
}

/* ───── Estados de una venta ───── */
export const ESTADOS = { pendiente: 'Pendiente', revision: 'En revisión', esperando: 'Esperando pago', pagada: 'Pagada', entregada: 'Entregada', cancelada: 'Cancelada' };
export const CANALES = ['WhatsApp', 'Instagram', 'Facebook', 'En persona', 'Catálogo digital', 'Recomendación'];
export const SEGUIMIENTO = { nuevo: 'Nuevo', contactado: 'Contactado', interesado: 'Interesado', compro: 'Compró', perdido: 'No le interesó' };

/* Usuario normalizado y teléfono de 10 dígitos */
export const usuarioLimpio = u => String(u || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9._-]/g, '');
/* Nombre para su enlace: sin acentos, espacios ni mayúsculas */
export const aliasLimpio = s => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s_.]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-{2,}/g, '-').replace(/^-|-$/g, '');
export function tel10(t) {
  let s = String(t || '').replace(/\D/g, ''); if (!s) return '';
  if (s.length === 13 && s.startsWith('521')) s = s.slice(3); else if (s.length === 12 && s.startsWith('52')) s = s.slice(2);
  return s.length === 10 ? s : null;
}
export function clabeOk(c) { if (!/^\d{18}$/.test(c)) return false; let s = 0; for (let i = 0; i < 17; i++) s += (+c[i] * [3, 7, 1][i % 3]) % 10; return (10 - s % 10) % 10 === +c[17]; }
