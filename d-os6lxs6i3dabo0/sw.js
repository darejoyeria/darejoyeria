/* Daré Dueño: funciona sin internet */
var C='dare-dueno-v1';
var SHELL=['./','./index.html','./manifest.json','../logo.png','../apple-touch-icon.png','../favicon.png'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(C).then(function(c){return c.addAll(SHELL);}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==C;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));});
function clave(req){var u=new URL(req.url);u.search='';return u.href;}
function deRed(req,t){return new Promise(function(ok,no){var tm=t?setTimeout(no,t):0;fetch(req,{cache:'no-store'}).then(function(r){clearTimeout(tm);if(r&&(r.ok||r.type==='opaque'))ok(r);else no();}).catch(function(){clearTimeout(tm);no();});});}
self.addEventListener('fetch',function(e){
  var req=e.request;if(req.method!=='GET')return;
  var u=new URL(req.url),k=clave(req);
  var esApp=req.mode==='navigate'||/\/(index\.html|manifest\.json|sw\.js)?$/.test(u.pathname)&&u.origin===location.origin&&u.pathname.indexOf(new URL('./',location.href).pathname)===0;
  var esCat=u.origin===location.origin&&/\/productos\.json$/.test(u.pathname);
  var esFoto=u.origin===location.origin&&/\/(t|p|b|fotos|tipos|tipos_oro)\//.test(u.pathname);
  var esFuente=/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(esApp||esCat){ /* primero internet, si no hay: lo guardado */
    e.respondWith(caches.open(C).then(function(c){return deRed(req,esCat?8000:4000).then(function(r){c.put(k,r.clone());return r;}).catch(function(){return c.match(k).then(function(m){return m||(req.mode==='navigate'?c.match(new URL('./',location.href).href):null)||Response.error();});});}));
  }else if(esFoto||esFuente||u.origin===location.origin){ /* lo guardado al instante y se actualiza por detrás */
    e.respondWith(caches.open(C).then(function(c){return c.match(k).then(function(m){var red=fetch(req).then(function(r){if(r&&(r.ok||r.type==='opaque'))c.put(k,r.clone());return r;}).catch(function(){return m||Response.error();});return m||red;});}));
  }
});
