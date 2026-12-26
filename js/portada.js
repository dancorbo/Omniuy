/* =====================================================================
   TEARRIMO · PORTADA («La vidriera»)
   Los textos ya vienen escritos en index.html (herramientas/armar-html.mjs). Acá está solo lo que se mueve:
   los celulares, el buscador de líneas y el precio (el viaje del 100 está en js/viaje.js). Sin JavaScript la página se lee igual.
   ===================================================================== */
(function () {
  'use strict';

  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function $$(sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); }
  var quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Botones de Google Play ----------
     La mayoría llega desde Instagram y abre la web adentro de Instagram o Facebook: ahí la dirección web de Play abre
     la ficha adentro del mismo Instagram (a veces pidiendo iniciar sesión) y casi nadie seguía. En Android, el botón
     abre directo la app Play Store; si Android no puede, sigue a la dirección web de siempre. */
  /* Origen para Play Console: el enlace lleva «referrer=utm_source=tearrimo_web&utm_campaign=<lugar>», así en Play
     Console (Adquisiciones de la ficha, canales con UTM) las instalaciones que vienen de la web se ven aparte, y se sabe
     desde qué botón: «portada» (el de arriba) o «cierre» (el de «¿Te arrimo?»; hasta 2026-12 era «preguntas»). El lugar sale de data-play. */
  function conOrigen(web, lugar) {
    if (!lugar || /[?&]referrer=/.test(web)) return web;
    return web + (web.indexOf('?') < 0 ? '?' : '&') + 'referrer=' +
      encodeURIComponent('utm_source=tearrimo_web&utm_campaign=' + lugar);
  }
  function enlaceTienda(web) {
    var id = /[?&]id=([\w.]+)/.exec(web);
    if (!id || !/Android/i.test(navigator.userAgent)) return web;
    var referrer = /[?&]referrer=([^&#]+)/.exec(web);
    return 'intent://details?id=' + id[1] + (referrer ? '&referrer=' + referrer[1] : '') +
      '#Intent;scheme=market;package=com.android.vending;' +
      'S.browser_fallback_url=' + encodeURIComponent(web) + ';end';
  }
  // Cada toque se cuenta en el contador de la web (Vercel) como una visita a «/play». Si el contador todavía no
  // cargó, queda en su fila y lo manda al cargar
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  $$('[data-play]').forEach(function (a) {
    var web = conOrigen(a.href, a.getAttribute('data-play'));
    a.href = web;
    var enlace = enlaceTienda(web);
    // El enlace de Android abre la app Play Store: sin pestaña nueva (en algunos navegadores la deja en blanco)
    if (enlace !== web) { a.href = enlace; a.removeAttribute('target'); }
    a.addEventListener('click', function () {
      try { window.va('pageview', { route: '/play', path: '/play' }); } catch (e) { /* el contador es opcional */ }
    });
  });

  // Donde no hay app, el botón lleva a «Armá tu viaje» (js/sin-app.js): se cuenta aparte, «/armar-iphone» o «/armar-compu»
  // (el iPad se presenta como una Mac, pero con pantalla táctil)
  var esIphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  var rutaArmar = esIphone ? '/armar-iphone' : '/armar-compu';
  $$('[data-armar-web]').forEach(function (a) {
    a.addEventListener('click', function () {
      try { window.va('pageview', { route: rutaArmar, path: rutaArmar }); } catch (e) { /* el contador es opcional */ }
    });
  });

  /* ---------- La vidriera ---------- */
  (function () {
    var v = $('.vidriera');
    var celulares = $$('.muestra', v), fondos = $$('.fondo', v), leyendas = $$('.leyenda', v), palabras = $$('.palabra', v);
    var n = celulares.length;
    if (n < 2) return;
    var pausa = $('[data-pausa]', v), cuenta = $('[data-cuenta]', v);
    var OSCURA = { menta: 1, agua: 1 };   // Fondos claros: llevan las letras oscuras
    var actual = 0, reloj, andando = !quieto, aLaVista = true;
    $('.mandos', v).hidden = false;

    function programar() {
      clearTimeout(reloj);
      if (andando && aLaVista && !document.hidden) reloj = setTimeout(function () { ir(actual + 1); }, 4200);
    }
    function ir(i) {
      actual = (i + n) % n;
      celulares.forEach(function (c, j) {
        var d = (j - actual + n) % n;
        c.className = 'muestra ' + (d === 0 ? 'es-actual' : d === 1 ? 'es-proxima' : d === n - 1 ? 'es-pasada' : 'es-lejana');
      });
      fondos.forEach(function (f, j) { f.classList.toggle('es-actual', j === actual); });
      leyendas.forEach(function (l, j) { l.classList.toggle('es-actual', j === actual); });
      palabras.forEach(function (p, j) { p.classList.toggle('es-actual', j === actual); });
      v.setAttribute('data-tinta', OSCURA[leyendas[actual].getAttribute('data-fondo')] ? 'oscura' : 'clara');
      cuenta.textContent = (actual + 1) + ' de ' + n;
      programar();
    }
    function andar(si) {
      andando = si;
      $('path', pausa).setAttribute('d', si ? 'M9 5v14M15 5v14' : 'M8 5l11 7-11 7z');
      pausa.setAttribute('aria-label', si ? 'Pausar' : 'Reanudar');
      programar();
    }
    function aMano(paso) { andar(false); ir(actual + paso); }

    $$('[data-paso]', v).forEach(function (b) {
      b.addEventListener('click', function () { aMano(Number(b.getAttribute('data-paso'))); });
    });
    pausa.addEventListener('click', function () { andar(!andando); });

    // Deslizar con el dedo (solo si el gesto es más horizontal que vertical: si no, está bajando la página)
    var x0 = 0, y0 = 0;
    v.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    v.addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) aMano(dx < 0 ? 1 : -1);
    });
    document.addEventListener('visibilitychange', programar);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { aLaVista = e[0].isIntersecting; programar(); }).observe(v);
    }
    andar(andando);
    ir(0);
  })();

  /* ---------- El buscador de líneas ---------- */
  (function () {
    var D = window.TEARRIMO_LINEAS, form = $('[data-buscador]'), lista = $('#lista-populares');
    if (!D || !form) return;
    var campo = $('input', form), populares = lista.innerHTML, avisoVacio = form.getAttribute('data-vacio');
    form.hidden = false;
    function limpio(t) { return t.toUpperCase().replace(/[\s-]+/g, ''); }
    // Primero la que es igual, después las más cortas: con «10» salen 100, 102… y no 1M10
    function buscar(q) {
      return D.lineas.filter(function (l) { return limpio(l[0]).indexOf(q) === 0; })
        .sort(function (a, b) { return a[0].length - b[0].length || (a[0] < b[0] ? -1 : 1); }).slice(0, 12);
    }
    function mostrar() {
      var q = limpio(campo.value);
      if (!q) { lista.innerHTML = populares; return; }
      var halladas = buscar(q);
      lista.textContent = halladas.length ? '' : avisoVacio;
      halladas.forEach(function (l) {
        var a = document.createElement('a'), color = D.colores[l[2]];
        a.className = 'chapa-linea'; a.href = '/lineas/' + l[1] + '/'; a.textContent = l[0];
        a.style.background = color[0]; a.style.color = color[1];
        lista.appendChild(a);
      });
    }
    campo.addEventListener('input', mostrar);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = limpio(campo.value), halladas = q ? buscar(q) : [];
      if (halladas.length === 1 || (halladas[0] && limpio(halladas[0][0]) === q)) location.href = '/lineas/' + halladas[0][1] + '/';
    });
    if (campo.value) mostrar();   // Al volver con «atrás» el navegador deja lo escrito
  })();

  /* ---------- Precio: por mes o por año ---------- */
  (function () {
    var precios = $$('#lista-precios .precio'), selector = $('.selector');
    if (precios.length < 2) return;
    function elegir(i) {
      precios.forEach(function (p, j) { p.hidden = j !== i; });
      $$('button', selector).forEach(function (b, j) { b.setAttribute('aria-pressed', j === i); });
    }
    precios.forEach(function (p, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = p.getAttribute('data-nombre');
      b.addEventListener('click', function () { elegir(i); });
      selector.appendChild(b);
    });
    selector.hidden = false;
    elegir(precios.length - 1);
  })();

  /* ---------- Las capturas de más abajo ----------
     Con loading="lazy" recién se piden al acercarse, y bajando rápido se veía el celular vacío. Se piden apenas termina
     de cargar la página: no demoran el comienzo y ya están cuando se llega. */
  function pedirCapturas() { $$('.celular img[loading="lazy"]').forEach(function (img) { img.loading = 'eager'; }); }
  if (document.readyState === 'complete') pedirCapturas(); else window.addEventListener('load', pedirCapturas);

  $$('[data-anio]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
