// La ventanita que ofrece la app cada vez que se carga la página (pedido del usuario 2026-12-21; antes era un cartel fijo
// en el panel que en el celular tapaba la lista). Se cierra con la X, tocando afuera, con Esc o con «atrás».
const anuncio = document.getElementById('anuncio');
document.getElementById('cerrarAnuncio').onclick = () => anuncio.close();
// Un toque en el fondo oscuro le llega al <dialog> mismo, pero fuera de su recuadro
anuncio.onclick = (e) => {
  const r = anuncio.getBoundingClientRect();
  if (e.target === anuncio && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) anuncio.close();
};
// En la compu y en iPhone no hay app para bajar
if (!document.documentElement.classList.contains('sin-app')) {
  anuncio.showModal();
  // Si algo lo esconde (por ejemplo, un bloqueador de publicidad), se cierra: abierto sin verse, traba el mapa y los botones
  new ResizeObserver(() => { if (anuncio.open && !anuncio.offsetHeight) anuncio.close(); }).observe(anuncio);
}
