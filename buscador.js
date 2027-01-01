/* ===== Buscador =====
   Todo ocurre en la página, sin servidor. Cada publicación se convierte en un
   registro con campos (título, temas, autores, fuente, año, resumen) y cada
   palabra buscada se compara por raíz, por equivalencias español/inglés y,
   solo si no aparece en ninguna parte, por parecido de escritura. */

/* Equivalencias: las palabras de una misma línea significan lo mismo */
var EQUIVALENCIAS = [
    'clientelismo clientelism clientelar clientelist', 'corrupcion corruption corrupto corrupt',
    'eleccion election electoral elecciones comicios', 'alcalde mayor alcaldia edil', 'municipio municipality municipal comuna',
    'local locales', 'gobierno government', 'plebiscito referendum', 'constitucion constitution constitucional constitutional constituyente constituent',
    'convencion convention', 'emocion emotion emocional emotional', 'rabia ira anger enojo', 'esperanza hope', 'voto vote votacion voting votante voter',
    'participacion turnout', 'campana campaign', 'gasto spending expenditure', 'candidato candidate', 'infraccion infraction', 'sancion sanction',
    'ley law', 'partido party parties', 'independiente independent', 'ciudadano citizen ciudadania', 'audiencia meeting reunion', 'solidaridad solidarity',
    'etnia ethnic etnico etnicidad', 'indigena indigenous', 'privado private', 'estado state', 'investigacion research', 'encuesta survey',
    'futbol football soccer', 'apuesta betting gambling casino', 'seguridad security', 'democracia democracy', 'reeleccion re-election reelection incumbent incumbente',
    'dinero money', 'desigualdad inequality', 'debilidad weakness', 'programatico programmatic', 'demanda demand', 'vinculo linkage vinculacion link',
    'infancia nino childhood', 'parlamento parliament congreso', 'topico topic', 'texto text', 'radio broadcasting', 'discrecionalidad discretion'
].map(function (g) { return g.split(' '); });

/* Relacionadas: suman resultados, pero con menos peso y solo en este sentido */
var RELACIONADAS = { 'plebiscito': ['constitucion', 'constitution'], 'referendum': ['constitucion', 'constitution'], 'lobby': ['audiencia', 'meeting'],
    'fifa': ['futbol'], 'deporte': ['futbol'], 'barra': ['barrabrava', 'futbol'], 'casino': ['apuesta'], 'azar': ['apuesta'] };

/* Nombre visible de cada tema (data-temas en index.html) */
var TEMAS = {
    'elecciones': ['Elecciones', 'Elections'], 'campanas': ['Campañas', 'Campaigns'], 'constitucion': ['Constitución', 'Constitution'],
    'emociones': ['Emociones', 'Emotions'], 'partidos': ['Partidos', 'Parties'], 'municipios': ['Municipios', 'Municipalities'],
    'clientelismo': ['Clientelismo', 'Clientelism'], 'corrupcion': ['Corrupción', 'Corruption'], 'pueblos-indigenas': ['Pueblos indígenas', 'Indigenous peoples'],
    'metodos': ['Métodos computacionales', 'Computational methods'], 'administracion': ['Administración pública', 'Public administration'],
    'descentralizacion': ['Descentralización', 'Decentralization'], 'parlamento': ['Parlamento', 'Parliament'], 'comunicacion': ['Comunicación política', 'Political communication'],
    'encuestas': ['Encuestas', 'Surveys'], 'apuestas': ['Apuestas', 'Betting'], 'vivienda': ['Campamentos', 'Informal settlements'],
    'predicciones': ['Mercados de predicción', 'Prediction markets'], 'discursos': ['Discursos presidenciales', 'Presidential speeches'],
    'seguridad': ['Seguridad', 'Security'], 'futbol': ['Fútbol', 'Football'], 'digital': ['Ciudadanía digital', 'Digital citizenship'], 'lobby': ['Lobby', 'Lobbying']
};

var VACIAS = ' de del la el los las en y o a un una con por para que se su al the of in and or to an on for with ';
var TIPOS = { 'articulos': 'Artículo', 'otros-articulos': 'Artículo', 'capitulos': 'Capítulo', 'documentos': 'Documento', 'prensa': 'Prensa' };
var PESOS = { titulo: 10, temas: 8, autores: 7, fuente: 5, anio: 6, resumen: 3, resto: 2 };
var registros = [];
var buscador = { q: '', tipo: '', porFecha: false, aciertos: [] };

function T(es, en) { return document.documentElement.lang === 'en' ? en : es; }
function palabras(s) { return fold(s).split(/[^a-z0-9]+/).filter(Boolean); }
function raiz(p) {
    if (p.length > 5 && /[^aeiou]es$/.test(p)) return p.slice(0, -2);
    if (p.length > 4 && /[^s]s$/.test(p)) return p.slice(0, -1);
    return p;
}
function nombreTema(t) { return (TEMAS[t] || [t, t])[document.documentElement.lang === 'en' ? 1 : 0]; }

/* Letras de diferencia entre dos palabras (cuenta el cambio de orden como una) */
function distancia(a, b) {
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) d[i] = [i];
    for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) {
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
}

/* La cita sin la fila de etiquetas (año, revista, cuartil, botones) */
function citaLimpia(li) {
    var c = (li.querySelector('.pub-citation') || li).cloneNode(true);
    c.querySelectorAll('.pub-meta, .pub-temas').forEach(function (e) { e.remove(); });
    return c.textContent.replace(/\s+/g, ' ').trim();
}

/* "Araya C., A., Belmar, F., & VV.AA." -> [['Araya C.', 'A.'], ['Belmar', 'F.']] */
function separarAutores(s) {
    var re = /([^,&]+),\s((?:[A-ZÁÉÍÓÚÑ]\.\s?)+)/g, m, out = [];
    while (m = re.exec(s)) out.push([m[1].trim(), m[2].trim()]);
    return out;
}

function crearRegistros() {
    Object.keys(TIPOS).forEach(function (tab) {
        document.querySelectorAll('#panel-' + tab + ' .scrollable-list li').forEach(function (li) {
            var cita = citaLimpia(li);
            var anio = (cita.match(/\((\d{4})\)/) || [])[1] || '';
            var corte = cita.indexOf('(' + anio + ')');
            var em = li.querySelector('.pub-citation em');
            var tit = li.querySelector('.pub-title-text');
            var fuente = em ? em.textContent : '';
            var resto = cita.slice(corte + 6).replace(/^[.\s]+/, '');
            var q = li.querySelector('.pub-quartile');
            var temas = (li.dataset.temas || '').split(' ').filter(Boolean);
            var textos = {
                titulo: tit ? tit.textContent : resto.split(fuente || '\u0000')[0],
                temas: temas.map(function (t) { return (TEMAS[t] || [t]).join(' '); }).join(' '),
                autores: tab === 'prensa' && !/Belmar/.test(cita.slice(0, corte)) ? '' : cita.slice(0, corte),
                fuente: fuente + ' ' + (q ? q.textContent : ''),
                anio: anio,
                resumen: li.dataset.abstract || '',
                resto: (TIPOS[tab] || '') + ' ' + cita.replace(/\b(Enlace|DOI ↗|PDF)\b/g, '')
            };
            var campos = {};
            Object.keys(textos).forEach(function (c) { campos[c] = palabras(textos[c]); });
            registros.push({ li: li, tab: tab, anio: +anio || 0, orden: registros.length, temas: temas, textos: textos, campos: campos });
        });
    });
}

var vocabulario, formas;
function crearVocabulario() {
    vocabulario = {}; formas = {};
    EQUIVALENCIAS.forEach(function (g) { g.forEach(function (p) { vocabulario[p] = 1; }); });
    registros.forEach(function (r) { (r.textos.resto + ' ' + r.textos.temas).split(/[^0-9A-Za-zÀ-ɏ]+/).forEach(function (w) { var k = fold(w); if (!formas[k] || fold(w) !== w.toLowerCase()) formas[k] = w.toLowerCase(); }); });
    registros.forEach(function (r) { Object.keys(r.campos).forEach(function (c) { r.campos[c].forEach(function (p) { if (p.length > 3) vocabulario[p] = 1; }); }); });
    vocabulario = Object.keys(vocabulario);
}

/* Cada término buscado: su raíz, sus equivalentes y, si hace falta, su corrección */
function interpretar(q) {
    var correccion = false;
    var terminos = palabras(q).filter(function (p) { return VACIAS.indexOf(' ' + p + ' ') < 0; }).map(function (p) {
        var conocida = vocabulario.some(function (v) { return v.indexOf(raiz(p)) === 0; }) || /\d/.test(p) || p.length < 4 ||
            registros.some(function (r) { return r.campos.resto.indexOf(p) >= 0; });
        if (!conocida) {
            var max = p.length >= 8 ? 2 : 1, mejor = null, dist = max + 1;
            vocabulario.forEach(function (v) {
                if (v[0] !== p[0] || Math.abs(v.length - p.length) > max) return;
                var d = distancia(p, v);
                if (d < dist) { dist = d; mejor = v; }
            });
            if (mejor) { p = mejor; correccion = true; }
        }
        var r = raiz(p), iguales = [];
        EQUIVALENCIAS.forEach(function (g) {
            if (g.some(function (w) { return raiz(w) === r || (r.length > 4 && w.indexOf(r) === 0); }))
                g.forEach(function (w) { if (raiz(w) !== r) iguales.push(raiz(w)); });
        });
        var conexos = Object.keys(RELACIONADAS).filter(function (k) { return raiz(k) === r; }).reduce(function (a, k) { return a.concat(RELACIONADAS[k]); }, []);
        return { p: p, raiz: r, iguales: iguales, conexos: conexos.map(raiz) };
    });
    return { terminos: terminos, correccion: correccion };
}

function puntajeTermino(reg, t) {
    var mejor = 0;
    Object.keys(PESOS).forEach(function (c) {
        var calidad = 0;
        reg.campos[c].forEach(function (w) {
            var k = 0;
            if (w === t.p || raiz(w) === t.raiz) k = 1;
            else if (w.indexOf(t.raiz) === 0) k = 0.8;
            else if (t.iguales.some(function (s) { return raiz(w) === s || (s.length > 4 && w.indexOf(s) === 0); })) k = 0.7;
            else if (t.raiz.length > 4 && w.indexOf(t.raiz) > 0) k = 0.4;
            else if (t.conexos.indexOf(raiz(w)) >= 0) k = 0.3;
            if (k > calidad) calidad = k;
        });
        mejor += calidad * PESOS[c];
    });
    return mejor;
}

function buscar(q) {
    var i = interpretar(q), out = [], parcial = false;
    if (!i.terminos.length) return { lista: [], terminos: [], correccion: false, parcial: false };
    var todos = registros.map(function (r) {
        var ps = i.terminos.map(function (t) { return puntajeTermino(r, t); });
        return { r: r, n: ps.filter(Boolean).length, s: ps.reduce(function (a, b) { return a + b; }, 0) };
    });
    out = todos.filter(function (x) { return x.n === i.terminos.length; });
    if (!out.length) {
        var max = Math.max.apply(null, todos.map(function (x) { return x.n; }));
        if (max > 0) { out = todos.filter(function (x) { return x.n === max; }); parcial = true; }
    }
    out.sort(function (a, b) { return b.s - a.s || b.r.anio - a.r.anio || a.r.orden - b.r.orden; });
    return { lista: out.map(function (x) { return x.r; }), terminos: i.terminos, correccion: i.correccion, parcial: parcial };
}

/* ----- Resultados en una sola lista ----- */
function resaltar(nodo, terminos) {
    var w = document.createTreeWalker(nodo, NodeFilter.SHOW_TEXT, null, false), nodos = [], n;
    while (n = w.nextNode()) if (!n.parentNode.closest('.pub-meta, a, button')) nodos.push(n);
    nodos.forEach(function (n) {
        var partes = n.textContent.split(/([0-9A-Za-zÀ-ɏ]+)/), hay = false, f = document.createDocumentFragment();
        partes.forEach(function (x) {
            var w = fold(x), si = w && terminos.some(function (t) {
                return w.indexOf(t.raiz) === 0 || t.iguales.some(function (s) { return raiz(w) === s || (s.length > 4 && w.indexOf(s) === 0); });
            });
            if (si) { var m = document.createElement('span'); m.className = 'search-highlight'; m.textContent = x; f.appendChild(m); hay = true; }
            else f.appendChild(document.createTextNode(x));
        });
        if (hay) n.parentNode.replaceChild(f, n);
    });
}

function pintar() {
    var q = buscador.q.trim(), activo = palabras(q).some(function (p) { return VACIAS.indexOf(' ' + p + ' ') < 0; });
    var caja = document.getElementById('resultados'), contador = document.querySelector('.search-counter');
    var limpiar = document.querySelector('.search-clear');
    limpiar.classList.toggle('visible', buscador.q.length > 0);
    document.body.classList.toggle('buscando', activo);
    var res = activo ? buscar(q) : null;
    var porTab = {};
    (res ? res.lista : registros).forEach(function (r) { porTab[r.tab] = (porTab[r.tab] || 0) + 1; });
    document.querySelectorAll('.tab').forEach(function (t) {
        var c = t.querySelector('.tab-count'), k = t.dataset.tab;
        if (c) c.textContent = porTab[k] || 0;
        t.classList.toggle('tab-vacia', activo && k !== 'timeline' && !porTab[k]);
        t.classList.toggle('filtro', activo && buscador.tipo === k);
        t.setAttribute('aria-pressed', activo ? String(buscador.tipo === k) : 'false');
    });
    filtrarCronologia(res ? res.lista : null);
    document.getElementById('panel-timeline').classList.toggle('con-busqueda', activo && buscador.tipo === 'timeline');

    var url = new URL(location.href);
    if (activo) url.searchParams.set('q', q); else url.searchParams.delete('q');
    history.replaceState(null, '', url);

    if (!activo) {
        caja.hidden = true; caja.innerHTML = '';
        contador.textContent = registros.length + T(' publicaciones', ' publications');
        return;
    }
    var lista = res.lista.filter(function (r) { return !buscador.tipo || buscador.tipo === 'timeline' || r.tab === buscador.tipo; });
    if (buscador.porFecha) lista = lista.slice().sort(function (a, b) { return b.anio - a.anio || a.orden - b.orden; });
    var usada = res.terminos.map(function (t) { return formas[t.p] || t.p; }).join(' ');
    var msj = '';
    if (!res.lista.length) msj = T('Sin resultados. Prueba con uno de estos temas:', 'No results. Try one of these topics:');
    else if (res.parcial) msj = T('Nada coincide con todas las palabras. Esto es lo más cercano:', 'Nothing matches every word. Closest results:');
    else if (res.correccion) msj = T('Mostrando resultados para ', 'Showing results for ') + '"' + usada + '"';
    contador.textContent = res.lista.length ? lista.length + T(' de ', ' of ') + registros.length + T(' publicaciones', ' publications') +
        ' · ' + (buscador.porFecha ? T('por fecha', 'by date') : T('por relevancia', 'by relevance')) : '';

    caja.hidden = buscador.tipo === 'timeline';
    caja.innerHTML = '';
    if (msj) { var p = document.createElement('p'); p.className = 'busca-aviso'; p.textContent = msj; caja.appendChild(p); }
    if (!res.lista.length) { caja.hidden = false; caja.appendChild(listaTemas()); return; }
    var ol = document.createElement('ol'); ol.className = 'scrollable-list';
    lista.forEach(function (r) {
        var li = r.li.cloneNode(true);
        var meta = li.querySelector('.pub-meta'), tipo = document.createElement('span');
        tipo.className = 'pub-tipo'; tipo.textContent = tipoVisible(r.tab);
        if (meta) meta.insertBefore(tipo, meta.firstChild);
        resaltar(li, res.terminos);
        ol.appendChild(li);
    });
    caja.appendChild(ol);
}

function tipoVisible(tab) {
    return T(TIPOS[tab], { 'articulos': 'Article', 'otros-articulos': 'Article', 'capitulos': 'Chapter', 'documentos': 'Report', 'prensa': 'Press' }[tab]);
}

function filtrarCronologia(lista) {
    document.querySelectorAll('.timeline-item').forEach(function (d) {
        d.hidden = !!lista && !lista.some(function (r) { return r.li === d._li; });
    });
    document.querySelectorAll('.timeline-year').forEach(function (y) { y.hidden = !y.querySelector('.timeline-item:not([hidden])'); });
}

/* ----- Temas y sugerencias ----- */
function temasPorFrecuencia() {
    var n = {};
    registros.forEach(function (r) { r.temas.forEach(function (t) { n[t] = (n[t] || 0) + 1; }); });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; });
}
function botonTema(t) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'tema'; b.dataset.buscar = nombreTema(t); b.textContent = nombreTema(t);
    return b;
}
function listaTemas() {
    var d = document.createElement('div'); d.className = 'temas-lista';
    temasPorFrecuencia().slice(0, 8).forEach(function (t) { d.appendChild(botonTema(t)); });
    return d;
}
function ponerTemas() {
    document.querySelectorAll('.pub-temas').forEach(function (e) { e.remove(); });
    registros.forEach(function (r) {
        if (!r.temas.length || r.tab === 'prensa') return;
        var d = document.createElement('div'); d.className = 'pub-temas';
        r.temas.forEach(function (t) { d.appendChild(botonTema(t)); });
        r.li.appendChild(d);
    });
}

var opciones = [];
function crearOpciones() {
    var vistos = {}, sum = function (txt, clase) {
        txt = txt.trim(); var k = clase + fold(txt);
        if (!txt || /Belmar/.test(txt)) return;
        if (!vistos[k]) { vistos[k] = { txt: txt, clase: clase, n: 0 }; opciones.push(vistos[k]); }
        vistos[k].n++;
    };
    opciones = [];
    registros.forEach(function (r) {
        r.temas.forEach(function (t) { sum(nombreTema(t), 'tema'); });
        separarAutores(r.textos.autores).forEach(function (a) { sum(a[0], 'autor'); });
        if (r.tab !== 'capitulos') sum(r.textos.fuente.replace(/\sQ\d$/, ''), 'fuente');
    });
    opciones.sort(function (a, b) { return b.n - a.n; });
}
function sugerencias(q) {
    var f = fold(q).trim();
    if (!f) return opciones.filter(function (o) { return o.clase === 'tema'; }).slice(0, 7);
    return opciones.filter(function (o) { return fold(o.txt).split(/\s+/).some(function (p, i, a) { return a.slice(i).join(' ').indexOf(f) === 0; }) && fold(o.txt) !== f; }).slice(0, 6);
}

function initSearch() {
    var input = document.querySelector('.search-input'), caja = document.getElementById('sugerencias');
    if (!input) return;
    crearRegistros(); crearVocabulario(); crearOpciones(); ponerTemas();
    var foco = -1, reloj;

    function cerrar() { caja.hidden = true; foco = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
    function abrir() {
        var s = sugerencias(input.value);
        caja.innerHTML = ''; foco = -1;
        if (!s.length) return cerrar();
        s.forEach(function (o, i) {
            var d = document.createElement('div'); d.className = 'sugerencia'; d.id = 'sug-' + i; d.setAttribute('role', 'option');
            var a = document.createElement('span'), b = document.createElement('small');
            a.textContent = o.txt;
            b.textContent = { tema: T('tema', 'topic'), autor: T('coautor', 'co-author'), fuente: T('fuente', 'source') }[o.clase] + ' · ' + o.n;
            d.appendChild(a); d.appendChild(b); d.dataset.valor = o.txt; caja.appendChild(d);
        });
        caja.hidden = false; input.setAttribute('aria-expanded', 'true');
    }
    window.buscarTexto = function (v) { input.value = v; buscador.q = v; buscador.tipo = ''; cerrar(); pintar(); };

    input.addEventListener('focus', abrir);
    input.addEventListener('click', function () { if (caja.hidden) abrir(); });
    input.addEventListener('blur', function () { setTimeout(cerrar, 120); });
    input.addEventListener('input', function () {
        abrir(); clearTimeout(reloj);
        reloj = setTimeout(function () { buscador.q = input.value; buscador.tipo = ''; pintar(); }, 130);
    });
    input.addEventListener('keydown', function (e) {
        var ops = caja.querySelectorAll('.sugerencia');
        if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !caja.hidden && ops.length) {
            e.preventDefault();
            foco = (foco + (e.key === 'ArrowDown' ? 1 : -1) + ops.length) % ops.length;
            ops.forEach(function (o, i) { o.classList.toggle('activa', i === foco); o.setAttribute('aria-selected', String(i === foco)); });
            input.setAttribute('aria-activedescendant', 'sug-' + foco);
        } else if (e.key === 'Enter') {
            clearTimeout(reloj);
            if (foco >= 0 && ops[foco]) buscarTexto(ops[foco].dataset.valor); else { buscador.q = input.value; cerrar(); pintar(); }
        } else if (e.key === 'Escape') { if (!caja.hidden && input.value) cerrar(); else buscarTexto(''); }
    });
    caja.addEventListener('mousedown', function (e) {
        var d = e.target.closest('.sugerencia'); if (!d) return;
        e.preventDefault(); buscarTexto(d.dataset.valor);
    });
    document.querySelector('.search-clear').addEventListener('click', function () { buscarTexto(''); input.focus(); });
    document.addEventListener('click', function (e) {
        var b = e.target.closest('.tema'); if (!b) return;
        buscarTexto(b.dataset.buscar);
        document.querySelector('.search-container').scrollIntoView({ block: 'start' });
    });
    /* Con una búsqueda activa, las pestañas filtran los resultados por tipo */
    document.querySelector('.tabs').addEventListener('click', function (e) {
        var t = e.target.closest('.tab');
        if (!t || !document.body.classList.contains('buscando')) return;
        e.stopPropagation();
        buscador.tipo = buscador.tipo === t.dataset.tab ? '' : t.dataset.tab;
        pintar();
    }, true);

    var q = new URLSearchParams(location.search).get('q');
    if (q) { input.value = q; buscador.q = q; }
    pintar();
}
