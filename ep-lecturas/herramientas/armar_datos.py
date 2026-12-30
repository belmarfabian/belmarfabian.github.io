"""Convierte crudo.json en datos.js, el archivo compacto que carga la página."""
import json, collections
C = json.load(open('crudo.json'))
T = list(C['T'].values()); NUM = C['NUM']; meses = C['meses']; nm = len(meses)
secs = [s for s, _ in collections.Counter(t['s'] for t in T).most_common()]
# autores y claves: índice por frecuencia (los más frecuentes primero)
aut = [a for a, _ in collections.Counter(a for t in T for a in t['au']).most_common()]
cla = [k for k, _ in collections.Counter(k for t in T for k in t['k']).most_common()]
AI = {a: i for i, a in enumerate(aut)}; KI = {k: i for i, k in enumerate(cla)}; SI = {s: i for i, s in enumerate(secs)}
# números: orden cronológico inverso por año y número
def clave_num(n):
    import re
    if n['of']: return (9999, 9999)   # Online First va primero: son los textos que todavía no tienen número
    m = re.search(r'(\d+)', n['n']); return (n['a'] or 0, int(m.group(1)) if m and n['n'].startswith('N') else 9999)
nums = sorted(NUM.values(), key=clave_num, reverse=True)
NI = {n['id']: i for i, n in enumerate(nums)}
def recorta(a):
    o = 0
    while o < len(a) and a[o] == 0: o += 1
    return o, a[o:]
numeros = []
for n in nums:
    ot, toc = recorta(n['toc']); og, gal = recorta(n['gal'])
    # a: año del número (0 en Online First, que no es un número) · sal: día en que salió ('' si fue antes del primer dato) · of: 1 si es Online First
    numeros.append({'i': n['id'], 'n': n['n'], 'a': 0 if n['of'] else n['a'], 'sal': n['sal'], 'of': 1 if n['of'] else 0, 'ot': ot, 'toc': toc, 'og': og, 'gal': gal})
textos = []
for t in sorted(T, key=lambda t: -(sum(t['v']) + sum(t['d']))):
    o = 0
    while o < nm and t['v'][o] == 0 and t['d'][o] == 0: o += 1
    x = []
    for mi in range(nm):
        if t['xv'][mi] or t['xd'][mi]: x += [mi, t['xv'][mi], t['xd'][mi]]
    # p: lecturas en Online First de un texto que ya salió en un número, por mes: [mes, visitas, descargas, visitas de rastreo, descargas de rastreo]
    # (de un texto que sigue en Online First lo son todas, así que no se repiten aquí)
    p = []
    if t['of'] == 1:
        for mi in range(nm):
            if t['ov'][mi] or t['od'][mi]: p += [mi, t['ov'][mi], t['od'][mi], t['oxv'][mi], t['oxd'][mi]]
    # a: año de publicación = año del número (0 si sigue en Online First) · f: en línea desde · e: 2 sigue en Online First, 1 estuvo antes de su número, 0 nunca
    textos.append({'i': t['id'], 't': t['t'], 'u': [AI[a] for a in t['au']], 's': SI[t['s']], 'n': NI[t['num']], 'a': t['a'], 'f': t['f'], 'e': t['of'],
                   'k': [KI[k] for k in t['k']], 'o': o, 'v': t['v'][o:], 'd': t['d'][o:], 'x': x, 'p': p})
# días de rastreo: fecha, métrica, textos con actividad, piso, lecturas descontadas, lecturas del día en esa métrica
rastreo = [[r['f'], r['m'], r['n'], r['p'], r['q'], r['tot']] for r in C['rastreo']]
D = {'desde': C['desde'], 'hasta': C['hasta'], 'umbral': C['umbral'], 'meses': meses, 'secciones': secs, 'autores': aut, 'claves': cla,
     'numeros': numeros, 'textos': textos, 'portada': C['portada'], 'rastreo': rastreo}
s = json.dumps(D, ensure_ascii=False, separators=(',', ':'))
open('../datos.js', 'w', encoding='utf-8').write('window.EP_DATOS=' + s + ';\n')
import gzip
print('datos.js', len(s.encode()), 'bytes; gzip', len(gzip.compress(s.encode())))
print('secciones', secs); print('números', len(numeros), [n['n'] + ' ' + str(n['a']) for n in numeros[:6]], '...', [n['n'] + ' ' + str(n['a']) for n in numeros[-3:]])
print('especiales/OF', [(n['n'], n['a']) for n in numeros if not n['n'].startswith('N')])
print('texto 0', {k: (v if k not in ('v', 'd', 'x', 'p') else len(v)) for k, v in textos[0].items()})
print('años de publicación', min(t['a'] for t in textos if t['a']), max(t['a'] for t in textos), '· sin año (Online First):', sum(1 for t in textos if not t['a']))
print('etapas', collections.Counter(t['e'] for t in textos), '· textos con lecturas en Online First guardadas:', sum(1 for t in textos if t['p']))
