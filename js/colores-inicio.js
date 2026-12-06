/* Aplica los colores de config.js antes de mostrar la página. Va sincrónico en el <head>, después de config.js. */
    (function () {
      var raiz = document.documentElement;
      raiz.classList.add('js');
      var c = window.OMNIUY && window.OMNIUY.colores;
      if (!c) return;
      if (c.principal) raiz.style.setProperty('--principal', c.principal);
      if (c.acento) raiz.style.setProperty('--acento', c.acento);
      if (c.sobreAcento) raiz.style.setProperty('--sobre-acento', c.sobreAcento);
    })();
