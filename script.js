/* Búsqueda sin tildes: «corrupcion» encuentra «corrupción». Conserva el largo del texto (NFC). */
function fold(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

/* ===== Init ===== */
document.addEventListener('DOMContentLoaded', function () {
    initTitleBold();
    initUltimaPub();
    initUltimaPrensa();
    initTabs();
    initMetadata();
    initAbstracts();
    initBackToTop();
    initTimeline();
    initScrollProgress();
    initCopyCite();
    initSortToggle();
    initCleanLinks();
    initSearch();
    initIdioma();
    initDesierto();
});

/* ===== Acortar enlaces DOI largos a "DOI ↗" ===== */
function initCleanLinks() {
    var links = document.querySelectorAll('.scrollable-list a[href*="doi.org"]');
    links.forEach(function (a) {
        a.classList.add('doi-link');
        a.textContent = 'DOI ↗';
    });
}

/* ===== Bold publication titles ===== */
function initTitleBold() {
    var items = document.querySelectorAll('.scrollable-list li');
    items.forEach(function (li) {
        var html = li.innerHTML;
        var updated = html.replace(
            /(\(\d{4}\)\.\s*)(.+)(\.\s*(?:<em|En\s))/,
            '$1<span class="pub-title-text">$2</span>$3'
        );
        if (updated !== html) {
            li.innerHTML = updated;
        }
    });
}

/* ===== Última publicación (auto from first article) ===== */
function initUltimaPub() {
    var articulo = document.querySelector('#articulos .scrollable-list li');
    var container = document.getElementById('ultima-pub');

    if (articulo && container) {
        var texto = articulo.innerHTML;
        var match = texto.match(/\((\d{4})\)\.\s*([^.]+\.)/);
        var año = match ? match[1] : '';
        var titulo = match ? match[2].trim() : '';
        var revista = articulo.querySelector('em')
            ? articulo.querySelector('em').textContent
            : '';
        var link = articulo.querySelector('a')
            ? articulo.querySelector('a').href
            : '';
        var abstract = articulo.dataset.abstract || '';

        container.innerHTML =
            '<p class="ultima-titulo">' + titulo + '</p>' +
            '<p class="ultima-meta"><em>' + revista + '</em> (' + año + ')' +
            (link ? ' <a href="' + link + '" class="ultima-link">Ver →</a>' : '') +
            '</p>';
    }
}

/* ===== Última prensa (auto from first press item) ===== */
function initUltimaPrensa() {
    // La aparición más reciente de cualquier lista de Prensa (data-fecha manda; si no, el año)
    var items = Array.prototype.slice.call(document.querySelectorAll('#prensa .scrollable-list li'));
    var container = document.getElementById('ultima-prensa');
    if (!items.length || !container) return;
    function clave(li) {
        if (li.dataset.fecha) return li.dataset.fecha;
        var y = li.textContent.match(/\((\d{4})\)/);
        return y ? y[1] + '-00-00' : '0000';
    }
    var prensaItem = items.reduce(function (a, b) { return clave(b) > clave(a) ? b : a; });
    var texto = prensaItem.textContent;
    var emEl = prensaItem.querySelector('em');
    var medio = emEl ? emEl.textContent : '';
    var resto = texto.replace(/^[\s\S]*?\(\d{4}\)\.\s*/, '');
    var fin = medio ? resto.indexOf(medio) : -1;
    var titulo = (fin > 0 ? resto.slice(0, fin) : resto).trim().replace(/[.\s]+$/, '');
    var linkEl = prensaItem.querySelector('a');
    var link = linkEl ? linkEl.href : '';
    var yearMatch = texto.match(/\((\d{4})\)/);
    var año = yearMatch ? yearMatch[1] : '';
    container.innerHTML =
        '<p class="ultima-prensa-titulo">' + titulo + '</p>' +
        '<p class="ultima-prensa-meta"><em>' + medio + '</em> (' + año + ')' +
        (link ? ' <a href="' + link + '" class="ultima-link">Ver →</a>' : '') +
        '</p>';
}

/* ===== Tabs with item counts ===== */
function initTabs() {
    var tabs = document.querySelectorAll('.tab');

    // Add item counts to each tab
    tabs.forEach(function (tab) {
        var target = tab.getAttribute('data-tab');
        var panel = document.getElementById('panel-' + target);
        if (panel) {
            var items = panel.querySelectorAll('.scrollable-list li');
            var cards = panel.querySelectorAll('.project-card');
            var count = items.length + cards.length;
            if (count > 0) {
                var countSpan = document.createElement('span');
                countSpan.className = 'tab-count';
                countSpan.textContent = count;
                tab.appendChild(countSpan);
            }
        }
    });

    // Tab click handlers
    tabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
            activateTab(tab, tabs);
        });
    });

    // Load tab from URL hash
    var hash = window.location.hash.replace('#', '');
    if (hash) {
        var hashTab = document.querySelector('.tab[data-tab="' + hash + '"]');
        if (hashTab) activateTab(hashTab, tabs);
    }

    // Handle back/forward
    window.addEventListener('hashchange', function () {
        var h = window.location.hash.replace('#', '');
        var t = document.querySelector('.tab[data-tab="' + h + '"]');
        if (t) activateTab(t, tabs);
    });
}

function activateTab(tab, tabs) {
    var target = tab.getAttribute('data-tab');

    tabs.forEach(function (t) { t.classList.remove('active'); });
    tab.classList.add('active');

    document.querySelectorAll('.tab-panel').forEach(function (panel) {
        panel.classList.remove('active');
    });
    var panel = document.getElementById('panel-' + target);
    if (panel) panel.classList.add('active');

    // Update URL hash
    history.replaceState(null, '', '#' + target);

    // Update page title
    var tabText = tab.textContent.replace(/\d+/g, '').trim();
    document.title = 'Fabián Belmar — ' + tabText;
}

/* ===== Journal database (quartile = best SJR quartile, citescore) ===== */
var JOURNAL_DB = {
    'Political Studies Review': { quartile: 'Q1' },
    'Societies': { quartile: 'Q2', citescore: 3.0 },
    'Ethnic and Racial Studies': { quartile: 'Q1', citescore: 5.5 },
    'Policy Studies': { quartile: 'Q1', citescore: 5.8 },
    'Public Integrity': { quartile: 'Q1', citescore: 1.9 },
    'Politics': { quartile: 'Q1', citescore: 4.8 },
    'Social Sciences': { quartile: 'Q2', citescore: 3.1 },
    'Política y Sociedad': { quartile: 'Q3', citescore: 0.9 }
};

/* ===== Metadata columns (year, journal, quartile, score) ===== */
function initMetadata() {
    var items = document.querySelectorAll('.scrollable-list li');

    items.forEach(function (li) {
        var text = li.textContent;

        // Extract year
        var yearMatch = text.match(/\((\d{4})\)/);
        var year = yearMatch ? yearMatch[1] : '';

        // Extract journal from <em>
        var emEl = li.querySelector('em');
        var journalFull = emEl ? emEl.textContent : '';
        var journalDisplay = journalFull;
        if (journalDisplay.length > 25) {
            journalDisplay = journalDisplay.substring(0, 22) + '...';
        }

        // Lookup quartile and citescore from database, fallback to data attributes
        var dbEntry = JOURNAL_DB[journalFull] || {};
        var quartile = li.dataset.quartile || dbEntry.quartile || '';
        var citescore = li.dataset.score || (dbEntry.citescore ? 'CiteScore ' + dbEntry.citescore : '');

        var meta = document.createElement('div');
        meta.className = 'pub-meta';

        if (year) {
            var yearSpan = document.createElement('span');
            yearSpan.className = 'pub-year';
            yearSpan.textContent = year;
            meta.appendChild(yearSpan);
        }

        if (journalDisplay) {
            var journalSpan = document.createElement('span');
            journalSpan.className = 'pub-journal';
            journalSpan.textContent = journalDisplay;
            meta.appendChild(journalSpan);
        }

        if (quartile) {
            var qSpan = document.createElement('span');
            qSpan.className = 'pub-quartile pub-quartile-' + quartile.toLowerCase();
            qSpan.textContent = quartile;
            qSpan.setAttribute('data-tooltip', 'Mejor cuartil SJR');
            meta.appendChild(qSpan);
        }

        if (citescore) {
            var sSpan = document.createElement('span');
            sSpan.className = 'pub-score';
            sSpan.setAttribute('data-tooltip', 'Scopus CiteScore 2024');
            sSpan.textContent = citescore;
            meta.appendChild(sSpan);
        }

        if (li.dataset.citas) {
            var cSpan = document.createElement('span');
            cSpan.className = 'pub-score pub-citas';
            cSpan.setAttribute('data-tooltip', 'Google Scholar, enero de 2027');
            cSpan.textContent = li.dataset.citas + ' citas';
            meta.appendChild(cSpan);
        }

        if (meta.childNodes.length) {
            li.insertBefore(meta, li.firstChild);
        }
    });
}

/* ===== Abstracts (always open, side layout) ===== */
function initAbstracts() {
    var items = document.querySelectorAll('li[data-abstract]');

    items.forEach(function (li) {
        var abstract = li.getAttribute('data-abstract');
        if (!abstract) return;

        // Wrap citation content
        var citation = document.createElement('div');
        citation.className = 'pub-citation';
        while (li.firstChild) {
            citation.appendChild(li.firstChild);
        }

        // Abstract — bloque debajo de la cita
        var content = document.createElement('div');
        content.className = 'abstract-content';
        content.textContent = abstract;

        li.appendChild(citation);
        li.appendChild(content);
    });

    // Citas sin abstract: envolver para limitar la medida de lectura
    var plain = document.querySelectorAll('.scrollable-list li:not([data-abstract])');
    plain.forEach(function (li) {
        if (li.querySelector('.pub-citation')) return;
        var citation = document.createElement('div');
        citation.className = 'pub-citation';
        while (li.firstChild) {
            citation.appendChild(li.firstChild);
        }
        li.appendChild(citation);
    });
}

/* ===== Dark Mode ===== */
function toggleTheme() {
    var current = document.documentElement.getAttribute('data-theme');
    var next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    updateThemeButton(next);
}

function updateThemeButton(theme) {
    var btn = document.querySelector('.theme-toggle');
    if (btn) {
        // Icono de lo que hará el botón: sol para volver a claro, luna para pasar a oscuro
        btn.innerHTML = theme === 'dark'
            ? '<iconify-icon icon="mdi:white-balance-sunny" width="18"></iconify-icon>'
            : '<iconify-icon icon="mdi:weather-night" width="18"></iconify-icon>';
        btn.title = theme === 'dark' ? 'Modo claro' : 'Modo oscuro';
        btn.setAttribute('aria-label',
            theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
    }
}

/* ===== Sort Toggle ===== */
function initSortToggle() {
    var btn = document.querySelector('.sort-toggle');
    if (!btn) return;
    var reversed = true; // default: newest first

    btn.addEventListener('click', function () {
        if (document.body.classList.contains('buscando')) {
            buscador.porFecha = !buscador.porFecha;
            pintar();
            return;
        }
        reversed = !reversed;
        btn.textContent = reversed ? '↕' : '↕';
        btn.title = reversed ? 'Orden: más reciente primero' : 'Orden: más antiguo primero';

        var lists = document.querySelectorAll('.scrollable-list');
        lists.forEach(function (ol) {
            var items = Array.from(ol.querySelectorAll('li'));
            items.reverse();
            items.forEach(function (li) { ol.appendChild(li); });
        });
    });
}

/* ===== Equal Height for Publications ===== */
function initEqualHeight() {
    // Need all panels visible momentarily to measure
    var panels = document.querySelectorAll('.tab-panel');
    panels.forEach(function (p) {
        if (!p.classList.contains('active')) {
            p.style.display = 'block';
            p.style.visibility = 'hidden';
            p.style.position = 'absolute';
        }
    });

    var items = document.querySelectorAll('.scrollable-list li');
    var maxHeight = 0;
    items.forEach(function (li) {
        var h = li.offsetHeight;
        if (h > maxHeight) maxHeight = h;
    });

    // Restore panels
    panels.forEach(function (p) {
        if (!p.classList.contains('active')) {
            p.style.display = '';
            p.style.visibility = '';
            p.style.position = '';
        }
    });

    if (maxHeight > 0) {
        items.forEach(function (li) {
            li.style.minHeight = maxHeight + 'px';
        });
    }
}

/* ===== Scroll Progress ===== */
function initScrollProgress() {
    var bar = document.querySelector('.scroll-progress');
    if (!bar) return;

    window.addEventListener('scroll', function () {
        var scrollTop = window.scrollY;
        var docHeight = document.documentElement.scrollHeight - window.innerHeight;
        var progress = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
        bar.style.width = progress + '%';
    });
}

/* ===== Copy Citation ===== */
function textoCita(li) {
    var c = li.querySelector('.pub-citation').cloneNode(true);
    c.querySelectorAll('.pub-meta, .pub-temas, .pdf-link').forEach(function (a) { a.remove(); });
    c.querySelectorAll('a').forEach(function (a) { a.textContent = a.href; });
    return c.textContent.replace(/\s+/g, ' ').replace(/ · /g, ' ').trim();
}

function textoBibtex(li) {
    var c = citaLimpia(li);
    var m = c.match(/^(.*?)\s*\((\d{4})\)\.\s*(.*)$/);
    var tit = li.querySelector('.pub-title-text').textContent.trim();
    var em = li.querySelector('.pub-citation em').textContent.trim();
    var autores = separarAutores(m[1]).map(function (a) { return a.join(', '); }).join(' and ') + (/VV\.AA\./.test(m[1]) ? ' and others' : '');
    var resto = m[3].slice(m[3].indexOf(em, tit.length) + em.length);
    var vol = resto.match(/^,\s*(\d+)(?:\((\d+)\))?(?:,\s*([\d]+(?:[-–]\d+)?))?/) || [];
    var doi = li.querySelector('a[href*="doi.org"]');
    var capitulo = !!li.closest('#capitulos') || / En .*\((Eds?|Dirs?)\.\)/.test(c);
    var informe = /Centro de Estudios Públicos/.test(resto);
    var clave = fold(autores.split(',')[0]).replace(/[^a-z]/g, '') + m[2] + (fold(tit).match(/[a-z]{4,}/) || [''])[0];
    var campos = [['author', autores], ['title', '{' + tit + '}'], [capitulo ? 'booktitle' : 'journal', em], ['year', m[2]],
        ['volume', informe ? '' : vol[1]], ['number', informe ? vol[1] : vol[2]], ['pages', vol[3] && vol[3].replace(/[-–]/, '--')],
        ['publisher', informe ? 'Centro de Estudios Públicos' : ''], ['doi', doi ? doi.href.replace(/^.*doi\.org\//, '') : '']];
    return '@' + (capitulo ? 'incollection' : 'article') + '{' + clave + ',\n' + campos.filter(function (x) { return x[1]; })
        .map(function (x) { return '  ' + x[0] + ' = {' + x[1] + '}'; }).join(',\n') + '\n}';
}

function initCopyCite() {
    document.querySelectorAll('.scrollable-list li').forEach(function (li) {
        var meta = li.querySelector('.pub-meta') || li;
        function boton(formato, texto) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'copy-cite';
            btn.dataset.formato = formato;
            btn.textContent = texto;
            meta.appendChild(btn);
        }
        boton('apa', 'Copiar');
        if (!li.closest('#prensa') && li.querySelector('.pub-title-text') && li.querySelector('.pub-citation em')) boton('bibtex', 'BibTeX');
    });

    // Un solo manejador: sirve también para las copias que muestra el buscador
    document.addEventListener('click', function (e) {
        var btn = e.target.closest('.copy-cite');
        if (!btn) return;
        var li = btn.closest('li'), antes = btn.dataset.formato === 'apa' ? T('Copiar', 'Copy') : 'BibTeX';
        navigator.clipboard.writeText(btn.dataset.formato === 'apa' ? textoCita(li) : textoBibtex(li)).then(function () {
            btn.textContent = T('Copiado', 'Copied');
            btn.classList.add('copied');
            setTimeout(function () { btn.textContent = antes; btn.classList.remove('copied'); }, 1500);
        });
    });
}

/* ===== Back to Top ===== */
function initBackToTop() {
    var btn = document.querySelector('.back-to-top');
    if (!btn) return;

    window.addEventListener('scroll', function () {
        if (window.scrollY > 400) {
            btn.classList.add('visible');
        } else {
            btn.classList.remove('visible');
        }
    });

    btn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
}

/* ===== Timeline ===== */
function initTimeline() {
    var container = document.getElementById('timeline-container');
    if (!container) return;

    var TYPE_LABELS = {
        'articulos': 'Artículo',
        'otros-articulos': 'Artículo',
        'capitulos': 'Capítulo',
        'documentos': 'Documento',
        'prensa': 'Prensa'
    };

    // Collect all publications from all panels
    var items = [];
    var panels = document.querySelectorAll('.tab-panel');

    panels.forEach(function (panel) {
        var panelId = panel.id.replace('panel-', '');
        var type = TYPE_LABELS[panelId];
        if (!type) return;

        var lis = panel.querySelectorAll('.scrollable-list li');
        lis.forEach(function (li) {
            var yearMatch = li.textContent.match(/\((\d{4})\)/);
            if (!yearMatch) return;
            var year = parseInt(yearMatch[1]);

            // Extract short title
            var text = li.textContent;
            // Get source
            var emEl = li.querySelector('em');
            var source = emEl ? emEl.textContent : '';

            // Título completo: del año hasta la revista/medio (no corta en el primer punto)
            var titleEl = li.querySelector('.pub-title-text');
            var title = titleEl ? titleEl.textContent.trim() : '';
            if (!title) {
                var start = text.search(/\(\d{4}\)\.\s*/);
                var rest = start >= 0 ? text.slice(start).replace(/^\(\d{4}\)\.\s*/, '') : '';
                var end = source ? rest.indexOf(source) : -1;
                title = (end > 0 ? rest.slice(0, end) : rest).trim().replace(/[.\s]+$/, '');
            }
            if (title.length > 110) title = title.substring(0, 107) + '…';

            // Get link
            var linkEl = li.querySelector('a');
            var link = linkEl ? linkEl.href : '';

            items.push({
                year: year,
                type: type,
                title: title,
                source: source,
                link: link,
                originalLi: li,
                tabId: panelId
            });
        });
    });

    // Sort by year descending
    items.sort(function (a, b) { return b.year - a.year; });

    // Group by year
    var years = {};
    items.forEach(function (item) {
        if (!years[item.year]) years[item.year] = [];
        years[item.year].push(item);
    });

    // Render
    var sortedYears = Object.keys(years).sort(function (a, b) { return b - a; });
    sortedYears.forEach(function (year) {
        var yearDiv = document.createElement('div');
        yearDiv.className = 'timeline-year';

        var label = document.createElement('div');
        label.className = 'timeline-year-label';
        label.textContent = year;
        yearDiv.appendChild(label);

        var list = document.createElement('div');
        list.className = 'timeline-items';

        years[year].forEach(function (item) {
            var itemDiv = document.createElement('div');
            itemDiv.className = 'timeline-item';
            itemDiv._li = item.originalLi;

            var typeSpan = document.createElement('span');
            typeSpan.className = 'timeline-item-type';
            typeSpan.textContent = item.type;
            itemDiv.appendChild(typeSpan);

            itemDiv.appendChild(document.createTextNode(item.title));

            if (item.source) {
                var sourceEm = document.createElement('em');
                sourceEm.textContent = ' ' + item.source;
                sourceEm.style.color = 'var(--color-text-muted)';
                itemDiv.appendChild(sourceEm);
            }

            if (item.link) {
                var a = document.createElement('a');
                a.href = item.link;
                a.textContent = '→';
                itemDiv.appendChild(a);
            }

            // Click to navigate to original
            itemDiv.style.cursor = 'pointer';
            itemDiv.addEventListener('click', (function (itm) {
                return function (e) {
                    if (e.target.tagName === 'A') return;
                    if (document.body.classList.contains('buscando')) buscarTexto('');
                    var tab = document.querySelector('.tab[data-tab="' + itm.tabId + '"]');
                    var tabs = document.querySelectorAll('.tab');
                    if (tab) activateTab(tab, tabs);
                    // Highlight original item
                    itm.originalLi.style.transition = 'background-color 0.3s';
                    itm.originalLi.style.backgroundColor = 'var(--color-highlight)';
                    itm.originalLi.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    setTimeout(function () {
                        itm.originalLi.style.backgroundColor = '';
                    }, 1500);
                };
            })(item));

            list.appendChild(itemDiv);
        });

        yearDiv.appendChild(list);
        container.appendChild(yearDiv);
    });
}

/* ===== Español / inglés ===== */
var TEXTOS_EN = [
    ['.info--lema', 'Researcher. Digital methods and computational social science.'],
    ['.info-cep', 'Researcher, C22-Centro de Estudios Públicos (CEP)'],
    ['.info-sodas', 'Adjunct Researcher, Millennium Nucleus SODAS (social data science)'],
    ['.info-uai', 'PhD in Political Processes and Institutions, Universidad Adolfo Ibáñez (UAI)'],
    ['.info-utalca', 'BA in Political Science and Public Administration, Universidad de Talca'],
    ['.inicio-recientes .bloque:nth-child(1) h3', 'Latest publication'],
    ['.inicio-recientes .bloque:nth-child(2) h3', 'Latest in the press'],
    ['.metricas__cifras span:first-child', 'citations'],
    ['.ventana:nth-child(1) .ventana__pie span', 'Votes in Congress, up to date'],
    ['.ventana:nth-child(2) .ventana__pie span', 'Map of authors and interpretations'],
    ['.tab[data-tab="articulos"]', 'Articles'], ['.tab[data-tab="otros-articulos"]', 'Other journals'],
    ['.tab[data-tab="capitulos"]', 'Chapters'], ['.tab[data-tab="documentos"]', 'Reports'],
    ['.tab[data-tab="prensa"]', 'Press'], ['.tab[data-tab="timeline"]', 'Timeline'],
    ['#articulos h2', 'Articles '], ['#articulos h2 .subtitle', '(WoS and/or Scopus)'], ['#articulos > p', 'Peer-reviewed articles indexed in Web of Science or Scopus.'],
    ['#otros-articulos h2', 'Other journals '], ['#otros-articulos h2 .subtitle', '(other indexes)'], ['#otros-articulos > p', 'Peer-reviewed articles in regional indexes.'],
    ['#capitulos h2', 'Book chapters'], ['#capitulos > p', 'Contributions to edited volumes.'],
    ['#documentos h2', 'Reports'], ['#documentos > p', 'Policy papers and working papers.'],
    ['#prensa h2', 'Press'], ['#prensa > p:not(.media-note)', 'Opinion columns, interviews and mentions.'],
    ['#prensa .media-note', 'Compiled automatically; it may contain errors or omissions.'],
    ['#cronologia h2', 'Timeline'], ['#cronologia > p', 'Everything above, by year.']
];

/* Cambia solo el primer texto del elemento; conserva enlaces, contadores y números */
function nodoTexto(el) {
    var n = Array.prototype.filter.call(el.childNodes, function (x) { return x.nodeType === 3 && x.textContent.trim(); })[0];
    return n || null;
}

function ponerIdioma(lang) {
    document.documentElement.lang = lang;
    var en = lang === 'en';
    TEXTOS_EN.forEach(function (x) {
        var el = document.querySelector(x[0]), n = el && nodoTexto(el);
        if (!n) return;
        if (n._es === undefined) n._es = n.textContent;
        n.textContent = en ? x[1] + (/\u00a0$/.test(n._es) ? '\u00a0' : '') : n._es;
    });
    var b = document.querySelector('.lang-toggle');
    b.textContent = en ? 'ES' : 'EN';
    b.title = en ? 'Ver en español' : 'View in English';
    b.setAttribute('aria-label', b.title);
    var input = document.querySelector('.search-input');
    input.placeholder = en ? 'Search by topic, title, year, co-author...' : 'Buscar por tema, título, año, coautor...';
    input.setAttribute('aria-label', en ? 'Search publications' : 'Buscar publicaciones');
    document.querySelectorAll('.copy-cite[data-formato="apa"]').forEach(function (c) { c.textContent = en ? 'Copy' : 'Copiar'; });
    document.querySelectorAll('.pub-citas').forEach(function (c) { c.textContent = c.textContent.replace(/citas|citations/, en ? 'citations' : 'citas'); });
    document.querySelectorAll('.timeline-item').forEach(function (d) {
        var t = d._li.closest('.tab-panel').id.replace('panel-', '');
        d.querySelector('.timeline-item-type').textContent = tipoVisible(t);
    });
    document.querySelectorAll('.pub-citation a').forEach(function (a) { if (/^(Enlace|Link)$/.test(a.textContent)) a.textContent = en ? 'Link' : 'Enlace'; });
    crearOpciones(); ponerTemas(); pintar();
}

function initIdioma() {
    var b = document.querySelector('.lang-toggle'), pedido = new URLSearchParams(location.search).get('lang');
    b.addEventListener('click', function () {
        var nuevo = document.documentElement.lang === 'en' ? 'es' : 'en', url = new URL(location.href);
        if (nuevo === 'en') url.searchParams.set('lang', 'en'); else url.searchParams.delete('lang');
        history.replaceState(null, '', url);
        ponerIdioma(nuevo);
    });
    ponerIdioma(pedido === 'en' ? 'en' : 'es');
}

/* ===== El desierto se mueve al bajar =====
   Un solo sol hace todo el viaje: sale de la cabecera, baja por el margen
   derecho según cuánto se ha leído y se pone tras las dunas del pie.
   Detrás deja huellas de paso irregular, marcadas en la página. */
function initDesierto() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var raiz = document.documentElement, contenido = document.querySelector('.content'), pie = document.querySelector('.site-footer'), tabs = document.querySelector('.tabs'),
        base = document.querySelector('.mosaico'), grilla = document.querySelector('.inicio-grid'), pendiente = false;
    // Caminata fremen según Herbert: paso, arrastre, arrastre, paso, paso, espera, arrastre, paso;
    // y su variante: paso, pausa, paso-paso, deslizamiento, pausa. En la espera los pies quedan juntos.
    // Cada número es la distancia desde la huella anterior; las distancias varían para que nunca haya ritmo.
    var PASOS = [['p', 44], ['a', 60], ['a', 56], ['p', 34], ['p', 22], ['e', 2], ['a', 84], ['p', 36], ['p', 50], ['e', 2], ['p', 62], ['p', 18], ['a', 66], ['e', 2]], VARIA = [1, 1.18, 0.9, 1.3, 1.06], pasos = [], clave = '';
    var sol = document.createElement('div'), huellas = document.createElement('div');
    sol.id = 'viajero'; sol.className = 'mosaico'; huellas.className = 'huellas';
    [sol, huellas].forEach(function (e) { e.setAttribute('aria-hidden', 'true'); contenido.appendChild(e); });
    raiz.classList.add('sol-viaja');
    function par(n) { return Math.round(n / 2) * 2; }
    function tramo(n) { n = Math.max(0, Math.min(1, n)); return n * n * (3 - 2 * n); }
    function mezcla(a, b, t) { return a + (b - a) * t; }
    // El camino cruza la página de lado a lado: cuánto se aparta del centro a cada altura
    var origen = 0, largoOnda = 200;
    function curva(h) { var u = (h - origen) / largoOnda; return 0.8 * Math.cos(u) + 0.2 * Math.cos(u * 2.6 + 0.5); }
    function mover() {
        pendiente = false;
        var y = Math.max(0, window.scrollY), ancho = raiz.clientWidth, alto = window.innerHeight, chico = ancho <= 768, cerca = Math.min(y, 700);
        raiz.style.setProperty('--b1', par(cerca * 0.22) + 'px');
        raiz.style.setProperty('--b2', par(cerca * 0.11) + 'px');
        var total = Math.max(1, raiz.scrollHeight - alto), desde = Math.min(480, total * 0.6);
        var b = base.getBoundingClientRect(), p = pie.getBoundingClientRect();
        // Tres paradas: cabecera, margen y pie
        var vaiven = Math.min(ancho / 2 - (chico ? 18 : 50), 620), centro = ancho / 2;
        var arriba = tabs.offsetHeight + 34, lee = Math.max(0, Math.min(1, (y - desde) / (total - desde)));
        origen = desde + arriba; largoOnda = Math.max(chico ? 115 : 190, vaiven * 0.42);
        var x1 = b.left + b.width / 2, y1 = b.top + b.height / 2 + y * 0.6;
        var y2 = mezcla(arriba, alto - 110, lee), x2 = centro + vaiven * curva(y + y2);
        var d3 = chico ? 120 : 168, x3 = ancho - (chico ? 90 : Math.max(150, ancho * 0.16)), y3 = p.bottom - 124;
        var ida = tramo(y / desde), antes = Math.max(0, alto - p.top - y), vuelta = tramo((alto - p.top - antes) / Math.max(1, p.height - antes));
        var d = mezcla(mezcla(b.width, chico ? 24 : 42, ida), d3, vuelta);
        var cx = mezcla(mezcla(x1, x2, ida), x3, vuelta), cy = mezcla(mezcla(y1, y2, ida), y3, vuelta);
        d = par(d);
        sol.style.setProperty('width', d + 'px', 'important');
        sol.style.setProperty('height', d + 'px', 'important');
        sol.style.transform = 'translate(' + Math.round(cx - d / 2) + 'px,' + Math.round(cy - d / 2) + 'px)';
        // Arriba, lo que queda bajo el horizonte no se dibuja
        var corte = Math.max(0, cy + d / 2 - (grilla.getBoundingClientRect().bottom - 82)) * (1 - tramo(y / 160));
        sol.style.clipPath = 'inset(0 0 ' + Math.ceil(corte / 8) * 8 + 'px 0)';
        // Huellas: fijas en la página, aparecen de a una detrás del sol y apuntan hacia donde va el camino
        var celda = chico ? 32 : 64, inicio = desde + arriba + 20, inclina = vaiven * (curva(y + y2 + 6) - curva(y + y2 - 6)) / 12, hasta = Math.min(y + y2 - (chico ? 22 : 38) / Math.sqrt(1 + inclina * inclina), p.top + y - 10), c = contenido.getBoundingClientRect();
        if (clave !== ancho + '/' + inicio) { clave = ancho + '/' + inicio; pasos = []; huellas.textContent = ''; }
        while ((pasos.length ? pasos[pasos.length - 1].h : inicio) < hasta) {
            var n = pasos.length, previa = n ? pasos[n - 1].h : inicio - 30;
            var giro = vaiven * (curva(previa + 6) - curva(previa - 6)) / 12, largo = Math.sqrt(1 + giro * giro);
            var paso = PASOS[n % PASOS.length], h = previa + paso[1] * (paso[0] === 'e' ? 1 : VARIA[n % VARIA.length]) * (chico ? 0.55 : 1) / largo;
            giro = vaiven * (curva(h + 6) - curva(h - 6)) / 12; largo = Math.sqrt(1 + giro * giro);
            var lado = (n % 2 ? 1 : -1) * (chico ? 4 : 8), cual = Math.max(0, Math.min(10, Math.round(Math.atan(giro) * 12 / Math.PI) + 5)), arrastra = paso[0] === 'a';
            var e = document.createElement('i');
            e.style.left = par(centro + vaiven * curva(h) + lado / largo - celda / 2 - c.left) + 'px';
            e.style.top = par(h - lado * giro / largo - celda / 2 - c.top - y) + 'px';
            e.style.backgroundPosition = -cual * celda + 'px ' + -celda * ((n % 2) + (arrastra ? 2 : 0)) + 'px';
            huellas.appendChild(e);
            pasos.push({ h: h, e: e });
        }
        pasos.forEach(function (q) { q.e.style.display = q.h <= hasta ? '' : 'none'; });
    }
    window.addEventListener('scroll', function () {
        if (!pendiente) { pendiente = true; requestAnimationFrame(mover); }
    }, { passive: true });
    window.addEventListener('resize', mover);
    if (window.ResizeObserver) new ResizeObserver(mover).observe(contenido); // al cambiar de pestaña
    mover();
}
