// www.omniuy.app, la dirección de antes del nombre TeArrimo. Todo va a www.tearrimo.app, menos los viajes compartidos:
// las versiones viejas de la app solo abren los enlaces de acá.
import viaje from '../../../comun/viaje.js';
import { conEncabezados } from '../../encabezados.mjs';

export function onRequest({ request }) {
  const { pathname, search, searchParams } = new URL(request.url);
  if (pathname === '/viaje' || pathname === '/api/viaje') {
    return conEncabezados(viaje.paginaDeViaje(Object.fromEntries(searchParams)), {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': viaje.CACHE_VIAJE },
    });
  }
  return conEncabezados(null, { status: 308, headers: { Location: 'https://www.tearrimo.app' + pathname + search } });
}
