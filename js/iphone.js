/* ¿iPhone o iPad? La app es solo para Android: ahí la web ofrece «Armá tu viaje» en vez de Google Play. Le pone la clase
   «es-iphone» a <html>; con ella, css/comun.css y armar/armar.css muestran lo que lleva «solo-iphone» y esconden lo que
   lleva «no-iphone». Va sincrónico en el <head> (sin parpadeo). No guarda ni manda nada.
   El iPad se presenta como una Mac: se lo reconoce porque tiene pantalla táctil. */
(function () {
  var n = navigator;
  if (/iPhone|iPad|iPod/.test(n.userAgent) || (/Macintosh/.test(n.userAgent) && n.maxTouchPoints > 1)) {
    document.documentElement.classList.add('es-iphone');
  }
})();
