"""Saca de una copia de la base de datos del OJS de la revista todo lo que usa la página de lecturas.
Solo lee datos agregados por texto y día (títulos, autores, números y conteos): ningún dato de usuarios.

Uso (con MariaDB o MySQL y una copia de la base):
    EP_BASE=nombre_de_la_base EP_USUARIO=usuario EP_CLAVE=clave python3 extraer.py
Deja crudo.json en esta carpeta. Después: python3 armar_datos.py

Publicación y Online First se guardan por separado:
  · el año de un texto es el del número en que salió; mientras sigue en Online First no tiene año;
  · una lectura es "en Online First" si ocurrió antes del día en que salió el número del texto."""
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
    # Publicación y Online First van separados: el año de un texto es el del número en que salió.
    # Un texto que sigue en Online First todavía no tiene número, así que no tiene año (0).
    anio = (num['a'] or (int(fpub[:4]) if fpub else 0)) if num and not num['of'] else 0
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
for t in T.values(): t['v'] = [0] * nm; t['d'] = [0] * nm; t['xv'] = [0] * nm; t['xd'] = [0] * nm; t['ov'] = [0] * nm; t['od'] = [0] * nm; t['oxv'] = [0] * nm; t['oxd'] = [0] * nm

# --- en línea desde: la fecha que guarda el sistema o la primera lectura, lo que haya pasado antes
# (en varios números la fecha del texto se reemplazó por la del número, pero las lecturas muestran que ya estaba en línea)
primera = {}
for fecha in dias:
    for M in (V, D):
        for sid in M.get(fecha, {}):
            if sid not in primera: primera[sid] = fecha
for sid, t in T.items():
    t['f0'] = t['f']
    if sid in primera and (not t['f'] or primera[sid] < t['f']): t['f'] = primera[sid]

# --- día en que salió cada número. Es la fecha que guarda el sistema, salvo cuando las visitas al índice la contradicen:
#   · número anterior a los datos con una fecha reciente (se volvió a publicar): se toma como publicado desde siempre;
#   · el índice ya tenía visitas bastante antes de esa fecha (se volvió a publicar): vale el primer día con visitas;
#   · la fecha es muy anterior a sus textos y a las visitas al índice: vale el primer día con visitas.
import datetime
def mas(f, n): return (datetime.date.fromisoformat(f) + datetime.timedelta(days=n)).isoformat()
IND = collections.defaultdict(dict)
for iid, fecha, x in q("select issue_id, date, sum(metric) from metrics_issue where issue_galley_id is null group by 1,2"):
    IND[int(iid)][fecha] = int(x)
por_num = collections.defaultdict(list)
for t in T.values():
    if t['num'] is not None and t['f0']: por_num[t['num']].append(t['f0'])
for iid, n in NUM.items():
    n['sal'] = ''
    if n['of'] or not n['f']: continue
    reg, ind, textos = n['f'], sorted(IND.get(iid, {}).items()), por_num.get(iid, [])
    antes = sum(x for f, x in ind if f < mas(reg, -7))
    if n['a'] and n['a'] < int(desde[:4]) and reg > desde: sal = ''
    elif antes >= 50: sal = next((f for f, x in ind if x >= 5), ind[0][0])
    elif textos and reg < mas(min(textos), -30): sal = ind[0][0] if ind else min(textos)
    else: sal = reg
    n['sal'] = sal if sal > desde else ''   # si salió antes del primer dato, todas sus lecturas son de publicado
    if sal != reg: print('  número', n['n'], n['a'], '· fecha del sistema', reg, '· salió', sal or '(antes de los datos)', '· visitas al índice antes:', antes)
# Un texto tuvo etapa de Online First si estuvo en línea al menos MIN_ADELANTO días antes de que saliera su número
# (con menos días son las pruebas de la víspera, no una publicación anticipada).
MIN_ADELANTO = 7
SAL = {}
for sid, t in T.items():
    n = NUM[t['num']] if t['num'] is not None else None
    if n is None: SAL[sid] = ''
    elif n['of']: SAL[sid] = 'of'
    else:
        adelanto = (datetime.date.fromisoformat(n['sal']) - datetime.date.fromisoformat(t['f'])).days if n['sal'] and t['f'] else 0
        SAL[sid] = n['sal'] if adelanto >= MIN_ADELANTO else ''
    t['of'] = 2 if SAL[sid] == 'of' else 1 if SAL[sid] else 0   # 2: sigue en Online First · 1: estuvo antes de salir en su número · 0: nunca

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
            sal = SAL[sid]; en_of = sal == 'of' or bool(sal and fecha < sal)
            if en_of: T[sid]['o' + raw][mi] += x
            if piso:
                c = min(x, piso); T[sid][desc][mi] += c; quitado += c
                if en_of: T[sid]['o' + desc][mi] += c
        if piso: rastreo.append({'f': fecha, 'm': clave, 'n': len(dia), 'p': piso, 'q': quitado, 'tot': sum(dia.values())})

# si la fecha dice que estuvo antes en línea pero no hubo ninguna lectura antes de que saliera el número, no cuenta como Online First
for t in T.values():
    if t['of'] == 1 and not (sum(t['ov']) + sum(t['od'])): t['of'] = 0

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
of = sum(sum(t['ov']) + sum(t['od']) for t in T.values())
print('en Online First:', of, 'lecturas', round(100 * of / tot, 1), '% · textos que pasaron por Online First antes de su número:', sum(1 for t in T.values() if t['of'] == 1), '· textos que siguen en Online First:', sum(1 for t in T.values() if t['of'] == 2))
print('fecha en línea corregida con la primera lectura:', sum(1 for t in T.values() if t['f'] != t['f0']), 'textos')
print('sin autores', sum(1 for t in T.values() if not t['au']), 'sin año', sum(1 for t in T.values() if not t['a']), 'sin número', sum(1 for t in T.values() if t['num'] is None), 'con claves', sum(1 for t in T.values() if t['k']))
print('autores distintos', len({a for t in T.values() for a in t['au']}), 'claves distintas', len({k for t in T.values() for k in t['k']}))
