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
