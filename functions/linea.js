// /linea?l=100: con la app instalada, Android la abre directo. Sin la app, va a esa línea en «Armá tu viaje».
import { conEncabezados } from '../cloudflare/encabezados.mjs';

export function onRequest({ request }) {
  const { searchParams, search } = new URL(request.url);
  const linea = searchParams.get('l');
  // Los espacios van como «+»: así los lee armar/lineas.js
  const destino = linea
    ? '/armar/' + search + '#linea=' + encodeURIComponent(linea).replace(/%20/g, '+')
    : '/lineas/';
  return conEncabezados(null, { status: 307, headers: { Location: destino } });
}
