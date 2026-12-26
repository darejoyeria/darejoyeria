/* Utilidades de pantalla y llamadas. */
import { transporte } from './red.js';
import { usuarioLimpio } from './reglas.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* En niveles y facturación, sin símbolo de moneda; en lo que se cobra y se paga, con símbolo */
export const num = c => { const n = Math.round(c) / 100; return n.toLocaleString('es-MX', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
export const pesos = c => (c < 0 ? '−$' : '$') + num(Math.abs(c));
export const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const nomMes = m => MES[+m.slice(5, 7) - 1] + (m.slice(0, 4) === String(new Date().getFullYear()) ? '' : ' ' + m.slice(0, 4));
export const may = s => s.charAt(0).toUpperCase() + s.slice(1);
export const fecha = x => { const d = typeof x === 'number' ? new Date(x) : new Date(x + 'T12:00:00'); return d.getDate() + ' ' + MES[d.getMonth()].slice(0, 3) + (d.getFullYear() === new Date().getFullYear() ? '' : ' ' + d.getFullYear()); };
export const hora = h => { const [a, b] = h.split(':'); return (a % 12 || 12) + ':' + b + (a < 12 ? ' am' : ' pm'); };
export const plural = (n, a, b) => n.toLocaleString('es-MX') + ' ' + (n === 1 ? a : b);
export const sinAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const coincide = (t, q) => { const h = sinAcento(t); return sinAcento(q).trim().split(/\s+/).every(w => h.includes(w)); };
export const wa = (tel, txt) => 'https://wa.me/' + (tel ? '52' + tel : '') + (txt ? '?text=' + encodeURIComponent(txt) : '');
export const clave = () => Date.now().toString(36) + '-' + Array.from(crypto.getRandomValues(new Uint8Array(8)), x => x.toString(16).padStart(2, '0')).join('');

export class ErrorServidor extends Error { constructor(codigo, texto) { super(texto); this.codigo = codigo; } }
export async function pide(metodo, accion, cuerpo) {
  let r; try { r = await transporte(metodo, accion, cuerpo); } catch { throw new ErrorServidor('red', navigator.onLine ? 'No se pudo conectar. Intenta otra vez' : 'Sin internet. Revisa tu conexión'); }
  if (r.estado !== 200) throw new ErrorServidor(r.d.error, r.d.texto || 'Algo falló. Intenta otra vez');
  return r.d;
}
export const manda = (a, c) => pide('POST', a, c);
/* La contraseña no sale del teléfono: se manda una llave derivada de ella */
export async function llave(usuario, pass) {
  const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(pass.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('dare-partners:' + usuarioLimpio(usuario)), iterations: 600000 }, k, 256);
  return Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
}
export function aviso(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('on'); clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('on'), Math.max(2400, t.length * 70)); }

let foco = null;
export function abre(titulo, html) {
  const h = $('#hoja'), p = $('#panel'); if (h.hidden) foco = document.activeElement;
  p.innerHTML = '<header><h2>' + titulo + '</h2><button type="button" class="ic" data-a="cierra" aria-label="Cerrar">' + ico('x') + '</button></header><div class="cuerpo">' + html + '</div>'; h.hidden = false; document.body.classList.add('fijo'); p.scrollTop = 0; p.focus({ preventScroll: true });
}
export function cierra() { $('#hoja').hidden = true; $('#panel').innerHTML = ''; document.body.classList.remove('fijo'); if (foco && foco.isConnected) foco.focus({ preventScroll: true }); }

const ICO = {
  inicio: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>', ventas: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>', catalogo: '<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18M9 3l3 18M15 3l-3 18"/>',
  comisiones: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>', perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.500-6.500 8-6.500s8 2.500 8 6.500"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', mas: '<path d="M12 5v14M5 12h14"/>',
  baja: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', comparte: '<path d="M12 15V3M8 7l4-4 4 4"/><path d="M8 11H6v10h12V11h-2"/>', puntos: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
  wa: '<path d="M20 12a8 8 0 0 1-11.800 7L4 20l1.100-4A8 8 0 1 1 20 12z"/><path d="M9 9.500c.3 2 2.400 4.200 4.500 4.600l1.200-1.200 1.800.9-.5 1.500c-3.600.3-7.600-3.600-7.300-7.300l1.500-.5.9 1.800z"/>'
};
export const ico = n => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + ICO[n] + '</svg>';
export const campo = (t, h, nota) => '<label class="f"><span>' + t + '</span>' + h + (nota ? '<small>' + nota + '</small>' : '') + '</label>';
export const boton = (a, t, id, c) => '<button type="button" class="btn ' + (c || '') + '" data-a="' + a + '"' + (id != null ? ' data-id="' + esc(id) + '"' : '') + '>' + t + '</button>';
export const opciones = (L, on) => L.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(v) + '"' + (v === on ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('');
export const pestanas = (a, L, on) => '<div class="seg" role="group">' + L.map(([k, t]) => '<button type="button" data-a="' + a + '" data-id="' + k + '" aria-pressed="' + (k === on) + '">' + t + '</button>').join('') + '</div>';
export const vacio = (t, m, b) => '<div class="vacio"><b>' + t + '</b><p>' + m + '</p>' + (b || '') + '</div>';
