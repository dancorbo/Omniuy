/**
 * Página de un VIAJE COMPARTIDO desde la app: https://www.omniuy.app/viaje?o=…&on=…&d=…&dn=…[&l=316,494][&h=s|l&f=…]
 * (vercel.json la manda acá; el formato del enlace lo arma la app en Compartir.kt).
 *
 * - Con TeArrimo instalada, Android abre directamente la app (App Links) y esta página ni se ve.
 * - Sin la app (o en una computadora): el resumen del viaje y un botón que abre la app si está o, si no, Google Play.
 * - La arma el servidor (no el navegador) porque WhatsApp lee de acá la tarjeta de la vista previa (título y texto con
 *   los nombres del viaje) y no ejecuta programas de la página.
 *
 * EN_GOOGLE_PLAY = true: la app está publicada. Si se vuelve a pausar, poner false ("Muy pronto en Google Play").
 */

const EN_GOOGLE_PLAY = true;
const PAQUETE = 'app.omniuy';
// Con el origen para Play Console (canales con UTM): las instalaciones que llegan por un viaje compartido se ven aparte
const GOOGLE_PLAY = 'https://play.google.com/store/apps/details?id=' + PAQUETE + '&referrer=' +
  encodeURIComponent('utm_source=tearrimo_web&utm_campaign=viaje_compartido');
const SITIO = 'https://www.tearrimo.app';

// Lo que viene en el enlace se muestra como texto (nunca como HTML) y con un largo máximo
function escapar(texto) {
  return String(texto)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function nombre(valor, siFalta) {
  const t = (typeof valor === 'string' ? valor : '').trim().slice(0, 120);
  return t || siFalta;
}
// Solo en la tarjeta de la página (va suelto, no en medio de una frase): "Cerca de …"
const conMayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const COORDENADAS = /^-?\d{1,3}(\.\d+)?,-?\d{1,3}(\.\d+)?$/;
const LINEAS = /^[A-Za-z0-9]{1,6}(,[A-Za-z0-9]{1,6}){0,5}$/;
const FECHA = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})$/;

// "3/11 a las 8:30"
function textoFecha(f) {
  const m = FECHA.exec(f || '');
  if (!m) return null;
  return Number(m[3]) + '/' + Number(m[2]) + ' a las ' + Number(m[4]) + ':' + m[5];
}

module.exports = function (req, res) {
  const q = req.query || {};
  const valido = COORDENADAS.test(q.o || '') && COORDENADAS.test(q.d || '');
  const desde = nombre(q.on, 'el punto de partida');
  const hasta = nombre(q.dn, 'el destino');
  const lineas = LINEAS.test(q.l || '') ? q.l.split(',') : [];
  const fecha = textoFecha(q.f);
  const cuando = fecha && q.h === 's' ? 'Saliendo el ' + fecha : fecha && q.h === 'l' ? 'Llegando antes del ' + fecha : null;

  // El mismo enlace (para la tarjeta) y el que abre la app desde el navegador de Android: si no está instalada,
  // Chrome sigue a la "dirección de respaldo" (Google Play, o la página principal mientras no esté publicada)
  const consulta = new URLSearchParams(q).toString();
  const enlace = SITIO + '/viaje' + (consulta ? '?' + consulta : '');
  const respaldo = EN_GOOGLE_PLAY ? GOOGLE_PLAY : SITIO + '/';
  // «Armá tu viaje» en la web: el mismo viaje saliendo ahora, sin instalar nada (en la compu, en un iPhone…)
  const enLaWeb = '/armar/?' + new URLSearchParams({ o: q.o || '', on: desde, d: q.d || '', dn: hasta }).toString();
  // A propósito con www.omniuy.app (el dominio viejo): las versiones de la app de antes de TeArrimo solo abren esos
  // enlaces, y las nuevas abren los dos
  const abrirApp = 'intent://www.omniuy.app/viaje' + (consulta ? '?' + consulta : '') +
    '#Intent;scheme=https;package=' + PAQUETE + ';S.browser_fallback_url=' + encodeURIComponent(respaldo) + ';end';

  const titulo = valido ? 'Viaje desde ' + desde + ' hasta ' + hasta : 'Viaje en TeArrimo';
  const descripcion = valido
    ? 'Este es el viaje recomendado. Abrilo en TeArrimo para verlo en detalle.'
    : 'Este enlace de viaje no está completo. Conocé TeArrimo, tu ómnibus en Montevideo en vivo.';

  const html = `<!doctype html>
<html lang="es-UY">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${escapar(titulo)} · TeArrimo</title>
  <meta name="description" content="${escapar(descripcion)}">
  <meta name="robots" content="noindex">
  <meta name="theme-color" content="#DDF4ED" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#031A15" media="(prefers-color-scheme: dark)">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="es_UY">
  <meta property="og:site_name" content="TeArrimo">
  <meta property="og:title" content="${escapar(titulo)}">
  <meta property="og:description" content="${escapar(descripcion)}">
  <meta property="og:url" content="${escapar(enlace)}">
  <meta property="og:image" content="${SITIO}/img/og-imagen.png?v=5">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/favicon.ico?v=5" sizes="32x32">
  <link rel="icon" href="/img/favicon.svg?v=5" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/img/icono-180.png?v=5">
  <style>
    /* Los colores Jade del resto de la web (css/comun.css) */
    @font-face { font-family:Jakarta; src:url(/fuentes/PlusJakartaSans.woff2) format("woff2"); font-weight:200 800; font-display:swap; }
    :root { --fondo:#DDF4ED; --tarjeta:#F4FBF8; --texto:#05261F; --suave:#2C564C; --boton:#05261F; --boton-texto:#DDF4ED;
            --borde:rgba(5,38,31,.12); --fuente:Jakarta,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; color-scheme:light; }
    @media (prefers-color-scheme: dark) {
      :root { --fondo:#031A15; --tarjeta:#05261F; --texto:#DDF4ED; --suave:#A9D3C7; --boton:#8CDCC9; --boton-texto:#05261F;
              --borde:rgba(221,244,237,.12); color-scheme:dark; }
    }
    * { box-sizing:border-box; }
    body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px 16px;
           background:var(--fondo); color:var(--texto); font-family:var(--fuente); }
    main { width:100%; max-width:440px; background:var(--tarjeta); border-radius:28px; padding:28px 24px 24px;
           box-shadow:0 18px 40px -24px rgba(5,38,31,.45); }
    .marca { display:flex; align-items:center; gap:10px; font-weight:800; font-size:21px; letter-spacing:-.03em; margin-bottom:24px; }
    .marca img { width:36px; height:36px; border-radius:10px; }
    h1 { font-size:26px; font-weight:800; letter-spacing:-.03em; line-height:1.1; margin:0 0 20px; }
    .tramo { display:flex; gap:12px; }
    .linea { display:flex; flex-direction:column; align-items:center; width:14px; }
    .punto { width:14px; height:14px; border-radius:50%; border:2px solid #fff; box-shadow:0 0 0 1px var(--borde); flex:none; }
    .verde { background:#24DBAA; } .rojo { background:#C62828; }
    .rayitas { flex:1; width:2px; min-height:26px; margin:4px 0;
               background:repeating-linear-gradient(var(--suave) 0 5px, transparent 5px 9px); opacity:.7; }
    .lugar small { display:block; font-size:12px; color:var(--suave); }
    .lugar span { display:block; font-weight:700; font-size:17px; margin:1px 0 14px; }
    .extra { font-size:14px; color:var(--suave); margin:2px 0 0 26px; }
    .boton { display:block; text-align:center; text-decoration:none; margin-top:24px; padding:17px; border-radius:999px;
             background:var(--boton); color:var(--boton-texto); font-weight:800; font-size:16px; }
    .nota { text-align:center; font-size:13px; color:var(--suave); margin:12px 0 0; }
    .nota a { color:inherit; }
    /* En la compu y en iPhone no hay app (js/sin-app.js): el botón grande va a «Armá tu viaje» */
    html:not(.sin-app) .solo-web, .sin-app .solo-android { display:none !important; }
  </style>
  <script src="/js/sin-app.js"></script>
</head>
<body>
  <main>
    <div class="marca"><img src="/img/icono-192.png?v=5" alt="">TeArrimo</div>
    ${valido ? `
    <h1>Este es el viaje recomendado</h1>
    <div class="tramo">
      <div class="linea"><div class="punto verde"></div><div class="rayitas"></div></div>
      <div class="lugar"><small>Desde</small><span>${escapar(conMayuscula(desde))}</span></div>
    </div>
    <div class="tramo">
      <div class="linea"><div class="punto rojo"></div></div>
      <div class="lugar"><small>Hasta</small><span>${escapar(conMayuscula(hasta))}</span></div>
    </div>
    ${lineas.length ? `<p class="extra">En ómnibus: ${escapar(lineas.join(' y '))}</p>` : ''}
    ${cuando ? `<p class="extra">${escapar(cuando)}</p>` : ''}
    <a class="boton solo-android" href="${escapar(abrirApp)}">Abrir en TeArrimo</a>
    <a class="boton solo-web" href="${escapar(enLaWeb)}">Ver el viaje en la web</a>
    <p class="nota solo-web">Te lo muestra saliendo ahora, sin instalar nada.</p>
    <p class="nota solo-android">${EN_GOOGLE_PLAY
      ? 'Si no tenés TeArrimo, te lleva a Google Play para descargarla gratis.'
      : 'TeArrimo va a estar muy pronto en Google Play. <a href="/">Conocela</a>'}</p>
    <p class="nota solo-android">¿Sin la app? <a href="${escapar(enLaWeb)}">Miralo en la web, saliendo ahora</a></p>
    ` : `
    <h1>Este enlace de viaje no está completo.</h1>
    <a class="boton" href="/">Conocé TeArrimo</a>`}
  </main>
</body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  // Depende solo del enlace: se puede guardar un día en la red de Vercel
  res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=3600');
  res.status(200).send(html);
};
