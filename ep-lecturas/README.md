# Lecturas de la revista Estudios Públicos

Página con las lecturas de los textos de la revista [Estudios Públicos](https://estudiospublicos.cl/) desde junio de 2020: rankings de textos, autores, números, secciones y palabras clave, evolución por mes y cruces entre todas esas dimensiones.

Se ve en: https://belmarfabian.github.io/ep-lecturas/

## Qué hay

| Archivo | Qué es |
|---|---|
| `index.html`, `estilos.css`, `app.js` | La página. Todo se calcula en el navegador. |
| `datos.js` | Los datos: lecturas por texto y mes, con título, autores, número y sección. |
| `fuentes/`, `img/` | Tipografías (PT Serif y Fira Sans) y logos de la revista. |
| `herramientas/` | Los dos programas que arman `datos.js`. |

## De dónde salen los datos

Del registro de estadísticas de uso del sitio de la revista (OJS 3.4, tablas `metrics_submission`, `metrics_issue` y `metrics_context`). Una lectura es una visita a la página de un texto o una descarga de uno de sus archivos.

`datos.js` solo tiene datos agregados por texto y mes. No incluye nada de usuarios.

## Publicación y Online First

Son dos cosas distintas y los datos las guardan por separado:

- **Publicación** es el número en que salió el texto. El año de un texto es siempre el de su número. Un texto que sigue en Online First todavía no tiene número ni año.
- **Online First** es el tiempo en que un texto está en línea antes de salir en un número. Una lectura es "en Online First" si se hizo antes del día en que salió el número del texto.

El día en que salió cada número se toma del sistema, salvo cuando las visitas al índice del número muestran otra fecha (números que se volvieron a publicar). La fecha "en línea desde" de un texto es la del sistema o la de su primera lectura, la que sea anterior, porque en varios números el sistema reemplazó la fecha del texto por la del número.

## Rastreo automático

Hay días en que más de mil textos distintos (de unos 2.260) registran visitas o descargas a la vez. Eso es propio de programas que recorren el sitio completo. La página deja incluir o descontar ese tráfico. El descuento resta a cada texto, en esos días, la mediana del día entre los textos con actividad. Es una estimación prudente: quita solo lo más evidente.

## Cómo actualizar los datos

Con una copia de la base de datos del OJS cargada en MariaDB o MySQL:

```
cd herramientas
EP_BASE=nombre_de_la_base EP_USUARIO=usuario EP_CLAVE=clave python3 extraer.py
python3 armar_datos.py
```

El primero deja `crudo.json` (no se sube al repositorio) y el segundo escribe `../datos.js`. Después hay que cambiar el número de versión de `datos.js` en `index.html` (`?v=...`) para que los navegadores bajen el archivo nuevo.
