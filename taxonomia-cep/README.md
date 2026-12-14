# Temas y tags de cepchile.cl

Página: https://belmarfabian.github.io/taxonomia-cep/

Analiza la frecuencia y la jerarquía de los temas y tags del sitio del Centro de Estudios Públicos, a partir de su buscador (datos al 14 de diciembre de 2026).

## Cómo editarla

La página (`index.html`) lee los archivos de `datos/` cada vez que se abre, así que basta con editar un CSV (desde GitHub, con el lápiz, o en Excel) para que cambien los gráficos y las tablas.

| Archivo | Qué contiene |
|---|---|
| `datos/temas.csv` | Los temas, con publicaciones, primer y último año, tipo principal y posibles solapes |
| `datos/tags.csv` | Los tags, con publicaciones, el tema con que más coinciden y años de uso |
| `datos/arbol.csv` | La jerarquía: cada tema con su tema madre (columna `padre`) y cada tag con su tema |
| `datos/tipos.csv` | Publicaciones por tipo, con cuántas tienen tema o tag |
| `datos/anual.csv` | Publicaciones por año, con tema, con tag y temas nuevos |

Para proponer otra jerarquía, cambia la columna `padre` de `datos/arbol.csv` (formato `tema:Nombre del tema`; vacío si es un tema madre).

## Cómo se infirió la jerarquía

El sitio no declara jerarquía. Un tema cuelga de otro más grande cuando al menos la mitad de sus publicaciones también lleva ese otro tema; cada tag cuelga del tema con que más coincide.
