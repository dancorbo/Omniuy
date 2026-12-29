# TeArrimo · Página web

Landing de **TeArrimo** (antes Omniuy), la app Android de ómnibus en vivo para Montevideo.
Sitio estático (HTML, CSS y JS) publicado en Vercel: https://www.tearrimo.app
(`tearrimo.app`, `tearrimo.com` y `www.tearrimo.com` redirigen ahí; `www.omniuy.app` sigue mostrando la misma página
mientras haya versiones viejas de la app que usan sus enlaces).

Cada cambio que llega a `main` se publica solo.

## Cloudflare

La web también está preparada para Cloudflare Pages. Mientras estén los dos, lo que cambie en `vercel.json` hay que
cambiarlo también acá (las pruebas controlan los encabezados):

- `node cloudflare/armar.mjs` arma `dist/`, lo que se publica. Una carpeta nueva hay que sumarla a su lista.
- `cloudflare/encabezados.mjs`: los encabezados de seguridad.
- `functions/`: `/viaje`, `/linea` y `/lineas/…`. La página de un viaje está en `comun/viaje.js`, la misma para los dos.
- `cloudflare/omniuy/`: `www.omniuy.app`, un proyecto aparte.
- Pruebas: `node --test tests/*`

## Qué archivo tocar

| Quiero cambiar…                        | Archivo                                   |
|----------------------------------------|-------------------------------------------|
| Textos, versión, precios, email        | `config.js` y después `node herramientas/armar-html.mjs` |
| Líneas del buscador, horarios de la 100 | `node herramientas/traer-lineas.mjs` y después `armar-html.mjs` |
| Colores de la portada                  | `css/portada.css`                         |
| Logo                                   | `img/logo.svg` y `img/favicon.svg`        |
| Capturas de pantalla                   | `img/app/` (nombres en `config.js`)       |
| Vista previa al compartir en WhatsApp  | `img/og-imagen.png` (1200×630) y las etiquetas `og:` de `index.html` |

Las capturas de la vidriera miden 680×1324. Cuidá que no aparezcan datos personales (tu ubicación, Casa, Trabajo).

## Estructura

```
index.html        Página
config.js         Textos y datos
css/comun.css     Colores Jade, letra, botones, barra de arriba y pie: iguales en toda la web
css/portada.css   Diseño de la portada
css/textos.css    Diseño de las páginas de textos (privacidad, legal, datos)
armar/armar.css   Diseño de «Armá tu viaje» (mismos colores; el mapa sigue con los de la app)
js/portada.js     Lo que se mueve en la portada: los celulares, el buscador de líneas y el precio
js/viaje.js       El viaje del 100 por la ciudad (el dibujo avanza al bajar la página)
js/lineas-datos.js  Las líneas con su color y los horarios de la 100 (lo escribe herramientas/traer-lineas.mjs)
js/plantillas.js  Cómo se escribe cada lista adentro de index.html
fuentes/          La letra (Plus Jakarta Sans)
img/              Logo, favicon, imagen para compartir y capturas (img/app/)
.nojekyll         Solo se usa si algún día se publica en GitHub Pages
```

## Servidor intermedio (tiempo real)

Ya NO está en esta página: el tiempo real lo da el servidor de TeArrimo en un VPS en São Paulo
(`api.tearrimo.app`, y `api.omniuy.app` para las versiones viejas; el código está en el proyecto de la app, `servidor/`), porque la Intendencia bloquea lo que
viene de fuera de Uruguay salvo direcciones que habilita a pedido. La función de Vercel que había antes
(`api/buses.js`) se borró el 2026-11-08 junto con las claves de la Intendencia que tenía en Vercel.
