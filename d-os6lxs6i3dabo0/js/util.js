/* Utilidades: fechas, dinero, texto e íconos. Sin estado. */
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const $all = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clon = o => JSON.parse(JSON.stringify(o));

/* Fechas: siempre texto 'aaaa-mm-dd' en hora local, igual que la app anterior */
const pad = n => (n < 10 ? '0' : '') + n;
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const hoy = () => ymd(new Date());
const pd = s => { const a = s.split('-'); return new Date(+a[0], a[1] - 1, +a[2]); };
const addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const addM = (s, n) => { const d = pd(s), dia = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return ymd(d); };
const diff = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
const esFecha = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const may = s => s.charAt(0).toUpperCase() + s.slice(1);
const fLarga = s => { const d = pd(s); return DIA[d.getDay()] + ' ' + d.getDate() + ' de ' + MES[d.getMonth()]; };
function fCorta(s) {
  if (!esFecha(s)) return '';
  const d = pd(s), n = diff(hoy(), s);
  if (n === 0) return 'Hoy'; if (n === 1) return 'Mañana'; if (n === -1) return 'Ayer';
  return d.getDate() + ' ' + MES[d.getMonth()].slice(0, 3) + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '');
}
function hora(h) { if (!h) return ''; const a = h.split(':'), H = +a[0]; return (H % 12 || 12) + ':' + a[1] + (H < 12 ? ' am' : ' pm'); }
function cuando(iso) { if (!iso) return ''; const d = new Date(iso); if (isNaN(d)) return ''; return fCorta(ymd(d)).toLowerCase() + ', ' + hora(pad(d.getHours()) + ':' + pad(d.getMinutes())); }

/* Dinero y números */
function num(v) { v = parseFloat(String(v).replace(/[^0-9.\-]/g, '')); return isNaN(v) ? 0 : v; }
function $$(n) { n = Math.round(+n || 0); return (n < 0 ? '−$' : '$') + Math.abs(n).toLocaleString('es-MX'); }
function $k(n) { n = +n || 0; const a = Math.abs(n), s = n < 0 ? '−$' : '$'; return a >= 1e6 ? s + (a / 1e6).toFixed(1).replace('.0', '') + ' M' : a >= 1e4 ? s + Math.round(a / 1e3) + ' mil' : s + Math.round(a).toLocaleString('es-MX'); }
const pct = n => Math.round(n * 100) + '%';
const plural = (n, uno, varios) => n + ' ' + (n === 1 ? uno : varios);
const suma = (L, f) => L.reduce((s, x) => s + f(x), 0);

const sinAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const llaveCli = n => String(n || '').trim().toLowerCase();
/* Busca todas las palabras, sin importar acentos ni mayúsculas */
const coincide = (texto, q) => { const h = sinAcento(texto); return sinAcento(q).trim().split(/\s+/).every(w => h.includes(w)); };
function tel10(t) { t = String(t || '').replace(/\D/g, ''); if (t.length === 10) t = '52' + t; return t; }
const wa = (t, txt) => 'https://wa.me/' + tel10(t) + (txt ? '?text=' + encodeURIComponent(txt) : '');

const ICO = {
  inicio: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  pedidos: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  agenda: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  clientes: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 4.8a3 3 0 0 1 0 6M18 14.6c1.8.7 3 2.6 3 5.4"/>',
  productos: '<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18M9 3l3 18M15 3l-3 18"/>',
  finanzas: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  partners: '<circle cx="8" cy="9" r="3"/><circle cx="16.5" cy="9" r="3"/><path d="M2.5 19.5c0-3 2.400-5 5.500-5 1.700 0 3.100.6 4.100 1.600M11.500 19.500c0-3 2.100-5 5-5s5 2 5 5"/>',
  config: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  mas: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  izq: '<path d="M15 18l-6-6 6-6"/>', der: '<path d="M9 6l6 6-6 6"/>',
  buscar: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>',
  wa: '<path d="M20 12a8 8 0 0 1-11.8 7L4 20l1.1-4A8 8 0 1 1 20 12z"/><path d="M9 9.5c.3 2 2.4 4.2 4.5 4.6l1.2-1.2 1.8.9-.5 1.5c-3.6.3-7.6-3.6-7.3-7.3l1.5-.5.9 1.8z"/>',
  alerta: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  pago: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', editar: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>',
  borrar: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', compartir: '<path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"/>'
};
const ico = n => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (ICO[n] || '') + '</svg>';
