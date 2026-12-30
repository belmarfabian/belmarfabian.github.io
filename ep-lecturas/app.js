/* Lecturas de la revista Estudios Públicos.
   Todo se calcula en el navegador a partir de datos.js (lecturas por texto y mes). */
(function () {
  'use strict';
  var D = window.EP_DATOS;
  if (!D) { document.getElementById('frase').textContent = 'No se pudieron cargar los datos.'; return; }

  // ------------------------------------------------------------------ utilidades
  var $ = function (q, el) { return (el || document).querySelector(q); };
  var $$ = function (q, el) { return Array.prototype.slice.call((el || document).querySelectorAll(q)); };
  function agrega(el, k) {
    if (k == null || k === false) return;
    if (Array.isArray(k)) k.forEach(function (x) { agrega(el, x); });
    else el.appendChild(k.nodeType ? k : document.createTextNode(String(k)));
  }
  function h(tag, at) {
    var el = document.createElement(tag), k;
    if (at) for (k in at) {
      var v = at[k];
      if (v == null || v === false) continue;
      if (k === 'cls') el.className = v;
      else if (k === 'txt') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (var i = 2; i < arguments.length; i++) agrega(el, arguments[i]);
    return el;
  }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function s(tag, at) {
    var el = document.createElementNS(SVGNS, tag), k;
    if (at) for (k in at) if (at[k] != null) el.setAttribute(k, at[k]);
    for (var i = 2; i < arguments.length; i++) if (arguments[i] != null) el.appendChild(arguments[i]);
    return el;
  }
  function num(n) { var x = String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (n < 0 ? '−' : '') + x; }
  function dec(x, d) { return x.toFixed(d == null ? 1 : d).replace('.', ','); }
  function pct(x, d) { return isFinite(x) ? dec(x * 100, d == null ? 1 : d) + ' %' : '–'; }
  function corto(n) { return n >= 1e6 ? String(+(n / 1e6).toFixed(2)).replace('.', ',') + ' M' : n >= 1e4 ? num(n / 1e3) + ' mil' : num(n); }
  function norm(x) { return String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function mediana(a) { if (!a.length) return 0; var b = a.slice().sort(function (x, y) { return x - y; }), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; }
  function ticks(max, n, entero) {
    var bruto = max / n, p = Math.pow(10, Math.floor(Math.log10(bruto))), f = bruto / p;
    var paso = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
    if (entero && paso < 1) paso = 1;
    var out = [], v = 0;
    while (v < max - paso * 1e-9) { out.push(Math.round(v * 1e6) / 1e6); v += paso; }
    out.push(Math.round(v * 1e6) / 1e6);
    if (out.length < 2) out.push(paso);
    return out;
  }
  function bajaCSV(nombre, cab, filas) {
    var esc = function (v) { v = v == null ? '' : String(v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var txt = '\ufeff' + [cab].concat(filas).map(function (r) { return r.map(esc).join(';'); }).join('\r\n');
    var url = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
    var a = h('a', { href: url, download: nombre }); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
  }

  // ------------------------------------------------------------------ datos
  var MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var MES3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var NM = D.meses.length;
  var AM = D.meses.map(function (m) { return +m.slice(0, 4); }), MM = D.meses.map(function (m) { return +m.slice(5, 7) - 1; });
  function mesCorto(i) { return MES3[MM[i]] + ' ' + AM[i]; }
  function mesLargo(i) { return MES[MM[i]] + ' de ' + AM[i]; }
  function fechaLarga(f) { return (+f.slice(8, 10)) + ' de ' + MES[+f.slice(5, 7) - 1] + ' de ' + f.slice(0, 4); }
  var ANIOS = AM.filter(function (a, i) { return AM.indexOf(a) === i; });
  var iniA = {}, finA = {};
  AM.forEach(function (a, i) { if (iniA[a] == null) iniA[a] = i; finA[a] = i; });

  function denso(arr, o) { var a = new Int32Array(NM); for (var k = 0; k < arr.length; k++) a[o + k] = arr[k]; return a; }
  var T = D.textos.map(function (t) {
    var xv = new Int32Array(NM), xd = new Int32Array(NM);
    for (var k = 0; k < t.x.length; k += 3) { xv[t.x[k]] = t.x[k + 1]; xd[t.x[k]] = t.x[k + 2]; }
    return { id: t.i, t: t.t, u: t.u, s: t.s, n: t.n, a: t.a, f: t.f, k: t.k, v: denso(t.v, t.o), d: denso(t.d, t.o), xv: xv, xd: xd,
      busca: norm(t.t + ' ' + t.u.map(function (i) { return D.autores[i]; }).join(' ')) };
  });
  var NUMS = D.numeros.map(function (n) { return { i: n.i, n: n.n, a: n.a, f: n.f, toc: denso(n.toc, n.ot), gal: denso(n.gal, n.og), et: n.n + ' (' + n.a + ')' }; });
  var AMIN = Math.min.apply(null, T.map(function (t) { return t.a; })), AMAX = Math.max.apply(null, T.map(function (t) { return t.a; }));
  var autorPorNombre = {}, clavePorNombre = {};
  D.autores.forEach(function (a, i) { autorPorNombre[norm(a)] = i; });
  D.claves.forEach(function (a, i) { clavePorNombre[norm(a)] = i; });
  function autoresTxt(t, max) {
    var n = t.u.map(function (i) { return D.autores[i]; });
    if (!n.length) return '';
    if (max && n.length > max) return n[0] + ' y otros';
    return n.length > 1 ? n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1] : n[0];
  }
  var URL_TEXTO = 'https://estudiospublicos.cl/index.php/cep/article/view/';

  // ------------------------------------------------------------------ estado
  var DEF = { d: 0, h: NM - 1, m: 'l', tr: 'todo', sec: [], pd: AMIN, ph: AMAX, num: -1, au: -1, cl: -1, q: '', pf: 'dec', pc: 'al', pm: 'suma', rk: 'textos', ep: 'tot', x: 0 };
  var S = {};
  var UI = { rn: 20, ord: {}, mesesTabla: false, epocaTabla: false };
  var MEDIDA = { l: 'Lecturas', v: 'Visitas', d: 'Descargas' };
  function porDefecto() { var k, o = {}; for (k in DEF) o[k] = Array.isArray(DEF[k]) ? [] : DEF[k]; return o; }

  function aHash() {
    var p = [];
    if (S.d !== DEF.d || S.h !== DEF.h) p.push('p=' + D.meses[S.d] + '_' + D.meses[S.h]);
    if (S.m !== DEF.m) p.push('m=' + S.m);
    if (S.tr !== DEF.tr) p.push('tr=' + S.tr);
    if (S.sec.length) p.push('s=' + S.sec.join('.'));
    if (S.pd !== DEF.pd || S.ph !== DEF.ph) p.push('pub=' + S.pd + '_' + S.ph);
    if (S.num >= 0) p.push('n=' + NUMS[S.num].i);
    if (S.au >= 0) p.push('a=' + encodeURIComponent(D.autores[S.au]));
    if (S.cl >= 0) p.push('k=' + encodeURIComponent(D.claves[S.cl]));
    if (S.q) p.push('q=' + encodeURIComponent(S.q));
    if (S.pf !== DEF.pf) p.push('f=' + S.pf);
    if (S.pc !== DEF.pc) p.push('c=' + S.pc);
    if (S.pm !== DEF.pm) p.push('v=' + S.pm);
    if (S.rk !== DEF.rk) p.push('r=' + S.rk);
    if (S.ep !== DEF.ep) p.push('e=' + S.ep);
    if (S.x) p.push('x=' + S.x);
    return p.join('&');
  }
  function deHash() {
    S = porDefecto();
    var q = {};
    location.hash.replace(/^#/, '').split('&').forEach(function (par) {
      var i = par.indexOf('='); if (i < 1) return;
      try { q[par.slice(0, i)] = decodeURIComponent(par.slice(i + 1)); } catch (e) { /* par mal escrito: se ignora */ }
    });
    var x, a, b;
    if (q.p) { x = q.p.split('_'); a = D.meses.indexOf(x[0]); b = D.meses.indexOf(x[1]); if (a >= 0 && b >= a) { S.d = a; S.h = b; } }
    if (MEDIDA[q.m]) S.m = q.m;
    if (q.tr === 'desc') S.tr = 'desc';
    if (q.s) S.sec = q.s.split('.').map(Number).filter(function (i) { return i >= 0 && i < D.secciones.length; });
    if (q.pub) { x = q.pub.split('_').map(Number); if (x[0] >= AMIN && x[1] <= AMAX && x[0] <= x[1]) { S.pd = x[0]; S.ph = x[1]; } }
    if (q.n) NUMS.forEach(function (n, i) { if (String(n.i) === q.n) S.num = i; });
    if (q.a && autorPorNombre[norm(q.a)] != null) S.au = autorPorNombre[norm(q.a)];
    if (q.k && clavePorNombre[norm(q.k)] != null) S.cl = clavePorNombre[norm(q.k)];
    if (q.q) S.q = q.q.slice(0, 80);
    if (DIMS[q.f]) S.pf = q.f;
    if (DIMS[q.c]) S.pc = q.c;
    if (/^(suma|pf|pc|prom|n)$/.test(q.v || '')) S.pm = q.v;
    if (/^(textos|autores|numeros|secciones|anios|claves)$/.test(q.r || '')) S.rk = q.r;
    if (q.e === 'prom') S.ep = 'prom';
    if (q.x && T.some(function (t) { return String(t.id) === q.x; })) S.x = +q.x;
  }

  // ------------------------------------------------------------------ filtros y cálculo
  function hayFiltroTexto() { return S.sec.length || S.pd !== AMIN || S.ph !== AMAX || S.num >= 0 || S.au >= 0 || S.cl >= 0 || !!S.q; }
  function pasa(t, palabras) {
    if (S.sec.length && S.sec.indexOf(t.s) < 0) return false;
    if (t.a < S.pd || t.a > S.ph) return false;
    if (S.num >= 0 && t.n !== S.num) return false;
    if (S.au >= 0 && t.u.indexOf(S.au) < 0) return false;
    if (S.cl >= 0 && t.k.indexOf(S.cl) < 0) return false;
    for (var i = 0; i < palabras.length; i++) if (t.busca.indexOf(palabras[i]) < 0) return false;
    return true;
  }
  function calcula() {
    var d = S.d, hh = S.h, n = hh - d + 1, incV = S.m !== 'd', incD = S.m !== 'v', desc = S.tr === 'desc';
    var palabras = norm(S.q).split(/\s+/).filter(Boolean);
    var men = { v: new Float64Array(NM), d: new Float64Array(NM), xv: new Float64Array(NM), xd: new Float64Array(NM) };
    var lista = [], tot = { L: 0, vis: 0, des: 0, X: 0 }, i, k;
    for (k = 0; k < T.length; k++) {
      var t = T[k];
      if (!pasa(t, palabras)) continue;
      var v = 0, dd = 0, xv = 0, xd = 0;
      for (i = 0; i < NM; i++) {
        men.v[i] += t.v[i]; men.d[i] += t.d[i]; men.xv[i] += t.xv[i]; men.xd[i] += t.xd[i];
        if (i >= d && i <= hh) { v += t.v[i]; dd += t.d[i]; xv += t.xv[i]; xd += t.xd[i]; }
      }
      var vis = desc ? v - xv : v, des = desc ? dd - xd : dd;
      var L = (incV ? vis : 0) + (incD ? des : 0), X = (incV ? xv : 0) + (incD ? xd : 0);
      lista.push({ t: t, vis: vis, des: des, L: L });
      tot.L += L; tot.vis += vis; tot.des += des; tot.X += X;
    }
    tot.bruto = tot.L + (desc ? tot.X : 0);
    var med = function (i) { return (incV ? men.v[i] - (desc ? men.xv[i] : 0) : 0) + (incD ? men.d[i] - (desc ? men.xd[i] : 0) : 0); };
    var prev = null;
    if (d - n >= 0) { prev = 0; for (i = d - n; i < d; i++) prev += med(i); }
    var leidos = lista.filter(function (r) { return r.L > 0; });
    leidos.sort(function (a, b) { return b.L - a.L || a.t.id - b.t.id; });
    var sitio = { portada: 0, toc: 0, gal: 0 };
    for (i = d; i <= hh; i++) {
      sitio.portada += D.portada[i];
      for (k = 0; k < NUMS.length; k++) if (S.num < 0 || S.num === k) { sitio.toc += NUMS[k].toc[i]; sitio.gal += NUMS[k].gal[i]; }
    }
    return { lista: lista, leidos: leidos, nFil: lista.length, tot: tot, prev: prev, men: men, med: med, sitio: sitio, incV: incV, incD: incD, desc: desc };
  }

  function periodoTxt(may) {
    var t;
    if (S.d === 0 && S.h === NM - 1) t = 'desde el ' + fechaLarga(D.desde);
    else if (S.d === S.h) t = 'en ' + mesLargo(S.d);
    else if (AM[S.d] === AM[S.h] && S.d === iniA[AM[S.d]] && S.h === finA[AM[S.d]] && MM[S.d] === 0) t = 'en ' + AM[S.d];
    else t = 'entre ' + mesLargo(S.d) + ' y ' + mesLargo(S.h);
    return may ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  }
  function periodoAntTxt() {
    var n = S.h - S.d + 1, a = S.d - n, b = S.d - 1;
    if (a === b) return mesLargo(a);
    if (AM[a] === AM[b] && a === iniA[AM[a]] && b === finA[AM[a]] && MM[a] === 0) return String(AM[a]);
    return mesCorto(a) + ' a ' + mesCorto(b);
  }

  // ------------------------------------------------------------------ tooltip
  var tip = $('#tip');
  function muestraTip(ev, titulo, filas, nota) {
    var casa = document.querySelector('dialog[open]') || document.body;
    if (tip.parentNode !== casa) casa.appendChild(tip);
    tip.replaceChildren();
    agrega(tip, [h('b', { txt: titulo }), filas.map(function (f) { return h('div', null, h('span', { txt: f[0] }), h('strong', { txt: f[1] })); }), nota ? h('em', { txt: nota }) : null]);
    tip.hidden = false;
    var r = tip.getBoundingClientRect(), x = ev.clientX + 14, y = ev.clientY + 14;
    if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - 14;
    if (x < 8) x = 8;
    if (y + r.height > innerHeight - 8) y = ev.clientY - r.height - 14;
    if (y < 8) y = 8;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  var activa = null;
  function ocultaTip() { tip.hidden = true; if (activa) { activa.removeAttribute('class'); activa = null; } }
  window.addEventListener('scroll', ocultaTip, { passive: true });
  document.addEventListener('pointerdown', function (ev) { if (!(ev.target.getAttribute && ev.target.getAttribute('class') === 'zona')) ocultaTip(); });

  // ------------------------------------------------------------------ gráfico de columnas
  function barra(x, y, w, alto, r) {
    r = Math.min(r, alto, w / 2);
    return 'M' + x + ',' + (y + alto) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + alto) + 'Z';
  }
  // datos: [{a, b, apagado, tip: function → [titulo, filas, nota]}]
  function columnas(el, datos, opt) {
    el.replaceChildren();
    var max = Math.max.apply(null, datos.map(function (q) { return q.a + (q.b || 0); }).concat([0]));
    if (!datos.length || max <= 0) { el.appendChild(h('p', { cls: 'vacio', txt: 'No hay lecturas con estos filtros.' })); return; }
    var W = Math.max(280, Math.floor(el.clientWidth)), H = opt.alto || (W < 560 ? 250 : 320);
    var tk = ticks(max, 4, opt.entero !== false), tope = tk[tk.length - 1], fy = opt.fy || corto, et = tk.map(fy);
    var ml = Math.ceil(Math.max.apply(null, et.map(function (x) { return x.length; })) * 7) + 12, mr = 6, mt = 10, mb = opt.mb || 30;
    var pw = W - ml - mr, ph = H - mt - mb, paso = pw / datos.length, base = mt + ph;
    var bw = Math.max(1, Math.min(24, paso >= 8 ? paso - 2 : paso >= 4 ? paso - 1 : paso));
    var y = function (v) { return mt + ph - (v / tope) * ph; };
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': opt.aria || '' });
    tk.forEach(function (v, k) {
      svg.appendChild(s('line', { x1: ml, x2: W - mr, y1: y(v), y2: y(v), stroke: k ? '#e7e7e7' : '#c2c2c2', 'stroke-width': 1 }));
      var tx = s('text', { x: ml - 8, y: y(v) + 4, 'text-anchor': 'end' }); tx.textContent = et[k]; svg.appendChild(tx);
    });
    datos.forEach(function (q, i) {
      var x0 = ml + paso * i + (paso - bw) / 2, g = s('g'), b = q.b || 0;
      var ya = Math.min(y(q.a), q.a > 0 ? base - 1 : base), yb = y(q.a + b), r = 2;
      if (b > 0) {
        var sep = (base - ya > 4 && ya - yb > 4) ? 2 : 0;
        if (q.a > 0) g.appendChild(s('rect', { 'class': q.apagado ? 'col-c' : 'col-a', x: x0, y: ya, width: bw, height: base - ya }));
        if (ya - yb - sep > 0) g.appendChild(s('path', { 'class': 'col-b', d: barra(x0, yb, bw, ya - yb - sep, r) }));
      } else if (q.a > 0) g.appendChild(s('path', { 'class': q.apagado ? 'col-c' : 'col-a', d: barra(x0, ya, bw, base - ya, r) }));
      var z = s('rect', { 'class': 'zona', x: ml + paso * i, y: mt, width: paso, height: ph + 6 });
      var entra = function (ev) { if (activa && activa !== g) activa.removeAttribute('class'); activa = g; g.setAttribute('class', 'activa'); var p = q.tip(); muestraTip(ev, p[0], p[1], p[2]); };
      z.addEventListener('pointerenter', entra); z.addEventListener('pointermove', entra); z.addEventListener('pointerdown', entra);
      z.addEventListener('pointerleave', function (ev) { if (ev.pointerType !== 'touch') ocultaTip(); });
      g.appendChild(z); svg.appendChild(g);
    });
    (opt.ex ? opt.ex(paso) : []).forEach(function (e) {
      var cx = ml + paso * e.i + paso / 2;
      if (e.t) { var a = s('text', { x: cx, y: base + 18, 'text-anchor': 'middle' }); a.textContent = e.t; svg.appendChild(a); }
      if (e.t2) { var b2 = s('text', { x: cx, y: base + (e.t ? 34 : 18), 'text-anchor': 'middle', 'font-weight': 700, fill: '#1B1C1E' }); b2.textContent = e.t2; svg.appendChild(b2); }
    });
    el.appendChild(svg);
  }
  function etiquetasMes(d, hh) {
    return function (paso) {
      var out = [], n = hh - d + 1, i;
      if (n <= 26 && paso >= 21) {
        for (i = d; i <= hh; i++) out.push({ i: i - d, t: MES3[MM[i]], t2: (i === d || MM[i] === 0) ? String(AM[i]) : '' });
      } else {
        var cada = paso * 12 >= 36 ? 1 : 2, primero = -1;
        for (i = d; i <= hh; i++) if (MM[i] === 0 && (AM[i] % cada === 0 || cada === 1)) { out.push({ i: i - d, t2: String(AM[i]) }); if (primero < 0) primero = i - d; }
        if (primero < 0 || primero * paso >= 40) out.unshift({ i: 0, t2: (MM[d] === 0 ? '' : MES3[MM[d]] + ' ') + AM[d] });
      }
      return out;
    };
  }
  function incompleto(i) { return i === 0 ? 'Mes incompleto: los datos parten el ' + fechaLarga(D.desde) + '.' : i === NM - 1 ? 'Mes incompleto: los datos llegan al ' + fechaLarga(D.hasta) + '.' : ''; }

  // ------------------------------------------------------------------ frase, aviso, cifras
  function pintaFrase(R) {
    var el = $('#frase'); el.replaceChildren();
    if (!R.nFil) { el.textContent = 'Ningún texto cumple estos filtros.'; return; }
    var quien = hayFiltroTexto() ? (R.nFil === 1 ? 'el texto que cumple los filtros sumó ' : 'los ' + num(R.nFil) + ' textos que cumplen los filtros sumaron ') : 'los textos de la revista sumaron ';
    agrega(el, [periodoTxt(true) + ', ' + quien, h('b', { txt: num(R.tot.L) }), ' ' + (S.m === 'l' ? 'lecturas' : S.m === 'v' ? 'visitas a sus páginas' : 'descargas de archivos')]);
    if (S.m === 'l') agrega(el, [': ', h('b', { txt: num(R.tot.vis) }), ' visitas a sus páginas y ', h('b', { txt: num(R.tot.des) }), ' descargas de archivos']);
    agrega(el, '.');
    var top = R.leidos[0];
    if (top && R.leidos.length > 1) {
      agrega(el, [' El más leído fue "' + top.t.t + '"', top.t.u.length ? ', de ' + autoresTxt(top.t, 2) : '', ', con ', h('b', { txt: num(top.L) }), '.']);
    }
  }
  function pintaAviso(R) {
    var el = $('#aviso'), parte = R.tot.bruto ? R.tot.X / R.tot.bruto : 0;
    el.replaceChildren();
    if (parte < 0.03) { el.hidden = true; return; }
    el.hidden = false;
    if (R.desc) {
      agrega(el, ['Se descontaron ', h('b', { txt: num(R.tot.X) }), ' ' + MEDIDA[S.m].toLowerCase() + ' con patrón de rastreo automático (' + pct(parte) + ' de lo registrado). ',
        h('button', { type: 'button', txt: 'Volver a incluirlas', onclick: function () { S.tr = 'todo'; pinta(); } })]);
    } else {
      agrega(el, [h('b', { txt: 'Ojo con los totales. ' }), 'Al menos ' + num(R.tot.X) + ' de estas ' + MEDIDA[S.m].toLowerCase() + ' (' + pct(parte) + ') parecen venir de programas que recorren todo el sitio, y no de lectores: son de días en que más de mil textos distintos tuvieron actividad a la vez. ',
        h('button', { type: 'button', txt: 'Descontarlas', onclick: function () { S.tr = 'desc'; pinta(); } }), '.']);
    }
  }
  function cifra(rot, valor, detalle, cls) {
    return h('div', { cls: 'cifra' + (cls ? ' ' + cls : '') }, h('p', { cls: 'rotulo', txt: rot }), h('p', { cls: 'cifra-v', txt: valor }), detalle ? h('p', { cls: 'cifra-d' }, detalle) : null);
  }
  function pintaCifras(R) {
    var el = $('#cifras'); el.replaceChildren();
    var cambio = null;
    if (R.prev == null) cambio = 'Sin período anterior para comparar';
    else if (R.prev > 0) { var c = R.tot.L / R.prev - 1; cambio = (c >= 0 ? '▲ ' : '▼ ') + dec(Math.abs(c) * 100) + ' % respecto de ' + periodoAntTxt(); }
    var suma = R.tot.vis + R.tot.des, n = R.leidos.length;
    agrega(el, [
      cifra(MEDIDA[S.m], num(R.tot.L), cambio, 'cifra-1'),
      cifra('Visitas a la página', num(R.tot.vis), suma ? pct(R.tot.vis / suma, 0) + ' de las lecturas' : null),
      cifra('Descargas de archivos', num(R.tot.des), suma ? pct(R.tot.des / suma, 0) + ' de las lecturas' : null),
      cifra('Textos leídos', num(n), 'de ' + num(R.nFil) + (hayFiltroTexto() ? ' que cumplen los filtros' : ' publicados')),
      cifra('Promedio por texto', n ? num(R.tot.L / n) : '–', n ? 'Mediana: ' + num(mediana(R.leidos.map(function (r) { return r.L; }))) : null)
    ]);
    $('#sitio').textContent = 'En el mismo período el sitio registró además ' + num(R.sitio.portada) + ' visitas a la portada, ' + num(R.sitio.toc) + ' a los índices de los números y ' + num(R.sitio.gal) + ' descargas de números completos' + (S.num >= 0 ? ' (las dos últimas cifras, solo de ' + NUMS[S.num].et + ')' : '') + '.';
  }

  // ------------------------------------------------------------------ lecturas por mes
  function datosMes(R, i) {
    var x = (R.incV ? R.men.xv[i] : 0) + (R.incD ? R.men.xd[i] : 0), val = R.med(i);
    return { val: val, vis: R.men.v[i] - (R.desc ? R.men.xv[i] : 0), des: R.men.d[i] - (R.desc ? R.men.xd[i] : 0), x: x, a: R.desc ? val : val - x, b: R.desc ? 0 : x };
  }
  function pintaMeses(R) {
    var datos = [], i, hayX = false, pico = -1, picoV = -1;
    for (i = S.d; i <= S.h; i++) (function (i) {
      var q = datosMes(R, i);
      if (q.b > 0) hayX = true;
      if (q.val > picoV) { picoV = q.val; pico = i; }
      q.tip = function () {
        var f = [[MEDIDA[S.m], num(q.val)]];
        if (S.m === 'l') { f.push(['Visitas', num(q.vis)]); f.push(['Descargas', num(q.des)]); }
        if (!R.desc && q.x > 0) f.push(['Con patrón de rastreo', num(q.x)]);
        return [mesLargo(i), f, incompleto(i)];
      };
      datos.push(q);
    })(i);
    $('#meses-bajada').textContent = MEDIDA[S.m] + ' de cada mes, ' + periodoTxt() + '.' + (datos.length > 2 && picoV > 0 ? ' El mes más alto fue ' + mesLargo(pico) + ', con ' + num(picoV) + '.' : '');
    var ley = $('#meses-ley'); ley.replaceChildren();
    if (hayX) agrega(ley, [h('span', null, h('i', { style: 'background:#FFD200' }), MEDIDA[S.m]), h('span', null, h('i', { style: 'background:#cfcfcf' }), 'Con patrón de rastreo automático')]);
    var g = $('#g-meses'), tb = $('#t-meses');
    g.hidden = UI.mesesTabla; tb.hidden = !UI.mesesTabla; ley.hidden = UI.mesesTabla;
    $('#meses-ver').setAttribute('aria-pressed', String(UI.mesesTabla));
    $('#meses-ver').textContent = UI.mesesTabla ? 'Ver como gráfico' : 'Ver como tabla';
    if (UI.mesesTabla) {
      var cab = ['Mes', 'Lecturas', 'Visitas', 'Descargas'].concat(R.desc ? [] : ['Con patrón de rastreo']);
      tb.replaceChildren(h('table', { cls: 'tabla' },
        h('thead', null, h('tr', null, cab.map(function (c, k) { return h('th', { cls: k ? 'n' : '', scope: 'col', txt: c }); }))),
        h('tbody', null, datos.map(function (q, k) {
          return h('tr', null, h('td', { txt: mesLargo(S.d + k) }), h('td', { cls: 'n fuerte', txt: num(q.vis + q.des) }), h('td', { cls: 'n', txt: num(q.vis) }), h('td', { cls: 'n', txt: num(q.des) }),
            R.desc ? null : h('td', { cls: 'n', txt: num(R.men.xv[S.d + k] + R.men.xd[S.d + k]) }));
        }))));
    } else {
      columnas(g, datos, { aria: MEDIDA[S.m] + ' por mes, ' + periodoTxt(), ex: etiquetasMes(S.d, S.h), mb: 46 });
    }
    pintaMeses.csv = function () {
      bajaCSV('lecturas-por-mes.csv', ['mes', 'lecturas', 'visitas', 'descargas', 'con_patron_de_rastreo'], datos.map(function (q, k) {
        return [D.meses[S.d + k], q.vis + q.des, q.vis, q.des, R.men.xv[S.d + k] + R.men.xd[S.d + k]];
      }));
    };
  }

  // ------------------------------------------------------------------ rankings
  function chispa(t, R) {
    var w = 96, alto = 26, vals = [], max = 0, i;
    for (i = 0; i < NM; i++) { var v = (R.incV ? t.v[i] - (R.desc ? t.xv[i] : 0) : 0) + (R.incD ? t.d[i] - (R.desc ? t.xd[i] : 0) : 0); vals.push(v); if (v > max) max = v; }
    var px = function (i) { return 1 + (i / (NM - 1)) * (w - 2); }, py = function (v) { return alto - 2 - (max ? v / max : 0) * (alto - 4); };
    var svg = s('svg', { width: w, height: alto, viewBox: '0 0 ' + w + ' ' + alto, 'aria-hidden': 'true' });
    if (S.d !== 0 || S.h !== NM - 1) svg.appendChild(s('rect', { x: px(S.d) - 1, y: 0, width: Math.max(3, px(S.h) - px(S.d) + 2), height: alto, fill: '#FFD200', opacity: .45 }));
    svg.appendChild(s('polyline', { points: vals.map(function (v, i) { return px(i).toFixed(1) + ',' + py(v).toFixed(1); }).join(' '), fill: 'none', stroke: '#1B1C1E', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }));
    return svg;
  }
  function filtraPor(que, valor) {
    if (que === 'au') S.au = valor;
    else if (que === 'num') S.num = valor;
    else if (que === 'sec') S.sec = [valor];
    else if (que === 'anio') { S.pd = valor; S.ph = valor; }
    else if (que === 'cl') S.cl = valor;
    S.rk = 'textos'; UI.rn = 20;
    pinta();
    $('#b-rank').scrollIntoView({ block: 'start' });
  }
  function agrupa(R, clavesDe) {
    var m = {}, orden = [];
    R.leidos.forEach(function (r) {
      clavesDe(r.t).forEach(function (k) {
        var g = m[k];
        if (!g) { g = m[k] = { k: k, n: 0, L: 0, vis: 0, des: 0, top: r, ls: [] }; orden.push(g); }
        g.n++; g.L += r.L; g.vis += r.vis; g.des += r.des; g.ls.push(r.L);
        if (r.L > g.top.L) g.top = r;
      });
    });
    return orden;
  }
  function defRank(R) {
    var total = R.tot.L || 1, nomL = MEDIDA[S.m];
    var cPos = { k: 'pos', t: '#', cls: 'pos', noOrd: true };
    var cL = { k: 'L', t: nomL, cls: 'n fuerte', v: function (r) { return r.L; } };
    var cN = { k: 'n', t: 'Textos', cls: 'n', v: function (r) { return r.n; } };
    var cProm = { k: 'prom', t: 'Promedio por texto', cls: 'n solo-medio', v: function (r) { return r.L / r.n; } };
    var cPct = { k: 'pct', t: '% del total', cls: 'n solo-medio', v: function (r) { return r.L / total; }, fmt: function (v) { return pct(v); }, csv: function (v) { return dec(v * 100, 2); } };
    var nombre = function (titulo, etq, que) {
      return { k: 'nom', t: titulo, cls: 'c-texto', v: function (r) { return etq(r); }, texto: true, csv: function (v) { return v; },
        celda: function (r, td, max) {
          agrega(td, [h('button', { type: 'button', cls: 'nom-b fuerte', txt: etq(r), title: 'Ver solo los textos de ' + etq(r), onclick: function () { filtraPor(que, r.k); } }),
            h('span', { cls: 'barra', style: 'width:' + Math.max(.5, r.L / max * 100).toFixed(2) + '%' })]);
        } };
    };
    if (S.rk === 'autores') return { archivo: 'autores', filas: agrupa(R, function (t) { return t.u; }),
      nota: 'Un texto con varios autores suma sus lecturas a cada uno.',
      cols: [cPos, nombre('Autor', function (r) { return D.autores[r.k]; }, 'au'), cL, cN, cProm,
        { k: 'top', t: 'Su texto más leído', cls: 'solo-ancho', v: function (r) { return r.top.t.t; }, texto: true, csv: function (v) { return v; } }] };
    if (S.rk === 'numeros') {
      var filasN = agrupa(R, function (t) { return [t.n]; });
      filasN.forEach(function (g) { var nu = NUMS[g.k], i; g.toc = 0; g.gal = 0; for (i = S.d; i <= S.h; i++) { g.toc += nu.toc[i]; g.gal += nu.gal[i]; } });
      return { archivo: 'numeros', filas: filasN, nota: 'Las visitas al índice y las descargas del número completo se cuentan aparte de las lecturas de sus textos.',
        cols: [cPos, nombre('Número', function (r) { return NUMS[r.k].et; }, 'num'), cL, cN, cProm,
          { k: 'toc', t: 'Visitas al índice', cls: 'n solo-ancho', v: function (r) { return r.toc; } },
          { k: 'gal', t: 'Descargas del número completo', cls: 'n solo-ancho', v: function (r) { return r.gal; } }] };
    }
    if (S.rk === 'secciones') return { archivo: 'secciones', filas: agrupa(R, function (t) { return [t.s]; }),
      cols: [cPos, nombre('Sección', function (r) { return D.secciones[r.k]; }, 'sec'), cL, cN, cProm,
        { k: 'med', t: 'Mediana por texto', cls: 'n solo-ancho', v: function (r) { return mediana(r.ls); } }, cPct] };
    if (S.rk === 'anios') return { archivo: 'anios-de-publicacion', filas: agrupa(R, function (t) { return [t.a]; }),
      cols: [cPos, nombre('Año de publicación', function (r) { return String(r.k); }, 'anio'), cL, cN, cProm, cPct] };
    if (S.rk === 'claves') {
      var con = R.leidos.filter(function (r) { return r.t.k.length; }).length;
      return { archivo: 'palabras-clave', filas: agrupa(R, function (t) { return t.k; }),
        nota: 'Solo ' + num(con) + ' de los ' + num(R.leidos.length) + ' textos leídos tienen palabras clave (casi todos publicados desde 2016). Este ranking considera solo esos.',
        cols: [cPos, nombre('Palabra clave', function (r) { return D.claves[r.k]; }, 'cl'), cL, cN, cProm] };
    }
    return { archivo: 'textos', filas: R.leidos,
      cols: [cPos,
        { k: 'tit', t: 'Texto', cls: 'c-texto', v: function (r) { return r.t.t; }, texto: true, csv: function (v) { return v; },
          celda: function (r, td, max) {
            agrega(td, [h('button', { type: 'button', cls: 'tit-b tit', txt: r.t.t, title: 'Ver la ficha de este texto', onclick: function () { abreFicha(r.t.id); } }),
              h('span', { cls: 'meta', txt: [autoresTxt(r.t, 3), NUMS[r.t.n].et, D.secciones[r.t.s]].filter(Boolean).join(' · ') }),
              h('span', { cls: 'barra', style: 'width:' + Math.max(.5, r.L / max * 100).toFixed(2) + '%' })]);
          } },
        cL,
        { k: 'vis', t: 'Visitas', cls: 'n solo-ancho', v: function (r) { return r.vis; } },
        { k: 'des', t: 'Descargas', cls: 'n solo-ancho', v: function (r) { return r.des; } },
        cPct,
        { k: 'ev', t: 'Desde 2020', cls: 'chispa solo-ancho', noOrd: true, celda: function (r, td) { td.appendChild(chispa(r.t, R)); } }],
      extra: [['autores', function (r) { return r.t.u.map(function (i) { return D.autores[i]; }).join(' | '); }], ['numero', function (r) { return NUMS[r.t.n].n; }], ['anio', function (r) { return r.t.a; }],
        ['seccion', function (r) { return D.secciones[r.t.s]; }], ['enlace', function (r) { return URL_TEXTO + r.t.id; }]] };
  }
  function pintaRank(R) {
    $$('#rank-pest .pest-b').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-v') === S.rk)); });
    var def = defRank(R), ord = UI.ord[S.rk] || { k: 'L', dir: -1 };
    var col = def.cols.filter(function (c) { return c.k === ord.k; })[0] || def.cols[2];
    var filas = def.filas.slice().sort(function (a, b) {
      var x = col.v(a), y = col.v(b), c = col.texto ? String(x).localeCompare(String(y), 'es') : x - y;
      return (c * ord.dir) || (b.L - a.L);
    });
    var max = Math.max.apply(null, def.filas.map(function (r) { return r.L; }).concat([1]));
    var nota = $('#rank-nota'); nota.hidden = !def.nota; nota.textContent = def.nota || '';
    var nombres = { textos: 'textos', autores: 'autores', numeros: 'números', secciones: 'secciones', anios: 'años de publicación', claves: 'palabras clave' };
    $('#rank-bajada').textContent = num(filas.length) + ' ' + nombres[S.rk] + ' con ' + MEDIDA[S.m].toLowerCase() + ' ' + periodoTxt() + '. Toque un título de columna para ordenar' + (S.rk === 'textos' ? ' y un texto para ver su ficha.' : ' y un nombre para ver solo sus textos.');
    var tabla = $('#rank-tabla'); tabla.replaceChildren();
    tabla.appendChild(h('thead', null, h('tr', null, def.cols.map(function (c) {
      var th = h('th', { cls: c.cls ? c.cls.replace('fuerte', '').replace('pos', '') : '', scope: 'col' });
      if (c.noOrd) th.textContent = c.t;
      else {
        var act = ord.k === c.k;
        th.setAttribute('aria-sort', act ? (ord.dir < 0 ? 'descending' : 'ascending') : 'none');
        th.appendChild(h('button', { type: 'button', onclick: function () { UI.ord[S.rk] = { k: c.k, dir: act ? -ord.dir : (c.texto ? 1 : -1) }; pintaRank(R); } }, c.t, act ? h('span', { cls: 'flecha', txt: ord.dir < 0 ? '▼' : '▲' }) : null));
      }
      return th;
    }))));
    var cuerpo = h('tbody');
    filas.slice(0, UI.rn).forEach(function (r, i) {
      cuerpo.appendChild(h('tr', null, def.cols.map(function (c) {
        var td = h('td', { cls: c.cls || '' });
        if (c.k === 'pos') td.textContent = String(i + 1);
        else if (c.celda) c.celda(r, td, max);
        else { var v = c.v(r); td.textContent = c.fmt ? c.fmt(v) : c.texto ? v : num(v); if (c.texto) td.title = v; }
        return td;
      })));
    });
    if (!filas.length) cuerpo.appendChild(h('tr', null, h('td', { colspan: def.cols.length, cls: 'vacio', txt: 'No hay lecturas con estos filtros.' })));
    tabla.appendChild(cuerpo);
    var mas = $('#rank-mas'); mas.replaceChildren();
    if (filas.length > UI.rn) {
      var paso = Math.min(20, filas.length - UI.rn);
      agrega(mas, [h('span', { txt: 'Mostrando ' + num(Math.min(UI.rn, filas.length)) + ' de ' + num(filas.length) + '.' }),
        h('button', { type: 'button', cls: 'boton-2', txt: 'Ver ' + paso + ' más', onclick: function () { UI.rn += 20; pintaRank(R); } }),
        filas.length <= 500 ? h('button', { type: 'button', cls: 'boton-2', txt: 'Ver todos', onclick: function () { UI.rn = filas.length; pintaRank(R); } }) :
          h('button', { type: 'button', cls: 'boton-2', txt: 'Ver 200 más', onclick: function () { UI.rn += 200; pintaRank(R); } })]);
    } else if (filas.length > 20) agrega(mas, h('button', { type: 'button', cls: 'boton-2', txt: 'Ver solo 20', onclick: function () { UI.rn = 20; pintaRank(R); $('#b-rank').scrollIntoView({ block: 'start' }); } }));
    pintaRank.csv = function () {
      var cs = def.cols.filter(function (c) { return c.v; }), ex = def.extra || [];
      bajaCSV('mas-leidos-' + def.archivo + '.csv', ['posicion'].concat(cs.map(function (c) { return c.t; }), ex.map(function (e) { return e[0]; })),
        filas.map(function (r, i) {
          return [i + 1].concat(cs.map(function (c) { var v = c.v(r); return c.csv ? c.csv(v) : (typeof v === 'number' && v % 1 ? dec(v, 2) : v); }), ex.map(function (e) { return e[1](r); }));
        }));
    };
  }

  // ------------------------------------------------------------------ cruce libre
  var TRAMOS = ['El mismo año', '1 año después', '2 a 5 años', '6 a 10 años', '11 a 20 años', '21 a 30 años', 'Más de 30 años'];
  function tramo(n) { return n <= 0 ? 0 : n === 1 ? 1 : n <= 5 ? 2 : n <= 10 ? 3 : n <= 20 ? 4 : n <= 30 ? 5 : 6; }
  var DIMS = {
    al: { n: 'Año de lectura', k: function (t, i) { return AM[i]; }, e: String },
    ml: { n: 'Mes del año', k: function (t, i) { return MM[i]; }, e: function (k) { return MES[k]; } },
    sec: { n: 'Sección', k: function (t) { return t.s; }, e: function (k) { return D.secciones[k]; }, porTotal: true },
    dec: { n: 'Década del texto', k: function (t) { return Math.floor(t.a / 10) * 10; }, e: function (k) { return k + '-' + Math.min(k + 9, AMAX); } },
    ap: { n: 'Año de publicación del texto', k: function (t) { return t.a; }, e: String },
    ant: { n: 'Antigüedad del texto al leerse', k: function (t, i) { return tramo(AM[i] - t.a); }, e: function (k) { return TRAMOS[k]; } },
    num: { n: 'Número (los 25 más leídos)', k: function (t) { return t.n; }, e: function (k) { return NUMS[k].et; }, porTotal: true, tope: 25 },
    au: { n: 'Autor (los 25 más leídos)', multi: true, k: function (t) { return t.u; }, e: function (k) { return D.autores[k]; }, porTotal: true, tope: 25 },
    cl: { n: 'Palabra clave (las 25 más leídas)', multi: true, k: function (t) { return t.k; }, e: function (k) { return D.claves[k]; }, porTotal: true, tope: 25 },
    na: { n: 'Cantidad de autores', k: function (t) { return Math.min(3, t.u.length); }, e: function (k) { return k === 1 ? 'Un autor' : k === 2 ? 'Dos autores' : 'Tres o más'; } },
    tipo: { n: 'Tipo de lectura', comp: 0, e: function (k) { return k ? 'Descargas de archivos' : 'Visitas a la página'; } },
    bot: { n: 'Rastreo automático', comp: 1, e: function (k) { return k ? 'Con patrón de rastreo' : 'Sin patrón de rastreo'; } }
  };
  var CRUCES = [['dec', 'al', 'Década del texto × año de lectura'], ['al', 'ml', 'Año × mes'], ['al', 'sec', 'Año × sección'], ['ant', 'al', 'Antigüedad × año'], ['sec', 'tipo', 'Sección × visitas y descargas'], ['al', 'bot', 'Año × rastreo automático']];
  function calor(v) {   // v entre 0 y 1
    var p = [[255, 255, 255], [255, 246, 194], [255, 229, 102], [255, 210, 0], [220, 174, 0], [179, 147, 0]];
    if (!(v > 0)) return '#fff';
    var x = Math.min(1, v) * (p.length - 1), i = Math.min(p.length - 2, Math.floor(x)), f = x - i;
    return 'rgb(' + [0, 1, 2].map(function (c) { return Math.round(p[i][c] + (p[i + 1][c] - p[i][c]) * f); }).join(',') + ')';
  }
  function calculaCruce() {
    var F = DIMS[S.pf], C = DIMS[S.pc], palabras = norm(S.q).split(/\s+/).filter(Boolean);
    var incV = S.m !== 'd', incD = S.m !== 'v', desc = S.tr === 'desc';
    var cel = {}, fil = {}, colm = {}, gran = { s: 0, n: 0, u: -1 };
    function suma(o, k, x, id) { var c = o[k]; if (!c) c = o[k] = { s: 0, n: 0, u: -1 }; c.s += x; if (c.u !== id) { c.u = id; c.n++; } }
    var uno = [0], kf, kc, i, a, b, t, k, comp, x, c;
    for (k = 0; k < T.length; k++) {
      t = T[k];
      if (!pasa(t, palabras)) continue;
      for (i = S.d; i <= S.h; i++) {
        // cuatro componentes: [tipo (0 visita, 1 descarga), rastreo (0 no, 1 sí), valor]
        comp = [];
        if (incV) { comp.push([0, 0, t.v[i] - t.xv[i]]); if (!desc) comp.push([0, 1, t.xv[i]]); }
        if (incD) { comp.push([1, 0, t.d[i] - t.xd[i]]); if (!desc) comp.push([1, 1, t.xd[i]]); }
        for (c = 0; c < comp.length; c++) {
          x = comp[c][2];
          if (x <= 0) continue;
          if (F.comp != null) { uno[0] = comp[c][F.comp]; kf = uno.slice(); } else { kf = F.k(t, i); if (!F.multi) kf = [kf]; }
          if (C.comp != null) kc = [comp[c][C.comp]]; else { kc = C.k(t, i); if (!C.multi) kc = [kc]; }
          if (!kf.length || !kc.length) continue;   // textos sin palabras clave quedan fuera de ese cruce
          for (a = 0; a < kf.length; a++) { suma(fil, kf[a], x, t.id); for (b = 0; b < kc.length; b++) suma(cel, kf[a] + '|' + kc[b], x, t.id); }
          for (b = 0; b < kc.length; b++) suma(colm, kc[b], x, t.id);
          gran.s += x; if (gran.u !== t.id) { gran.u = t.id; gran.n++; }
        }
      }
    }
    function orden(o, dim) {
      var ks = Object.keys(o).map(function (k) { return isNaN(+k) ? k : +k; });
      if (dim.porTotal) ks.sort(function (x, y) { return o[y].s - o[x].s; }); else ks.sort(function (x, y) { return x - y; });
      var resto = null;
      if (dim.tope && ks.length > dim.tope) { resto = ks.slice(dim.tope); ks = ks.slice(0, dim.tope); }
      return { ks: ks, resto: resto };
    }
    return { F: F, C: C, cel: cel, fil: fil, col: colm, gran: gran, of: orden(fil, F), oc: orden(colm, C) };
  }
  function pintaCruce() {
    var X = calculaCruce(), F = X.F, C = X.C, modo = S.pm, tabla = $('#c-tabla');
    $$('#c-pres .chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-f') === S.pf && b.getAttribute('data-c') === S.pc)); });
    $('#c-f').value = S.pf; $('#c-c').value = S.pc; $('#c-m').value = S.pm;
    tabla.replaceChildren();
    var notas = [];
    if (F.multi || C.multi) notas.push('Un texto con varios autores o palabras clave cuenta para cada uno, así que esas filas o columnas no suman el total.');
    if (X.of.resto) notas.push('Se muestran las ' + F.tope + ' filas con más lecturas de ' + num(X.of.ks.length + X.of.resto.length) + '.');
    if (X.oc.resto) notas.push('Se muestran las ' + C.tope + ' columnas con más lecturas de ' + num(X.oc.ks.length + X.oc.resto.length) + '.');
    if ((F.comp === 1 || C.comp === 1) && S.tr === 'desc') notas.push('El rastreo automático está descontado en los filtros, así que aquí no aparece.');
    if (S.pf === S.pc) notas.push('Filas y columnas son lo mismo: elija dos cosas distintas para cruzarlas.');
    var nota = $('#c-nota'); nota.hidden = !notas.length; nota.textContent = notas.join(' ');
    $('#c-tit').textContent = '';
    if (!X.gran.s) { tabla.appendChild(h('tbody', null, h('tr', null, h('td', { cls: 'vacio', txt: 'No hay lecturas con estos filtros.' })))); pintaCruce.csv = null; return; }
    var val = function (c, tf, tc) {   // c: celda; tf, tc: totales de su fila y su columna
      if (!c) return null;
      if (modo === 'pf') return tf && tf.s ? c.s / tf.s : null;
      if (modo === 'pc') return tc && tc.s ? c.s / tc.s : null;
      if (modo === 'prom') return c.n ? c.s / c.n : null;
      if (modo === 'n') return c.n;
      return c.s;
    };
    var fmt = function (v) { return v == null ? '' : (modo === 'pf' || modo === 'pc') ? pct(v) : num(v); };
    var max = 0;
    X.of.ks.forEach(function (kf) { X.oc.ks.forEach(function (kc) { var v = val(X.cel[kf + '|' + kc], X.fil[kf], X.col[kc]); if (v > max) max = v; }); });
    var nomModo = { suma: MEDIDA[S.m], pf: 'Porcentaje de la fila', pc: 'Porcentaje de la columna', prom: 'Promedio por texto', n: 'Cantidad de textos' }[modo];
    $('#c-tit').textContent = nomModo + ' por ' + F.n.toLowerCase().replace(/ \(.*/, '') + ' (filas) y ' + C.n.toLowerCase().replace(/ \(.*/, '') + ' (columnas), ' + periodoTxt() + '.';
    tabla.appendChild(h('thead', null, h('tr', null, h('th', { scope: 'col', txt: F.n.replace(/ \(.*/, '') }),
      X.oc.ks.map(function (kc) { return h('th', { scope: 'col', txt: C.e(kc) }); }), h('th', { scope: 'col', cls: 'tot', txt: modo === 'pc' ? '% del total' : 'Total' }))));
    var cuerpo = h('tbody'), csv = [];
    X.of.ks.forEach(function (kf) {
      var tf = X.fil[kf], fila = [F.e(kf)];
      var tr = h('tr', null, h('th', { scope: 'row', txt: F.e(kf), title: F.e(kf) }));
      X.oc.ks.forEach(function (kc) {
        var v = val(X.cel[kf + '|' + kc], tf, X.col[kc]);
        tr.appendChild(h('td', { style: 'background:' + calor(max ? Math.sqrt((v || 0) / max) : 0), txt: fmt(v) }));
        fila.push(v == null ? '' : (modo === 'pf' || modo === 'pc') ? dec(v * 100, 2) : Math.round(v));
      });
      var vt = modo === 'pf' ? 1 : modo === 'pc' ? tf.s / X.gran.s : val(tf);
      tr.appendChild(h('td', { cls: 'tot', txt: fmt(vt) })); fila.push((modo === 'pf' || modo === 'pc') ? dec(vt * 100, 2) : Math.round(vt));
      cuerpo.appendChild(tr); csv.push(fila);
    });
    tabla.appendChild(cuerpo);
    var pie = h('tr', null, h('th', { scope: 'row', txt: modo === 'pf' ? '% del total' : 'Total' })), filaT = ['Total'];
    X.oc.ks.forEach(function (kc) {
      var v = modo === 'pc' ? 1 : modo === 'pf' ? X.col[kc].s / X.gran.s : val(X.col[kc]);
      pie.appendChild(h('td', { txt: fmt(v) })); filaT.push((modo === 'pf' || modo === 'pc') ? dec(v * 100, 2) : Math.round(v));
    });
    var vg = (modo === 'pf' || modo === 'pc') ? 1 : val(X.gran);
    pie.appendChild(h('td', { cls: 'tot', txt: fmt(vg) })); filaT.push((modo === 'pf' || modo === 'pc') ? '100,00' : Math.round(vg));
    tabla.appendChild(h('tfoot', null, pie)); csv.push(filaT);
    pintaCruce.csv = function () { bajaCSV('cruce-' + S.pf + '-' + S.pc + '.csv', [F.n.replace(/ \(.*/, '')].concat(X.oc.ks.map(function (kc) { return C.e(kc); }), ['Total']), csv); };
  }

  // ------------------------------------------------------------------ época de los textos
  function pintaEpoca(R) {
    var por = {}, a, datos = [], antes2000 = 0;
    R.leidos.forEach(function (r) { var g = por[r.t.a] || (por[r.t.a] = { L: 0, n: 0 }); g.L += r.L; g.n++; if (r.t.a < 2000) antes2000 += r.L; });
    for (a = AMIN; a <= AMAX; a++) (function (a) {
      var g = por[a] || { L: 0, n: 0 };
      datos.push({ a: S.ep === 'prom' ? (g.n ? g.L / g.n : 0) : g.L, anio: a, g: g,
        tip: function () { return ['Textos de ' + a, [[MEDIDA[S.m], num(g.L)], ['Textos leídos', num(g.n)], ['Promedio por texto', g.n ? num(g.L / g.n) : '–']]]; } });
    })(a);
    $$('#epoca-modo .chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === S.ep)); });
    $('#epoca-bajada').textContent = MEDIDA[S.m] + ' ' + periodoTxt() + ', según el año en que se publicó cada texto.' + (R.tot.L && S.pd < 2000 ? ' Los textos anteriores a 2000 reúnen ' + pct(antes2000 / R.tot.L, 0) + ' del total.' : '');
    var g = $('#g-epoca'), tb = $('#t-epoca');
    g.hidden = UI.epocaTabla; tb.hidden = !UI.epocaTabla;
    $('#epoca-ver').setAttribute('aria-pressed', String(UI.epocaTabla));
    $('#epoca-ver').textContent = UI.epocaTabla ? 'Ver como gráfico' : 'Ver como tabla';
    if (UI.epocaTabla) {
      tb.replaceChildren(h('table', { cls: 'tabla' },
        h('thead', null, h('tr', null, ['Año de publicación', MEDIDA[S.m], 'Textos leídos', 'Promedio por texto'].map(function (c, k) { return h('th', { cls: k ? 'n' : '', scope: 'col', txt: c }); }))),
        h('tbody', null, datos.filter(function (q) { return q.g.n; }).map(function (q) {
          return h('tr', null, h('td', { txt: String(q.anio) }), h('td', { cls: 'n fuerte', txt: num(q.g.L) }), h('td', { cls: 'n', txt: num(q.g.n) }), h('td', { cls: 'n', txt: num(q.g.L / q.g.n) }));
        }))));
    } else {
      columnas(g, datos, { aria: MEDIDA[S.m] + ' según el año de publicación del texto', entero: true,
        ex: function (paso) { var cada = paso * 5 >= 38 ? 5 : 10; return datos.map(function (q, i) { return q.anio % cada === 0 ? { i: i, t: String(q.anio) } : null; }).filter(Boolean); } });
    }
  }

  // ------------------------------------------------------------------ concentración
  function pintaConc(R) {
    var el = $('#conc'), ls = R.leidos.map(function (r) { return r.L; }), n = ls.length, tot = R.tot.L;
    el.replaceChildren();
    if (n < 10 || !tot) { $('#conc-bajada').textContent = 'Hay muy pocos textos con estos filtros para medir la concentración.'; return; }
    var acum = [], c = 0, i, mitad = -1;
    for (i = 0; i < n; i++) { c += ls[i]; acum.push(c); if (mitad < 0 && c >= tot / 2) mitad = i + 1; }
    var parte = function (k) { return acum[Math.max(1, k) - 1] / tot; };
    var k1 = Math.max(1, Math.round(n * .01)), k10 = Math.max(1, Math.round(n * .1)), k20 = Math.max(1, Math.round(n * .2)), k50 = Math.round(n * .5);
    $('#conc-bajada').textContent = 'La mitad de las ' + MEDIDA[S.m].toLowerCase() + ' se reparte entre los ' + num(mitad) + ' textos más leídos, de ' + num(n) + ' con lecturas ' + periodoTxt() + '.';
    [['El 1 % más leído', k1, parte(k1)], ['El 10 % más leído', k10, parte(k10)], ['El 20 % más leído', k20, parte(k20)], ['La mitad menos leída', n - k50, 1 - parte(k50)]].forEach(function (m) {
      el.appendChild(h('div', { cls: 'medidor' }, h('div', { cls: 'medidor-n' }, m[0], h('small', { txt: num(m[1]) + (m[1] === 1 ? ' texto' : ' textos') })),
        h('div', { cls: 'medidor-p', role: 'img', 'aria-label': m[0] + ': ' + pct(m[2]) + ' de las lecturas' }, h('i', { style: 'width:' + (m[2] * 100).toFixed(2) + '%' })),
        h('div', { cls: 'medidor-v', txt: pct(m[2]) })));
    });
  }

  // ------------------------------------------------------------------ ficha de un texto
  var ficha = $('#ficha'), ultimoR = null;
  function abreFicha(id) {
    S.x = id;
    if (!ficha.open) ficha.showModal();
    pintaFicha();
    actualizaHash();
  }
  function pintaFicha() {
    var t = T.filter(function (q) { return q.id === S.x; })[0], R = ultimoR, caja = $('#ficha-in');
    if (!t || !R) { if (ficha.open) ficha.close(); return; }
    caja.replaceChildren();
    var enPeriodo = 0, total = 0, datos = [], i, pos = -1, todo = S.d === 0 && S.h === NM - 1;
    for (i = 0; i < NM; i++) (function (i) {
      var vis = t.v[i] - (R.desc ? t.xv[i] : 0), des = t.d[i] - (R.desc ? t.xd[i] : 0), val = (R.incV ? vis : 0) + (R.incD ? des : 0);
      total += val; if (i >= S.d && i <= S.h) enPeriodo += val;
      datos.push({ a: val, apagado: i < S.d || i > S.h, tip: function () { return [mesLargo(i), [[MEDIDA[S.m], num(val)], ['Visitas', num(vis)], ['Descargas', num(des)]], incompleto(i)]; } });
    })(i);
    R.leidos.forEach(function (r, k) { if (r.t.id === t.id) pos = k + 1; });
    agrega(caja, [
      h('div', { cls: 'ficha-cab' },
        h('div', null, h('p', { cls: 'rotulo', txt: D.secciones[t.s] + ' · ' + NUMS[t.n].et }), h('h2', { id: 'ficha-tit', txt: t.t })),
        h('button', { type: 'button', cls: 'cerrar', 'aria-label': 'Cerrar', txt: '×', onclick: function () { ficha.close(); } })),
      h('div', { cls: 'ficha-autores' }, t.u.map(function (a) {
        return h('button', { type: 'button', txt: D.autores[a], title: 'Ver solo los textos de ' + D.autores[a], onclick: function () { ficha.close(); filtraPor('au', a); } });
      })),
      h('p', { cls: 'nota', style: 'margin:0', txt: 'Publicado el ' + fechaLarga(t.f) + '.' }),
      h('div', { cls: 'cifras' + (todo ? ' dos' : '') },
        cifra(MEDIDA[S.m] + ' ' + periodoTxt(), num(enPeriodo), null, 'cifra-1'),
        cifra('Posición', pos > 0 ? num(pos) + '.º' : '–', pos > 0 ? 'de ' + num(R.leidos.length) + (hayFiltroTexto() ? ' textos con estos filtros' : ' textos') : 'Fuera de los filtros actuales'),
        todo ? null : cifra('Desde junio de 2020', num(total), null)),
      h('p', { cls: 'rotulo', txt: MEDIDA[S.m] + ' por mes' }),
      h('div', { cls: 'graf', id: 'g-ficha' }),
      h('p', { style: 'margin:1.2rem 0 0' }, h('a', { cls: 'boton', href: URL_TEXTO + t.id, target: '_blank', rel: 'noopener', txt: 'Abrir el texto en la revista' }))
    ]);
    columnas($('#g-ficha'), datos, { aria: MEDIDA[S.m] + ' por mes de este texto', ex: etiquetasMes(0, NM - 1), mb: 30, alto: 230 });
  }
  ficha.addEventListener('close', function () { S.x = 0; ocultaTip(); actualizaHash(); });
  ficha.addEventListener('click', function (ev) { if (ev.target === ficha) ficha.close(); });

  // ------------------------------------------------------------------ controles
  function opciones(sel, lista) { sel.replaceChildren(); lista.forEach(function (o) { sel.appendChild(h('option', { value: o[0], txt: o[1] })); }); }
  var PRES = [['Todo', 0, NM - 1]].concat(ANIOS.slice().reverse().map(function (a) { return [String(a), iniA[a], finA[a]]; }), [['Últimos 12 meses', NM - 12, NM - 1]])
    .filter(function (p, i, l) { return !l.slice(0, i).some(function (q) { return q[1] === p[1] && q[2] === p[2]; }); });
  var UA = AM[NM - 1];
  var ATAJOS = [['Todo desde ' + AM[0], {}], ['Lo más leído en ' + UA, { d: iniA[UA], h: finA[UA] }], ['Lo publicado en ' + UA, { d: iniA[UA], h: finA[UA], pd: UA, ph: UA }]];
  var CAMPOS = ['d', 'h', 'm', 'tr', 'sec', 'pd', 'ph', 'num', 'au', 'cl', 'q'];
  function igualAtajo(o) { var k = porDefecto(); return CAMPOS.every(function (c) { var v = o[c] != null ? o[c] : k[c]; return Array.isArray(v) ? !S[c].length : S[c] === v; }); }
  function armaControles() {
    ATAJOS.forEach(function (a) {
      $('#atajos').appendChild(h('button', { type: 'button', cls: 'chip', txt: a[0], onclick: function () { var k = porDefecto(); CAMPOS.forEach(function (c) { S[c] = a[1][c] != null ? a[1][c] : k[c]; }); UI.rn = 20; pinta(); } }));
    });
    var pres = $('#f-pres');
    PRES.forEach(function (p) { pres.appendChild(h('button', { type: 'button', cls: 'chip', txt: p[0], 'data-d': p[1], 'data-h': p[2], onclick: function () { S.d = p[1]; S.h = p[2]; pinta(); } })); });
    var ms = D.meses.map(function (m, i) { return [i, mesCorto(i)]; });
    opciones($('#f-desde'), ms); opciones($('#f-hasta'), ms);
    $('#f-desde').addEventListener('change', function () { S.d = +this.value; if (S.h < S.d) S.h = S.d; pinta(); });
    $('#f-hasta').addEventListener('change', function () { S.h = +this.value; if (S.d > S.h) S.d = S.h; pinta(); });
    $$('#f-medida .chip').forEach(function (b) { b.addEventListener('click', function () { S.m = b.getAttribute('data-v'); pinta(); }); });
    $$('#f-trafico .chip').forEach(function (b) { b.addEventListener('click', function () { S.tr = b.getAttribute('data-v'); pinta(); }); });
    // secciones
    var cuenta = D.secciones.map(function () { return 0; }); T.forEach(function (t) { cuenta[t.s]++; });
    D.secciones.forEach(function (nom, i) {
      $('#f-sec').appendChild(h('label', null, h('input', { type: 'checkbox', value: i, onchange: function () {
        S.sec = $$('#f-sec input').filter(function (c) { return c.checked; }).map(function (c) { return +c.value; });
        if (S.sec.length === D.secciones.length) S.sec = [];
        pinta();
      } }), nom + ' (' + num(cuenta[i]) + ')'));
    });
    document.addEventListener('click', function (ev) { var c = $('#f-sec-caja'); if (c.open && !c.contains(ev.target)) c.open = false; });
    // años de publicación
    var as = []; for (var a = AMIN; a <= AMAX; a++) as.push([a, String(a)]);
    opciones($('#f-pd'), as); opciones($('#f-ph'), as);
    $('#f-pd').addEventListener('change', function () { S.pd = +this.value; if (S.ph < S.pd) S.ph = S.pd; pinta(); });
    $('#f-ph').addEventListener('change', function () { S.ph = +this.value; if (S.pd > S.ph) S.pd = S.ph; pinta(); });
    opciones($('#f-num'), [[-1, 'Todos']].concat(NUMS.map(function (n, i) { return [i, n.et]; })));
    $('#f-num').addEventListener('change', function () { S.num = +this.value; pinta(); });
    // autor y palabra clave: listas para elegir
    var orden = function (l) { return l.slice().sort(function (x, y) { return x.localeCompare(y, 'es'); }); };
    orden(D.autores).forEach(function (a) { $('#l-au').appendChild(h('option', { value: a })); });
    orden(D.claves).forEach(function (a) { $('#l-cl').appendChild(h('option', { value: a })); });
    var elige = function (inp, mapa, campo) {
      var f = function (ev) {
        var v = norm(inp.value.trim()), i = mapa[v];
        if (!v) { inp.classList.remove('mal'); if (S[campo] !== -1) { S[campo] = -1; pinta(); } return; }
        if (i == null && ev.type === 'change') {   // si lo escrito calza con un solo nombre de la lista, se toma ese
          var cand = Object.keys(mapa).filter(function (k) { return k.indexOf(v) >= 0; });
          if (cand.length === 1) i = mapa[cand[0]];
        }
        if (i != null) { inp.classList.remove('mal'); if (S[campo] !== i) { S[campo] = i; pinta(); } else sincroniza(); }
        else if (ev.type === 'change') { inp.classList.add('mal'); if (S[campo] !== -1) { S[campo] = -1; pinta(); } }
      };
      inp.addEventListener('input', f); inp.addEventListener('change', f);
    };
    elige($('#f-au'), autorPorNombre, 'au'); elige($('#f-cl'), clavePorNombre, 'cl');
    var espera = 0;
    $('#f-q').addEventListener('input', function () { var v = this.value; clearTimeout(espera); espera = setTimeout(function () { S.q = v.trim().slice(0, 80); pinta(); }, 250); });
    // rankings
    $$('#rank-pest .pest-b').forEach(function (b) { b.addEventListener('click', function () { S.rk = b.getAttribute('data-v'); UI.rn = 20; pinta(); }); });
    $('#rank-csv').addEventListener('click', function () { if (pintaRank.csv) pintaRank.csv(); });
    $('#meses-csv').addEventListener('click', function () { if (pintaMeses.csv) pintaMeses.csv(); });
    $('#meses-ver').addEventListener('click', function () { UI.mesesTabla = !UI.mesesTabla; pintaMeses(ultimoR); });
    $('#epoca-ver').addEventListener('click', function () { UI.epocaTabla = !UI.epocaTabla; pintaEpoca(ultimoR); });
    $$('#epoca-modo .chip').forEach(function (b) { b.addEventListener('click', function () { S.ep = b.getAttribute('data-v'); pinta(); }); });
    // cruce
    var ds = Object.keys(DIMS).map(function (k) { return [k, DIMS[k].n]; });
    opciones($('#c-f'), ds); opciones($('#c-c'), ds);
    $('#c-f').addEventListener('change', function () { S.pf = this.value; pinta(); });
    $('#c-c').addEventListener('change', function () { S.pc = this.value; pinta(); });
    $('#c-m').addEventListener('change', function () { S.pm = this.value; pinta(); });
    $('#c-inv').addEventListener('click', function () { var x = S.pf; S.pf = S.pc; S.pc = x; pinta(); });
    $('#c-csv').addEventListener('click', function () { if (pintaCruce.csv) pintaCruce.csv(); });
    CRUCES.forEach(function (c) { $('#c-pres').appendChild(h('button', { type: 'button', cls: 'chip', txt: c[2], 'data-f': c[0], 'data-c': c[1], onclick: function () { S.pf = c[0]; S.pc = c[1]; pinta(); } })); });
    if (innerWidth < 700) $('#f-mas').open = hayFiltroTexto();
  }
  function sincroniza() {
    $$('#atajos .chip').forEach(function (b, i) { b.setAttribute('aria-pressed', String(igualAtajo(ATAJOS[i][1]))); });
    $$('#f-pres .chip').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-d') === S.d && +b.getAttribute('data-h') === S.h)); });
    $('#f-desde').value = S.d; $('#f-hasta').value = S.h;
    $$('#f-medida .chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === S.m)); });
    $$('#f-trafico .chip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === S.tr)); });
    $$('#f-sec input').forEach(function (c) { c.checked = S.sec.indexOf(+c.value) >= 0; });
    $('#f-sec-res').textContent = !S.sec.length ? 'Todas' : S.sec.length === 1 ? D.secciones[S.sec[0]] : S.sec.length + ' secciones';
    $('#f-pd').value = S.pd; $('#f-ph').value = S.ph; $('#f-num').value = S.num;
    var au = $('#f-au'), cl = $('#f-cl'), q = $('#f-q');
    if (document.activeElement !== au) { au.value = S.au >= 0 ? D.autores[S.au] : ''; au.classList.remove('mal'); }
    if (document.activeElement !== cl) { cl.value = S.cl >= 0 ? D.claves[S.cl] : ''; cl.classList.remove('mal'); }
    if (document.activeElement !== q) q.value = S.q;
    // filtros activos
    var act = $('#f-activos'), items = [];
    var quita = function (txt, fn) { items.push(h('button', { type: 'button', cls: 'quita', title: 'Quitar este filtro', onclick: function () { fn(); pinta(); } }, txt, h('span', { 'aria-hidden': 'true', txt: '×' }))); };
    if (S.d !== 0 || S.h !== NM - 1) quita('Leído ' + periodoTxt(), function () { S.d = 0; S.h = NM - 1; });
    if (S.m !== 'l') quita(S.m === 'v' ? 'Solo visitas' : 'Solo descargas', function () { S.m = 'l'; });
    if (S.tr === 'desc') quita('Rastreo descontado', function () { S.tr = 'todo'; });
    if (S.sec.length) quita(S.sec.map(function (i) { return D.secciones[i]; }).join(', '), function () { S.sec = []; });
    if (S.pd !== AMIN || S.ph !== AMAX) quita(S.pd === S.ph ? 'Publicado en ' + S.pd : 'Publicado entre ' + S.pd + ' y ' + S.ph, function () { S.pd = AMIN; S.ph = AMAX; });
    if (S.num >= 0) quita(NUMS[S.num].et, function () { S.num = -1; });
    if (S.au >= 0) quita(D.autores[S.au], function () { S.au = -1; });
    if (S.cl >= 0) quita('Palabra clave: ' + D.claves[S.cl], function () { S.cl = -1; });
    if (S.q) quita('Contiene "' + S.q + '"', function () { S.q = ''; });
    act.replaceChildren();
    if (items.length) agrega(act, ['Filtros puestos:', items, h('button', { type: 'button', cls: 'limpiar', txt: 'Quitar todos', onclick: function () {
      var k = porDefecto(); CAMPOS.forEach(function (c) { S[c] = k[c]; }); pinta();
    } })]);
  }
  function actualizaHash() {
    var x = aHash();
    try { history.replaceState(null, '', x ? '#' + x : location.pathname + location.search); } catch (e) { /* sin historial (archivo local): no importa */ }
  }

  // ------------------------------------------------------------------ todo junto
  function pinta() {
    var R = ultimoR = calcula();
    sincroniza(); pintaFrase(R); pintaAviso(R); pintaCifras(R); pintaMeses(R); pintaRank(R); pintaCruce(); pintaEpoca(R); pintaConc(R);
    if (S.x && ficha.open) pintaFicha();
    actualizaHash();
  }
  function notasFijas() {
    var dias = {}, lect = 0, quit = 0, total = 0;
    D.rastreo.forEach(function (r) { dias[r[0]] = 1; quit += r[4]; lect += r[5]; });
    T.forEach(function (t) { for (var i = 0; i < NM; i++) total += t.v[i] + t.d[i]; });
    $('#nota-fuente').textContent = 'Del registro de estadísticas de uso del sitio de la revista (el sistema OJS). Los datos van del ' + fechaLarga(D.desde) + ' al ' + fechaLarga(D.hasta) + '; antes de esa fecha el sistema no tiene registros. Esta página usa una copia de los datos y no se actualiza sola.';
    $('#nota-rastreo').textContent = 'En ' + num(Object.keys(dias).length) + ' días, más de ' + num(D.umbral) + ' textos distintos (de los ' + num(T.length) + ' de la revista) registraron visitas o descargas el mismo día. Ningún público lee medio archivo en un día: es la huella de programas que recorren el sitio completo, como buscadores y rastreadores de inteligencia artificial. En esos días se registraron ' + num(lect) + ' lecturas, casi todas en 2025 y 2026. Con "Descontar", a cada texto se le resta en esos días la cantidad típica del día (la mediana entre los textos con actividad, casi siempre 1 o 2), que es lo que deja un programa que pasa por todos. Así se descuentan ' + num(quit) + ' lecturas, el ' + pct(quit / total) + ' de todo lo registrado.';
    $('#nota-meses').textContent = mesLargo(0).charAt(0).toUpperCase() + mesLargo(0).slice(1) + ' parte el día ' + (+D.desde.slice(8)) + ' y ' + mesLargo(NM - 1) + ' llega hasta el día ' + (+D.hasta.slice(8)) + ', así que ambos meses están incompletos. Téngalo presente al comparar con otros meses o con el período anterior.';
    $('#pie-fecha').textContent = 'Datos del ' + fechaLarga(D.desde) + ' al ' + fechaLarga(D.hasta) + '.';
  }

  deHash();
  armaControles();
  notasFijas();
  pinta();
  function abreSiCorresponde() { if (S.x) { if (!ficha.open) ficha.showModal(); pintaFicha(); } else if (ficha.open) ficha.close(); }
  abreSiCorresponde();
  window.addEventListener('hashchange', function () { deHash(); pinta(); abreSiCorresponde(); });
  var redibuja = 0, anchoAnt = innerWidth;
  window.addEventListener('resize', function () {
    if (innerWidth === anchoAnt) return;   // en el celular la barra del navegador cambia el alto, no el ancho
    anchoAnt = innerWidth; clearTimeout(redibuja);
    redibuja = setTimeout(function () { if (ultimoR) { pintaMeses(ultimoR); pintaEpoca(ultimoR); if (S.x) pintaFicha(); } }, 150);
  });
})();
