/* Páginas fusionadas: marca en el índice lateral la sección que se está leyendo. */
(function () {
  var enlaces = document.querySelectorAll('.ep-pag-indice a');
  if (!enlaces.length || !('IntersectionObserver' in window)) return;
  var porId = {};
  enlaces.forEach(function (a) { porId[a.getAttribute('href').slice(1)] = a; });
  var visibles = {};
  var obs = new IntersectionObserver(function (entradas) {
    entradas.forEach(function (e) { visibles[e.target.id] = e.isIntersecting; });
    var actual = null;
    document.querySelectorAll('.ep-pag-sec').forEach(function (s) { if (!actual && visibles[s.id]) actual = s.id; });
    if (!actual) return;
    enlaces.forEach(function (a) { a.classList.remove('activo'); });
    if (porId[actual]) porId[actual].classList.add('activo');
  }, { rootMargin: '-15% 0px -60% 0px' });
  document.querySelectorAll('.ep-pag-sec').forEach(function (s) { obs.observe(s); });
})();

/* Lupa del menú: abre un buscador desplegable; el enlace lleva a la búsqueda avanzada. */
(function () {
  var li = document.querySelector('#primaryNav .nmi_type_search');
  if (!li) return;
  var enlace = li.querySelector('a');
  var destino = enlace.getAttribute('href');
  var en = (document.documentElement.lang || '').slice(0, 2) === 'en';
  var T = en ? { etiqueta: 'Search the journal', ph: 'Search articles, authors, topics…', boton: 'Search', avanzada: 'Advanced search →' }
             : { etiqueta: 'Buscar en la revista', ph: 'Buscar artículos, autores, temas…', boton: 'Buscar', avanzada: 'Búsqueda avanzada →' };
  li.classList.add('ep-buscar');
  var panel = document.createElement('div');
  panel.className = 'ep-buscar-panel';
  panel.setAttribute('role', 'search');
  panel.innerHTML =
    '<form action="' + destino + '" method="get">' +
    '<label class="ep-oculto" for="ep-buscar-q">' + T.etiqueta + '</label>' +
    '<input id="ep-buscar-q" name="query" type="search" placeholder="' + T.ph + '" autocomplete="off">' +
    '<button type="submit">' + T.boton + '</button></form>' +
    '<a class="ep-buscar-avanzada" href="' + destino + '">' + T.avanzada + '</a>';
  li.appendChild(panel);
  enlace.setAttribute('aria-expanded', 'false');
  function abrir(si) {
    li.classList.toggle('abierto', si);
    enlace.setAttribute('aria-expanded', si ? 'true' : 'false');
    if (si) setTimeout(function () { panel.querySelector('input').focus(); }, 30);
  }
  enlace.addEventListener('click', function (ev) {
    if (window.innerWidth < 992) return; // en el celular va directo a la página de búsqueda
    ev.preventDefault();
    abrir(!li.classList.contains('abierto'));
  });
  document.addEventListener('click', function (ev) { if (!li.contains(ev.target)) abrir(false); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') abrir(false); });
})();

/* Accesibilidad: los selectores de fecha de la búsqueda no traen etiqueta */
(function () {
  var en = (document.documentElement.lang || '').slice(0, 2) === 'en';
  var nombres = en ? { Year: 'year', Month: 'month', Day: 'day', dateFrom: 'From', dateTo: 'To' } : { Year: 'año', Month: 'mes', Day: 'día', dateFrom: 'Desde', dateTo: 'Hasta' };
  document.querySelectorAll('select[name^="dateFrom"], select[name^="dateTo"]').forEach(function (s) {
    if (s.getAttribute('aria-label')) return;
    var m = s.name.match(/^(dateFrom|dateTo)(Year|Month|Day)$/);
    if (m) s.setAttribute('aria-label', nombres[m[1]] + ' (' + nombres[m[2]] + ')');
  });
})();

/* Compartir: copiar el enlace del artículo */
document.addEventListener('click', function (ev) {
  var b = ev.target.closest && ev.target.closest('.ep-copiar');
  if (!b) return;
  var aviso = b.closest('.ep-compartir').querySelector('.ep-compartir-aviso');
  var listo = function () { if (aviso) { aviso.textContent = b.dataset.ok; setTimeout(function () { aviso.textContent = ''; }, 2500); } };
  if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.url).then(listo, listo); else listo();
});

/* Referencias: si vienen como texto corrido con saltos de línea, cada una pasa a ser un párrafo y los DOI y direcciones quedan como enlaces */
(function () {
  document.querySelectorAll('.article-details-references-value').forEach(function (caja) {
    if (caja.querySelector('p')) return;
    var partes = caja.innerHTML.split(/<br\s*\/?>/i).map(function (t) { return t.trim(); }).filter(Boolean);
    caja.innerHTML = partes.map(function (t) {
      return '<p>' + t.replace(/(https?:\/\/[^\s<]+[^\s<.,;)])/g, '<a href="$1">$1</a>') + '</p>';
    }).join('');
  });
})();
