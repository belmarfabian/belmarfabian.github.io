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
    numeros.append({'i': n['id'], 'n': n['n'], 'a': n['a'], 'f': n['f'], 'ot': ot, 'toc': toc, 'og': og, 'gal': gal})
textos = []
for t in sorted(T, key=lambda t: -(sum(t['v']) + sum(t['d']))):
    o = 0
    while o < nm and t['v'][o] == 0 and t['d'][o] == 0: o += 1
    x = []
    for mi in range(nm):
        if t['xv'][mi] or t['xd'][mi]: x += [mi, t['xv'][mi], t['xd'][mi]]
    textos.append({'i': t['id'], 't': t['t'], 'u': [AI[a] for a in t['au']], 's': SI[t['s']], 'n': NI[t['num']], 'a': t['a'], 'f': t['f'],
                   'k': [KI[k] for k in t['k']], 'o': o, 'v': t['v'][o:], 'd': t['d'][o:], 'x': x})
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
print('texto 0', {k: (v if k not in ('v', 'd', 'x') else len(v)) for k, v in textos[0].items()})
print('años de publicación', min(t['a'] for t in textos), max(t['a'] for t in textos))
