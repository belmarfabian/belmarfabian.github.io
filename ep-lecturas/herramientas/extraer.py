"""Saca de una copia de la base de datos del OJS de la revista todo lo que usa la página de lecturas.
Solo lee datos agregados por texto y día (títulos, autores, números y conteos): ningún dato de usuarios.

Uso (con MariaDB o MySQL y una copia de la base):
    EP_BASE=nombre_de_la_base EP_USUARIO=usuario EP_CLAVE=clave python3 extraer.py
Deja crudo.json en esta carpeta. Después: python3 armar_datos.py"""
import subprocess, json, re, collections, statistics, os, sys
def q(sql):
    o = subprocess.run(['mysql', '--default-character-set=utf8mb4', '-u' + os.environ['EP_USUARIO'], '-p' + os.environ['EP_CLAVE'], os.environ['EP_BASE'], '-N', '-B', '-e', sql], capture_output=True, text=True)
    if o.returncode: sys.exit(o.stderr)
    un = lambda s: None if s == 'NULL' else s.replace('\\t', ' ').replace('\\n', ' ').replace('\\\\', '\\')
    return [[un(c) for c in l.split('\t')] for l in o.stdout.split('\n') if l]
limpia = lambda s: re.sub(r'\s+', ' ', (s or '').replace('""', '"')).strip()

# --- números
NUM = {}
for iid, number, year, fpub, tit in q("select i.issue_id, i.number, i.year, left(i.date_published,10), (select setting_value from issue_settings x where x.issue_id=i.issue_id and x.setting_name='title' and x.locale='es' limit 1) from issues i where i.published=1"):
    tit = limpia(tit); number = (number or '').strip()
    of = bool(re.match(r'^online[\s-]*first$', tit, re.I))
    esp = bool(re.match(r'^0\d\d$', number)) and not of
    if of: etiqueta = 'Online First'
    elif esp: etiqueta = 'Especial ' + str(int(number))
    else: etiqueta = 'N° ' + number
    NUM[int(iid)] = {'id': int(iid), 'n': etiqueta, 'a': int(year) if year else None, 'f': fpub, 'of': of, 'esp': esp}

# --- textos
T = {}
for sid, pid, sec, fpub, iid, pre, tit, sub in q("""select s.submission_id, p.publication_id,
  (select setting_value from section_settings ss where ss.section_id=p.section_id and ss.setting_name='title' and ss.locale='es' limit 1),
  p.date_published,
  (select setting_value from publication_settings pi where pi.publication_id=p.publication_id and pi.setting_name='issueId' limit 1),
  (select setting_value from publication_settings ps where ps.publication_id=p.publication_id and ps.setting_name='prefix' and ps.locale='es' limit 1),
  coalesce(nullif((select setting_value from publication_settings ps where ps.publication_id=p.publication_id and ps.setting_name='title' and ps.locale='es' limit 1),''),
           (select setting_value from publication_settings ps where ps.publication_id=p.publication_id and ps.setting_name='title' and ps.locale='en' limit 1)),
  (select setting_value from publication_settings ps where ps.publication_id=p.publication_id and ps.setting_name='subtitle' and ps.locale='es' limit 1)
  from submissions s join publications p on p.publication_id=s.current_publication_id where s.status=3"""):
    titulo = limpia(((pre or '') + ' ' + (tit or '')).strip())
    if limpia(sub): titulo = titulo.rstrip(' :.') + ': ' + limpia(sub)
    num = NUM.get(int(iid)) if iid else None
    anio = (num['a'] if num and not num['of'] else None) or (int(fpub[:4]) if fpub else None)
    T[int(sid)] = {'id': int(sid), 'pid': int(pid), 't': titulo, 's': limpia(sec) or 'Sin sección', 'num': int(iid) if iid and int(iid) in NUM else None, 'a': anio, 'f': fpub, 'au': [], 'k': []}
PID = {t['pid']: t for t in T.values()}

# --- autores (en el orden de la publicación)
for pid, g, f in q("""select a.publication_id,
  coalesce(nullif((select setting_value from author_settings x where x.author_id=a.author_id and x.setting_name='givenName' and x.locale='es' limit 1),''),(select setting_value from author_settings x where x.author_id=a.author_id and x.setting_name='givenName' limit 1)),
  coalesce(nullif((select setting_value from author_settings x where x.author_id=a.author_id and x.setting_name='familyName' and x.locale='es' limit 1),''),(select setting_value from author_settings x where x.author_id=a.author_id and x.setting_name='familyName' limit 1))
  from authors a order by a.publication_id, a.seq, a.author_id"""):
    t = PID.get(int(pid))
    if not t: continue
    f = '' if (f or '').strip() in ('None', 'NULL') else (f or '')
    nombre = limpia((g or '') + ' ' + f)
    if nombre and nombre not in t['au']: t['au'].append(nombre)

# --- palabras clave en español
for pid, kw in q("""select cv.assoc_id, es.setting_value from controlled_vocabs cv join controlled_vocab_entries e on e.controlled_vocab_id=cv.controlled_vocab_id
  join controlled_vocab_entry_settings es on es.controlled_vocab_entry_id=e.controlled_vocab_entry_id and es.locale='es'
  where cv.symbolic='submissionKeyword' order by cv.assoc_id, e.seq"""):
    t = PID.get(int(pid)); kw = limpia(kw).strip(' .;,')
    if t and kw and len(kw) < 60: t['k'].append(kw)
# misma palabra con distinta mayúscula: se queda la forma más usada
formas = collections.defaultdict(collections.Counter)
for t in T.values():
    for k in t['k']: formas[k.lower()][k] += 1
for t in T.values():
    vistos = []
    for k in t['k']:
        f = formas[k.lower()].most_common(1)[0][0]
        if f not in vistos: vistos.append(f)
    t['k'] = vistos

# --- lecturas por texto y día (visitas a la página / descargas de archivos)
V = collections.defaultdict(dict); D = collections.defaultdict(dict)
for fecha, sid, v, d in q("select m.date, m.submission_id, sum(if(assoc_type=1048585,metric,0)), sum(if(assoc_type<>1048585,metric,0)) from metrics_submission m join submissions s using(submission_id) where s.status=3 group by 1,2"):
    sid = int(sid)
    if int(v): V[fecha][sid] = int(v)
    if int(d): D[fecha][sid] = int(d)
dias = sorted(set(V) | set(D))
desde, hasta = dias[0], dias[-1]
meses = []
y, m = int(desde[:4]), int(desde[5:7])
while (y, m) <= (int(hasta[:4]), int(hasta[5:7])):
    meses.append('%04d-%02d' % (y, m)); m += 1
    if m == 13: y, m = y + 1, 1
MI = {k: i for i, k in enumerate(meses)}
nm = len(meses)
for t in T.values(): t['v'] = [0] * nm; t['d'] = [0] * nm; t['xv'] = [0] * nm; t['xd'] = [0] * nm

# Rastreo masivo: un día en que más de UMBRAL textos distintos registran visitas (o descargas).
# Ese día se calcula el "piso": la mediana entre los textos con actividad; es lo que se descuenta a cada uno.
UMBRAL = 1000
rastreo = []
for fecha in dias:
    mi = MI[fecha[:7]]
    for clave, M, raw, desc in (('v', V, 'v', 'xv'), ('d', D, 'd', 'xd')):
        dia = M.get(fecha, {})
        piso = int(statistics.median(dia.values())) if len(dia) >= UMBRAL else 0
        quitado = 0
        for sid, x in dia.items():
            T[sid][raw][mi] += x
            if piso:
                c = min(x, piso); T[sid][desc][mi] += c; quitado += c
        if piso: rastreo.append({'f': fecha, 'm': clave, 'n': len(dia), 'p': piso, 'q': quitado, 'tot': sum(dia.values())})

# --- visitas a índices de números, descargas de números completos y portada del sitio, por mes
for n in NUM.values(): n['toc'] = [0] * nm; n['gal'] = [0] * nm
for iid, ym, toc, gal in q("select issue_id, date_format(date,'%Y-%m'), sum(if(issue_galley_id is null,metric,0)), sum(if(issue_galley_id is not null,metric,0)) from metrics_issue group by 1,2"):
    if int(iid) in NUM and ym in MI: NUM[int(iid)]['toc'][MI[ym]] = int(toc); NUM[int(iid)]['gal'][MI[ym]] = int(gal)
portada = [0] * nm
for ym, x in q("select date_format(date,'%Y-%m'), sum(metric) from metrics_context group by 1"):
    if ym in MI: portada[MI[ym]] = int(x)

json.dump({'desde': desde, 'hasta': hasta, 'meses': meses, 'umbral': UMBRAL, 'T': T, 'NUM': NUM, 'portada': portada, 'rastreo': rastreo}, open('crudo.json', 'w'), ensure_ascii=False)
tot = sum(sum(t['v']) + sum(t['d']) for t in T.values()); x = sum(sum(t['xv']) + sum(t['xd']) for t in T.values())
print('textos', len(T), 'números', len(NUM), 'meses', nm, desde, hasta)
print('lecturas', tot, 'visitas', sum(sum(t['v']) for t in T.values()), 'descargas', sum(sum(t['d']) for t in T.values()))
print('rastreo: días-métrica', len(rastreo), 'descuento', x, round(100 * x / tot, 1), '%')
print('sin autores', sum(1 for t in T.values() if not t['au']), 'sin año', sum(1 for t in T.values() if not t['a']), 'sin número', sum(1 for t in T.values() if t['num'] is None), 'con claves', sum(1 for t in T.values() if t['k']))
print('autores distintos', len({a for t in T.values() for a in t['au']}), 'claves distintas', len({k for t in T.values() for k in t['k']}))
