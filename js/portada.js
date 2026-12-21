/* =====================================================================
   TEARRIMO · PORTADA («La vidriera»)
   Los textos ya vienen escritos en index.html (herramientas/armar-html.mjs). Acá está solo lo que se mueve:
   los celulares, el 62 que se arrastra y el precio. Sin JavaScript la página se lee igual.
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
     desde qué botón: «portada» (el de arriba) o «preguntas» (el de «¿Dudas?»). El lugar sale de data-play. */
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

  /* ---------- El 62 que se arrastra ---------- */
  (function () {
    var paradas = window.TEARRIMO_62, seccion = $('#aviso');
    if (!paradas || !paradas.length) return;
    $('[data-62]', seccion).hidden = false;
    var via = $('.via', seccion), control = $('input', via), bus = $('.via__bus', via);
    var resto = $('.via__resto', via), hecho = $('.via__hecho', via);
    var titulo = $('.cartel strong', seccion), esquina = $('.cartel div span', seccion);
    var ultima = paradas.length - 1, largo = 1, a = 0, meta = 0, cuadro = 0;
    control.max = ultima;

    function pintar() {
      var p = hecho.getPointAtLength(largo * a);
      bus.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px)';
      hecho.style.strokeDashoffset = largo * (1 - a);
    }
    // El ómnibus llega con suavidad; si el destino cambia en el camino, sigue desde donde está
    function paso() {
      var falta = meta - a;
      a = quieto || Math.abs(falta) < .0004 ? meta : a + falta * .2;
      pintar();
      cuadro = a === meta ? 0 : requestAnimationFrame(paso);
    }
    function trazar() {
      var w = via.clientWidth;
      var d = 'M0 70H' + w * .22 + 'Q' + w * .26 + ' 70 ' + w * .29 + ' 48T' + w * .36 + ' 26H' + w * .62 +
        'Q' + w * .66 + ' 26 ' + w * .69 + ' 48T' + w * .76 + ' 70H' + w;
      resto.setAttribute('d', d); hecho.setAttribute('d', d);
      largo = hecho.getTotalLength();
      hecho.style.strokeDasharray = largo + ' ' + largo;
      pintar();
    }
    function mover() {
      var i = Number(control.value), faltan = ultima - i;
      titulo.textContent = faltan > 1 ? 'Faltan ' + faltan + ' paradas' : faltan ? '¡Bajate en la próxima!' : 'Llegaste';
      esquina.textContent = paradas[i];
      control.setAttribute('aria-valuetext', titulo.textContent + ', ' + paradas[i]);
      seccion.classList.toggle('ya', faltan === 1);
      meta = i / ultima;
      if (!cuadro) paso();
    }
    a = Number(control.value) / ultima;
    trazar();
    mover();
    control.addEventListener('input', mover);
    if ('ResizeObserver' in window) new ResizeObserver(trazar).observe(via);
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

  $$('[data-anio]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
