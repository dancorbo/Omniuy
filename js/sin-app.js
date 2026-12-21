/* La app es solo para Android: en la compu, el iPhone y el iPad la web ofrece «Armá tu viaje» en vez de Google Play
   (la compu, pedido del usuario 2026-12-21). Le pone la clase «sin-app» a <html>; con ella, css/comun.css,
   armar/armar.css y api/viaje.js muestran lo que lleva «solo-web» y esconden lo que lleva «solo-android». Va sincrónico en
   el <head> (sin parpadeo). No guarda ni manda nada.
   Las tablets Android a veces se presentan como una compu con Linux: se las reconoce porque tienen pantalla táctil. */
(function () {
  var n = navigator;
  var android = /Android/.test(n.userAgent) || (/Linux/.test(n.userAgent) && n.maxTouchPoints > 1);
  if (!android) document.documentElement.classList.add('sin-app');
})();
