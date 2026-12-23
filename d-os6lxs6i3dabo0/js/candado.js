/* Candado con PIN de este aparato (heredado; el PIN que ya tenías sigue sirviendo).
   Es una comodidad para que nadie curiosee tu teléfono. NO es la seguridad de tus datos en internet:
   esa la da el servidor (contraseña y aparatos autorizados, en Configuración).
   Se guarda solo aquí, como SHA-256 con sal; nunca en la hoja ni en los respaldos. */
'use strict';
var LK=DEMO?'dare_dueno_demo_candado':'dare_dueno_candado',LK_VISTO=LK+'_visto';
var lk={modo:'',pin:'',nuevo:'',luego:null,abierto:false};
function leeCandado(){try{var c=JSON.parse(localStorage.getItem(LK));return c&&c.h?c:null;}catch(e){return null;}}
function guardaCandado(c){try{localStorage.setItem(LK,JSON.stringify(c));}catch(e){toast('No se pudo guardar');}}
function hex(b){return Array.prototype.map.call(new Uint8Array(b),function(x){return ('0'+x.toString(16)).slice(-2);}).join('');}
function hashPin(sal,pin){return crypto.subtle.digest('SHA-256',new TextEncoder().encode(sal+':'+pin)).then(hex);}
function nuevaSal(){var a=new Uint8Array(16);crypto.getRandomValues(a);return hex(a.buffer);}
function pintaPins(){
  $('#lmsg').textContent={entrar:'Escribe tu PIN',actual:'Escribe tu PIN actual',crear:'Crea un PIN de 4 números',confirmar:'Escríbelo otra vez'}[lk.modo]||'';
  $('#pins').innerHTML=[0,1,2,3].map(function(i){return '<i class="'+(i<lk.pin.length?'f':'')+'"></i>';}).join('');
  $('#lcancel').style.display=lk.modo==='entrar'?'none':'';
  $('#lolvide').style.display=lk.modo==='entrar'||lk.modo==='actual'?'':'none';
}
function pedirPin(modo,luego){lk.modo=modo;lk.pin='';lk.nuevo='';lk.luego=luego||null;lk.abierto=true;$('#lerr').textContent='';$('#lock').classList.add('on');pintaPins();esperaBloqueo();}
function cierraPin(){lk.abierto=false;lk.modo='';lk.pin='';$('#lock').classList.remove('on');}
function bloquear(){if(leeCandado()&&!(lk.abierto&&lk.modo==='entrar'))pedirPin('entrar');}
function quitarPin(){try{localStorage.removeItem(LK);}catch(e){}toast('PIN quitado');render();}
function sacude(msg){var p=$('#pins');$('#lerr').textContent=msg||'';p.classList.add('shake');setTimeout(function(){p.classList.remove('shake');lk.pin='';pintaPins();},380);}
function esperaBloqueo(){
  var c=leeCandado(),bs=document.querySelectorAll('#kp button'),falta=c&&c.hasta?c.hasta-Date.now():0;
  [].forEach.call(bs,function(b){b.disabled=falta>0;});
  if(falta>0){$('#lerr').textContent='Demasiados intentos. Espera '+Math.ceil(falta/1000)+' s';clearTimeout(esperaBloqueo.t);esperaBloqueo.t=setTimeout(esperaBloqueo,1000);}
  else if(c&&c.hasta){c.hasta=0;guardaCandado(c);$('#lerr').textContent='';}
}
function teclaPin(k){
  if(k==='⌫'){lk.pin=lk.pin.slice(0,-1);pintaPins();return;}
  if(lk.pin.length>=4)return;lk.pin+=k;pintaPins();if(lk.pin.length<4)return;
  var pin=lk.pin;
  if(lk.modo==='crear'){
    if(/^(\d)\1{3}$/.test(pin)||'0123456789'.indexOf(pin)>=0||'9876543210'.indexOf(pin)>=0){sacude('Ese PIN es muy fácil, usa otro');return;}
    lk.nuevo=pin;lk.modo='confirmar';setTimeout(function(){lk.pin='';pintaPins();},150);return;}
  if(lk.modo==='confirmar'){
    if(pin!==lk.nuevo){lk.modo='crear';sacude('No coinciden, empieza otra vez');return;}
    var sal=nuevaSal(),ant=leeCandado();
    hashPin(sal,pin).then(function(h){guardaCandado({s:sal,h:h,min:ant&&ant.min||15,mal:0,hasta:0});try{localStorage.setItem(LK_VISTO,'1');}catch(e){}
      ultimoDesbloqueo=Date.now();cierraPin();toast('PIN guardado');render();});
    return;}
  var c=leeCandado();if(!c){cierraPin();return;}
  hashPin(c.s,pin).then(function(h){
    if(h===c.h){c.mal=0;c.hasta=0;guardaCandado(c);ultimoDesbloqueo=Date.now();var f=lk.luego;cierraPin();if(f)f();return;}
    c.mal=(c.mal||0)+1;if(c.mal>=5){c.hasta=Date.now()+30000*Math.pow(2,Math.min(c.mal-5,5));}guardaCandado(c);
    sacude(c.mal>=5?'':'PIN incorrecto');esperaBloqueo();
  });
}
var ultimoDesbloqueo=0,salioA=0;
function candadoSalio(){salioA=Date.now();}
function candadoRegresa(){var c=leeCandado();if(c&&salioA&&Date.now()-salioA>=(c.min||15)*60000)bloquear();}
$('#kp').innerHTML=['1','2','3','4','5','6','7','8','9','','0','⌫'].map(function(k){return k?'<button type="button" data-k="'+k+'" aria-label="'+(k==='⌫'?'Borrar':k)+'">'+k+'</button>':'<span></span>';}).join('');
$('#kp').addEventListener('click',function(e){var b=e.target.closest('button');if(b&&!b.disabled)teclaPin(b.getAttribute('data-k'));});
$('#lcancel').addEventListener('click',function(){if(lk.modo!=='entrar')cierraPin();});
$('#lolvide').addEventListener('click',async function(){
  if(!await dialogo({titulo:'¿Borrar los datos de este aparato?',texto:'Para quitar un PIN olvidado hay que borrar lo guardado aquí. Tus pedidos regresan si están en tu hoja de Google, en otro aparato o en un respaldo.',ok:'Continuar',peligro:true}))return;
  if(!await dialogo({titulo:'Última confirmación',texto:conectado()&&S.sinc?'La última copia en tu hoja es de '+cuando(S.sinc)+'.':'Este aparato no tiene copia en tu hoja. Si no hiciste un respaldo, perderás todo.',ok:'Borrar datos',peligro:true}))return;
  try{[KEY,KEY_ANTES,KEY_BORRADOR,KEY_SESION,LK].forEach(function(k){localStorage.removeItem(k);});}catch(e){}
  await new Promise(function(ok){var r=indexedDB.deleteDatabase(KEY+'_copias');r.onsuccess=r.onerror=r.onblocked=ok;});location.reload();
});
