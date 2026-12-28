// Al mover el mapa, los pedazos nuevos tardaban y se veían negros hasta llegar. Con el mapa quieto se bajan los de
// alrededor de lo que se ve: quedan guardados en el navegador y al moverse aparecen enseguida (2026-12-28).

/**
 * Los pedazos [z, x, y] que hacen falta para ver la caja {oeste, sur, este, norte} agrandada en [margenX] y [margenY]
 * (0.6 = 60 % para cada lado) a ese zoom, sin los que ya se ven. [zoomMaximo] es el de los datos: más cerca se usan esos mismos, agrandados.
 */
export function pedazosVecinos({ oeste, sur, este, norte }, zoom, margenX = 0.6, margenY = margenX, zoomMaximo = 14) {
  const z = Math.max(0, Math.min(zoomMaximo, Math.floor(zoom)));
  const n = 2 ** z;
  const enX = (lon) => ((lon + 180) / 360) * n;
  const enY = (lat) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
  const x1 = enX(oeste), x2 = enX(este), y1 = enY(norte), y2 = enY(sur);
  const dx = (x2 - x1) * margenX, dy = (y2 - y1) * margenY;
  const seVe = (x, y) => x >= Math.floor(x1) && x <= Math.floor(x2) && y >= Math.floor(y1) && y <= Math.floor(y2);
  const salida = [];
  for (let x = Math.floor(x1 - dx); x <= Math.floor(x2 + dx); x++) {
    for (let y = Math.floor(y1 - dy); y <= Math.floor(y2 + dy); y++) {
      if (x >= 0 && y >= 0 && x < n && y < n && !seVe(x, y)) salida.push([z, x, y]);
    }
  }
  return salida;
}

// Cuánto alrededor: 60 % de la pantalla, y nunca menos que esto (en el celular, una deslizada pasa el ancho entero)
const MARGEN_MINIMO_PX = 500;

/** Los baja cada vez que el mapa queda quieto y con todo lo suyo ya cargado. No, si la persona pidió ahorrar datos. */
export function bajarVecinos(mapa, fuente) {
  const red = navigator.connection;
  const pedidos = new Set();
  const bajar = () => {
    if (red?.saveData || /2g/.test(red?.effectiveType || '')) return;
    const molde = mapa.getSource(fuente)?.tiles?.[0];
    if (!molde) return;
    const b = mapa.getBounds();
    const caja = { oeste: b.getWest(), sur: b.getSouth(), este: b.getEast(), norte: b.getNorth() };
    const { clientWidth, clientHeight } = mapa.getContainer();
    const margen = (lado) => Math.max(0.6, MARGEN_MINIMO_PX / (lado || 1));
    for (const [z, x, y] of pedazosVecinos(caja, mapa.getZoom(), margen(clientWidth), margen(clientHeight))) {
      const url = molde.replace('{z}', z).replace('{x}', x).replace('{y}', y);
      if (pedidos.has(url)) continue;
      pedidos.add(url);
      // Hay que leerlo entero para que quede guardado. Si falla, se intenta otra vez cuando haga falta
      fetch(url, { priority: 'low' }).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).catch(() => pedidos.delete(url));
    }
  };
  mapa.on('idle', bajar);
  // Si ya estaba quieto, no va a avisar de nuevo hasta que se mueva
  if (mapa.loaded() && !mapa.isMoving()) bajar();
}
