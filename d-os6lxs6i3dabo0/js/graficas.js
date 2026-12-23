/* Gráficas en SVG, sin librerías. Se dibujan al ancho real y se leen también con teclado y lector de pantalla. */
'use strict';
const GR = {}; let grN = 0;
/* conf: {tipo:'barras'|'lineas', cortes:[{t,largo}], series:[{n,c,v:[],tenue}], alto, oscuro, titulo} */
function grafica(conf) { const id = 'gr' + (++grN); GR[id] = conf; return '<div class="graf' + (conf.oscuro ? ' osc' : '') + '" id="' + id + '" style="height:' + (conf.alto || 210) + 'px"></div>'; }
function leyenda(series) { return '<div class="ley">' + series.map(s => '<span><i style="background:' + s.c + '"></i>' + esc(s.n) + '</span>').join('') + '</div>'; }
function escala(max, min) { const r = (max - min) || 1, p = Math.pow(10, Math.floor(Math.log10(r / 3))), m = r / 3 / p, st = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p, L = []; for (let v = Math.floor(min / st) * st; v < max + st * .999; v += st) L.push(Math.round(v)); return L; }
const observa = new ResizeObserver(es => es.forEach(e => dibuja(e.target)));
function dibujaTodo(r) { $all('.graf', r).forEach(g => { if (GR[g.id]) observa.observe(g); }); for (const k in GR) if (!document.getElementById(k)) delete GR[k]; }
function dibuja(el) {
  const g = GR[el.id], W = el.clientWidth, H = el.clientHeight; if (!g || !W) return;
  const n = g.cortes.length, todo = g.series.reduce((L, s) => L.concat(s.v.filter(v => v != null)), []);
  const T = escala(Math.max(1, ...todo), Math.min(0, ...todo)), lo = T[0], hi = T[T.length - 1], f = g.fmt || $k;
  const izq = Math.max(...T.map(t => f(t).length)) * 6.6 + 10, ab = 24, ar = 10, x0 = izq, an = (W - izq - 8) / n, y = v => ar + (hi - v) / (hi - lo) * (H - ar - ab), cx = i => x0 + an * (i + .5);
  let o = T.map(t => '<line class="rej" x1="' + x0 + '" x2="' + (W - 8) + '" y1="' + y(t) + '" y2="' + y(t) + '"/><text class="eje" x="' + (x0 - 8) + '" y="' + (y(t) + 4) + '" text-anchor="end">' + f(t) + '</text>').join('');
  const cada = Math.ceil(n * 38 / (W - izq)) || 1;
  g.cortes.forEach((c, i) => { if (i % cada === 0) o += '<text class="eje" x="' + cx(i) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(c.t) + '</text>'; });
  if (g.tipo === 'lineas') g.series.forEach(s => {
    const P = s.v.map((v, i) => v == null ? null : [cx(i), y(v)]).filter(Boolean); if (!P.length) return;
    const d = P.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(''), u = P[P.length - 1];
    if (!s.tenue) o += '<path d="' + d + 'L' + u[0] + ' ' + y(0) + 'L' + P[0][0] + ' ' + y(0) + 'Z" fill="' + s.c + '" opacity=".12"/>';
    o += '<path d="' + d + '" fill="none" stroke="' + s.c + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
    if (!s.tenue) o += '<circle cx="' + u[0] + '" cy="' + u[1] + '" r="4.5" fill="' + s.c + '" class="aro"/>';
  });
  else { const k = g.series.length, b = Math.max(2, Math.min(22, (an * .72 - 2 * (k - 1)) / k)); g.series.forEach((s, j) => s.v.forEach((v, i) => { if (!v) return; const x = cx(i) - (b * k + 2 * (k - 1)) / 2 + j * (b + 2), a = y(Math.max(0, v)), h = Math.max(1, Math.abs(y(v) - y(0))), r = Math.min(4, b / 2, h), s1 = v > 0; o += '<path fill="' + s.c + '" d="' + (s1 ? 'M' + x + ' ' + (a + h) + 'V' + (a + r) + 'q0 ' + -r + ' ' + r + ' ' + -r + 'h' + (b - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'V' + (a + h) + 'Z' : 'M' + x + ' ' + a + 'V' + (a + h - r) + 'q0 ' + r + ' ' + r + ' ' + r + 'h' + (b - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + -r + 'V' + a + 'Z') + '"/>'; })); }
  o += '<line class="guia" y1="' + ar + '" y2="' + (H - ab) + '" x1="0" x2="0" visibility="hidden"/>';
  const tabla = '<div class="oculto"><table><caption>' + esc(g.titulo || '') + '</caption><tr><th></th>' + g.series.map(s => '<th>' + esc(s.n) + '</th>').join('') + '</tr>' + g.cortes.map((c, i) => '<tr><th>' + esc(c.largo || c.t) + '</th>' + g.series.map(s => '<td>' + (s.v[i] == null ? '' : (g.fmtT || $$)(s.v[i])) + '</td>').join('') + '</tr>').join('') + '</table></div>';
  el.innerHTML = '<svg width="' + W + '" height="' + H + '" tabindex="0" role="img" aria-label="' + esc(g.titulo || 'Gráfica') + '">' + o + '</svg><div class="tip" hidden></div>' + tabla;
  const svg = el.firstChild, tip = $('.tip', el), gu = $('.guia', el); let act = -1;
  const ver = i => { if (i < 0 || i >= n) { tip.hidden = true; gu.setAttribute('visibility', 'hidden'); act = -1; return; } act = i; gu.setAttribute('x1', cx(i)); gu.setAttribute('x2', cx(i)); gu.setAttribute('visibility', 'visible');
    tip.innerHTML = '<b>' + esc(g.cortes[i].largo || g.cortes[i].t) + '</b>' + g.series.map(s => s.v[i] == null ? '' : '<span><i style="background:' + s.c + '"></i>' + esc(s.n) + '<em>' + (g.fmtT || $$)(s.v[i]) + '</em></span>').join(''); tip.hidden = false; tip.style.left = Math.max(4, Math.min(W - tip.offsetWidth - 4, cx(i) - tip.offsetWidth / 2)) + 'px'; };
  svg.onpointermove = svg.onpointerdown = e => ver(Math.max(0, Math.min(n - 1, Math.floor((e.clientX - el.getBoundingClientRect().left - x0) / an))));
  svg.onpointerleave = svg.onblur = () => ver(-1);
  svg.onkeydown = e => { if (e.key === 'ArrowRight') { ver(Math.min(n - 1, act + 1)); e.preventDefault(); } if (e.key === 'ArrowLeft') { ver(Math.max(0, act - 1)); e.preventDefault(); } };
}
/* Lista de barras horizontales: nombre, valor y proporción */
const barras = L => { const mx = Math.max(1, ...L.map(x => x.v)); return '<div class="bars">' + L.map(x => '<div class="bh"' + (x.a ? ' data-a="' + x.a + '" data-id="' + esc(x.id) + '" role="button" tabindex="0"' : '') + '><span>' + esc(x.t) + (x.m ? '<small>' + esc(x.m) + '</small>' : '') + '</span><b>' + (x.f || $$(x.v)) + '</b><i><u style="width:' + Math.max(1, x.v / mx * 100) + '%"></u></i></div>').join('') + '</div>'; };
