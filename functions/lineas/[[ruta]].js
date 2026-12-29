// /lineas/…: las páginas de líneas están en el servidor de TeArrimo y se muestran desde acá.
// Se guarda una copia: la primera hora se usa esa, y hasta un día más mientras se busca la nueva. Así las que ya se
// visitaron siguen andando si el servidor no contesta.
import { conEncabezados } from '../../cloudflare/encabezados.mjs';

const ORIGEN = 'https://api.tearrimo.app/web/lineas/';
const UNA_HORA = 3600;
const UN_DIA = 86400;
const ESPERA_MS = 8000;
const PASAN = ['Content-Type', 'Last-Modified'];

async function traerYGuardar(clave, cache) {
  const r = await fetch(clave, { redirect: 'manual', signal: AbortSignal.timeout(ESPERA_MS) });
  // Se copia solo lo necesario. A propósito queda afuera X-Robots-Tag: el servidor pide que los buscadores no guarden
  // SU copia, y si pasara a esta, sacarían de los resultados la de www.tearrimo.app
  const headers = {};
  for (const k of PASAN) if (r.headers.has(k)) headers[k] = r.headers.get(k);
  const cuerpo = await r.arrayBuffer();
  if (r.status === 200) {
    // Si no se puede guardar, la página se muestra igual
    await cache.put(clave, new Response(cuerpo, {
      headers: { ...headers, 'Cache-Control': `public, max-age=${UNA_HORA + UN_DIA}`, 'X-Guardada': String(Date.now()) },
    })).catch(() => {});
  }
  return { status: r.status, headers, cuerpo };
}

function responder({ status, headers, cuerpo }) {
  if (status !== 200 && status !== 404) return sinRespuesta();
  const segundos = status === 200 ? 300 : 60;
  return conEncabezados(cuerpo, { status, headers: { ...headers, 'Cache-Control': `public, max-age=${segundos}` } });
}

function sinRespuesta() {
  return conEncabezados('Esta página no está disponible en este momento. Probá de nuevo en unos minutos.', {
    status: 502,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export async function onRequest({ request, waitUntil }) {
  const { pathname } = new URL(request.url);
  if (pathname === '/lineas') return conEncabezados(null, { status: 308, headers: { Location: '/lineas/' } });
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return conEncabezados(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }

  const clave = ORIGEN + pathname.slice('/lineas/'.length);
  const cache = caches.default;
  const copia = await cache.match(clave);
  if (copia) {
    const segundos = (Date.now() - Number(copia.headers.get('X-Guardada'))) / 1000;
    if (segundos > UNA_HORA) waitUntil(traerYGuardar(clave, cache).catch(() => {}));
    const headers = {};
    for (const k of PASAN) if (copia.headers.has(k)) headers[k] = copia.headers.get(k);
    return responder({ status: 200, headers, cuerpo: copia.body });
  }
  try {
    return responder(await traerYGuardar(clave, cache));
  } catch {
    return sinRespuesta();
  }
}
