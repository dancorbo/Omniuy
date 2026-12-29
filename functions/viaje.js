// /viaje en Cloudflare: la página de un viaje compartido (se arma en comun/viaje.js, la misma que en Vercel)
import viaje from '../comun/viaje.js';
import { conEncabezados } from '../cloudflare/encabezados.mjs';

export function onRequest({ request }) {
  const consulta = Object.fromEntries(new URL(request.url).searchParams);
  return conEncabezados(viaje.paginaDeViaje(consulta), {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': viaje.CACHE_VIAJE },
  });
}
