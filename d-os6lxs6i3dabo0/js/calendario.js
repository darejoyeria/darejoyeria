/* Agregar entregas y recordatorios al calendario del teléfono (.ics).
   Lógica heredada de la app anterior, sin cambios: UID fijo por registro (si se repite, actualiza el evento),
   hora local, sin montos ni teléfonos. */
'use strict';
function icsTxt(s){return String(s==null?'':s).replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n');}
function icsDobla(l){var out=[],cur='',n=0;for(var ch of (l.match(/\\.|[\s\S]/gu)||[])){var b=unescape(encodeURIComponent(ch)).length;if(n+b>(out.length?74:75)){out.push(cur);cur='';n=0;}cur+=ch;n+=b;}out.push(cur);return out.join('\r\n ');}
function icsUTC(d){return d.getUTCFullYear()+pad(d.getUTCMonth()+1)+pad(d.getUTCDate())+'T'+pad(d.getUTCHours())+pad(d.getUTCMinutes())+pad(d.getUTCSeconds())+'Z';}
function icsArma(x){
  var f=x.fecha.replace(/-/g,''),L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Dare Joyeria//Dare Dueno//ES','CALSCALE:GREGORIAN','METHOD:PUBLISH','BEGIN:VEVENT',
    'UID:'+x.uid,'DTSTAMP:'+icsUTC(new Date()),'SEQUENCE:'+Math.floor((x.u||Date.now())/1000),'LAST-MODIFIED:'+icsUTC(new Date(x.u||Date.now()))];
  if(x.hora){var a=x.hora.split(':'),ini=pd(x.fecha);ini.setHours(+a[0],+a[1]||0,0,0);var fin=new Date(ini.getTime()+3600000);
    if(x.fin){var z=x.fin.split(':');fin=pd(x.fin<=x.hora?addD(x.fecha,1):x.fecha);fin.setHours(+z[0],+z[1]||0,0,0);} // si termina antes de lo que empieza, es al día siguiente
    var loc=function(d){return ymd(d).replace(/-/g,'')+'T'+pad(d.getHours())+pad(d.getMinutes())+'00';};
    L.push('DTSTART:'+loc(ini),'DTEND:'+loc(fin));}
  else{L.push('DTSTART;VALUE=DATE:'+f,'DTEND;VALUE=DATE:'+addD(x.fecha,1).replace(/-/g,''));}
  L.push('SUMMARY:'+icsTxt(x.titulo));
  if(x.lugar)L.push('LOCATION:'+icsTxt(x.lugar));
  if(x.desc)L.push('DESCRIPTION:'+icsTxt(x.desc));
  L.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+icsTxt(x.titulo),'TRIGGER:'+(x.hora?'-PT1H':'PT9H'),'END:VALARM','END:VEVENT','END:VCALENDAR');
  return L.map(icsDobla).join('\r\n')+'\r\n';
}
function icsPedido(d){
  var pz=(d.items||[]).map(function(i){return '- '+(i.nombre||'Pieza')+(i.codigo?' ('+i.codigo+')':'');}).join('\n');
  var desc=[pz?'Piezas:\n'+pz:'',d.entrega.tipo==='punto'?'Punto medio':'A domicilio',d.notas?'Notas: '+d.notas:''].filter(Boolean).join('\n\n');
  return icsArma({uid:'entrega-'+d.id+'@darejoyeria.com',u:d.u,fecha:d.entrega.fecha,hora:d.entrega.hora,titulo:'Entrega: '+(d.cliente||'cliente'),lugar:d.entrega.lugar,desc:desc});
}
function icsEvento(e){return icsArma({uid:'rec-'+e.id+'@darejoyeria.com',u:e.u,fecha:e.fecha,hora:e.hora,fin:e.fin,titulo:e.titulo,desc:e.nota});}
function icsAbre(txt, nombre) {
  if (DEMO) return icsComparte(txt, nombre);
  try { window.location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(txt); } catch (e) { icsComparte(txt, nombre); }
}
const icsComparte = (txt, nombre) => entregaArchivo(nombre, txt, 'text/calendar');
const icsNombre = p => 'entrega-' + (sinAcento(p.cliente || 'pedido').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pedido') + '.ics';
