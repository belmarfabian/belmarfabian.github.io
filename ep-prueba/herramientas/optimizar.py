#!/usr/bin/env python3
"""Aliviana la copia de prueba de Estudios Públicos. Correr después de espejo.py.

1. Imágenes: baja las de estudiospublicos.cl/public/ que usan las páginas, las
   achica a 900 px de ancho como máximo, las guarda en WebP (ep-prueba/ep-img/)
   y cambia las direcciones en las páginas. Las imágenes fuera de la primera
   pantalla se cargan solo cuando el lector llega a ellas (loading="lazy").
2. Tailwind: deja en tailwind.min.css solo las reglas cuyas clases aparecen en
   las páginas o en los scripts del tema (el original queda como tailwind.full.css).

Uso:  python3 -I optimizar.py
Requiere: Pillow y tinycss2 (pip install pillow tinycss2).
"""
import hashlib, io, os, re, subprocess, sys

from PIL import Image
import tinycss2

AQUI = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(AQUI)                      # .../ep-prueba
PREFIX = '/ep-prueba'
IMG_DIR = os.path.join(OUT, 'ep-img')
ANCHO_MAX = 900
CALIDAD = 80
RE_PUBLIC = re.compile(r'https?://(?:www\.)?estudiospublicos\.cl(/public/[^"\'\s)]+\.(?:jpe?g|png|gif|webp))', re.I)


def paginas():
    for raiz, _, archivos in os.walk(OUT):
        if os.sep + 'ep-img' in raiz:
            continue
        for a in archivos:
            if a == 'index.html':
                yield os.path.join(raiz, a)


def bajar(url):
    r = subprocess.run(['curl', '-sfL', '--max-time', '120', url], capture_output=True)
    return r.stdout if r.returncode == 0 and r.stdout else None


def webp(ruta_publica):
    """Devuelve la ruta local de la versión WebP (la crea si falta)."""
    nombre = re.sub(r'[^A-Za-z0-9._-]', '_', os.path.basename(ruta_publica))
    nombre = os.path.splitext(nombre)[0] + '-' + hashlib.sha1(ruta_publica.encode()).hexdigest()[:6] + '.webp'
    destino = os.path.join(IMG_DIR, nombre)
    if not os.path.exists(destino):
        datos = bajar('https://estudiospublicos.cl' + ruta_publica)
        if datos is None:
            return None
        try:
            im = Image.open(io.BytesIO(datos))
            im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
            if im.width > ANCHO_MAX:
                im = im.resize((ANCHO_MAX, round(im.height * ANCHO_MAX / im.width)), Image.LANCZOS)
            im.save(destino, 'WEBP', quality=CALIDAD, method=6)
        except Exception as e:
            print('  ! no se pudo convertir', ruta_publica, e)
            return None
    return PREFIX + '/ep-img/' + nombre


def lazy(html):
    """loading="lazy" en las imágenes, salvo las de la presentación, el encabezado y la pantalla de carga."""
    def poner(m):
        tag = m.group(0)
        if 'loading=' in tag:
            return tag
        return tag[:-1].rstrip('/') + ' loading="lazy" decoding="async"' + ('/>' if tag.endswith('/>') else '>')
    partes = re.split(r'(<section class="slider-1[\s\S]*?</section>|<header[\s\S]*?</header>|<div class="content-spinner">[\s\S]*?</div>)', html)
    return ''.join(p if i % 2 else re.sub(r'<img\b[^>]*>', poner, p) for i, p in enumerate(partes))


def imagenes():
    os.makedirs(IMG_DIR, exist_ok=True)
    cache, cambiadas = {}, 0
    for f in paginas():
        s = open(f, encoding='utf-8').read()
        def cambiar(m):
            ruta = m.group(1)
            if ruta not in cache:
                cache[ruta] = webp(ruta)
            return cache[ruta] or m.group(0)
        nuevo = lazy(RE_PUBLIC.sub(cambiar, s))
        if nuevo != s:
            open(f, 'w', encoding='utf-8').write(nuevo)
            cambiadas += 1
    ok = sum(1 for v in cache.values() if v)
    print('imágenes en WebP:', ok, 'de', len(cache), '· páginas tocadas:', cambiadas)


def clases_usadas():
    textos = []
    for raiz, _, archivos in os.walk(OUT):
        for a in archivos:
            if a.endswith(('.html', '.js')):
                textos.append(open(os.path.join(raiz, a), encoding='utf-8', errors='ignore').read())
    return set(re.findall(r'[A-Za-z0-9_:/.%\[\]-]+', '\n'.join(textos)))


def selector_usado(sel, usadas):
    clases = re.findall(r'\.((?:\\.|[A-Za-z0-9_-])+)', sel)
    if not clases:
        return True
    return all(c.replace('\\', '') in usadas for c in clases)


def podar(reglas, usadas):
    salida = []
    for r in reglas:
        if r.type == 'qualified-rule':
            sels = [x.strip() for x in tinycss2.serialize(r.prelude).split(',')]
            vivos = [x for x in sels if selector_usado(x, usadas)]
            if vivos:
                salida.append(', '.join(vivos) + '{' + tinycss2.serialize(r.content) + '}')
        elif r.type == 'at-rule' and r.lower_at_keyword in ('media', 'supports') and r.content is not None:
            dentro = podar(tinycss2.parse_rule_list(r.content, skip_whitespace=True, skip_comments=True), usadas)
            if dentro:
                salida.append('@' + r.at_keyword + tinycss2.serialize(r.prelude) + '{' + ''.join(dentro) + '}')
        elif r.type == 'at-rule':
            salida.append(tinycss2.serialize([r]))
    return salida


def tailwind():
    css_dir = os.path.join(OUT, 'plugins', 'themes', 'ceptheme', 'css')
    actual, completo = os.path.join(css_dir, 'tailwind.min.css'), os.path.join(css_dir, 'tailwind.full.css')
    # si espejo.py volvió a bajar el tema, el archivo grande es el nuevo original
    if not os.path.exists(completo) or os.path.getsize(actual) > 1_000_000:
        os.replace(actual, completo)
    reglas = tinycss2.parse_stylesheet(open(completo, encoding='utf-8').read(), skip_whitespace=True, skip_comments=True)
    podado = ''.join(podar(reglas, clases_usadas()))
    open(actual, 'w', encoding='utf-8').write(podado)
    print('tailwind: %.0f KB → %.0f KB' % (os.path.getsize(completo) / 1024, len(podado.encode()) / 1024))


if __name__ == '__main__':
    imagenes()
    tailwind()
