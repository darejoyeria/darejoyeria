/* Descargar el portal como app. En Android lo instala el navegador con un toque; en iPhone solo se puede con los pasos de Safari. */
import { esc, abre, cierra, aviso, boton, ico } from './base.js';

const DIR = 'darejoyeria.com/partners', GUARDA = 'dare_partners_app'; // 'si' = ya la tiene, 'luego' = no la quiere en Inicio
const lee = () => { try { return localStorage.getItem(GUARDA); } catch { return null; } }, guarda = v => { try { localStorage.setItem(GUARDA, v); } catch {} };
const enApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const ua = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), ANDROID = /Android/.test(ua);
/* Abierto dentro de Instagram, Facebook, TikTok u otra app: desde ahí no se puede instalar */
const DENTRO = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|BytedanceWebview|; wv\)/i.test(ua) || (IOS && !/Safari\//.test(ua));

let aviso1 = null, alCambiar = () => {};
export function preparaInstalar(f) { alCambiar = f; }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); aviso1 = e; if (lee() === 'si') { try { localStorage.removeItem(GUARDA); } catch {} alCambiar(); } });
addEventListener('appinstalled', () => { aviso1 = null; guarda('si'); cierra(); alCambiar(); aviso('Listo. Búscala en tu pantalla de inicio'); });

const cuerpo = b => '<div class="app"><img src="icono-192.png" width="56" height="56" alt=""><div><h2>Lleva Daré Partners en tu celular</h2><p>Se pone en tu pantalla de inicio y la abres como cualquier app.</p></div></div><div class="acciones">' + b + '</div>';
export const tarjetaInstalar = lugar => enApp() || lee() === 'si' || (lugar === 'inicio' && lee() === 'luego') ? '' : '<section class="tarjeta instalar">' + cuerpo(boton('descargar', ico('baja') + 'Descargar', null, 'pri') + (lugar === 'inicio' ? boton('descargar-luego', 'Ahora no') : '')) + '</section>';

const lista = L => '<ol class="pasos">' + L.map(x => '<li><span>' + x + '</span></li>').join('') + '</ol>';
const PASOS_IOS = ['Toca <b>Compartir</b> ' + ico('comparte') + '. Si no lo ves, toca primero los tres puntos junto a la dirección.', 'Baja y toca <b>Agregar a inicio</b>. En algunos iPhone dice "Agregar a la pantalla de inicio".', 'Deja encendido <b>Abrir como app web</b>, si aparece, y toca <b>Agregar</b>.'];
const PASOS_ANDROID = ['Toca los <b>tres puntos</b> ' + ico('puntos') + ' arriba a la derecha.', 'Toca <b>Agregar a la pantalla principal</b> o <b>Instalar app</b>.', 'Confirma con <b>Instalar</b>.'];
export async function descargar(usuario) {
  if (aviso1) { const e = aviso1; aviso1 = null; e.prompt(); const r = await e.userChoice; if (r.outcome !== 'accepted') aviso('Puedes descargarla después desde Perfil'); return; }
  const fin = '<p class="nota">La primera vez que la abras, entra con tu usuario <b>' + esc(usuario) + '</b> y tu contraseña. Después ya no te los pide cada vez.</p>', copia = boton('copia', 'Copiar dirección', 'https://' + DIR + '/');
  if (DENTRO) return abre('Ábrela en tu navegador', '<p>Estás viendo esto dentro de otra app, y desde aquí no se puede descargar.</p>' + lista(['Toca <b>Copiar dirección</b>.', 'Abre <b>' + (IOS ? 'Safari' : 'Chrome') + '</b> y pégala arriba.', 'Entra y toca <b>Descargar</b> otra vez.']) + copia);
  if (IOS) return abre('Descargar en tu iPhone', '<p>Son tres toques, con esta página abierta en Safari.</p>' + lista(PASOS_IOS) + fin);
  if (ANDROID) return abre('Descargar en tu Android', '<p>Son tres toques, con esta página abierta en Chrome.</p>' + lista(PASOS_ANDROID) + fin);
  abre('Descargar en tu celular', '<p>Abre <b>' + DIR + '</b> en tu celular y toca Descargar. Estos son los pasos.</p><h3>iPhone, en Safari</h3>' + lista(PASOS_IOS) + '<h3>Android, en Chrome</h3><p>Se descarga con un toque. Si no aparece el aviso:</p>' + lista(PASOS_ANDROID) + copia);
}
export const luego = () => { guarda('luego'); alCambiar(); aviso('La encuentras cuando quieras en Perfil'); };
