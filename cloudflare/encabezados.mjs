// Los encabezados de la web en Cloudflare. De acá salen el archivo _headers (páginas fijas, lo escribe armar.mjs) y los de
// las respuestas que arma el servidor (/viaje, /linea y /lineas/), que _headers no alcanza.
// Mientras la web siga también en Vercel, tienen que decir lo mismo que vercel.json (lo controla tests/cloudflare.test.js).

const COMUNES = {
  'TDM-Reservation': '1',
  'TDM-Policy': 'https://www.tearrimo.app/legal/',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  // Vercel lo pone solo
  'Strict-Transport-Security': 'max-age=63072000',
};

// Los dos permisos de más son del contador de visitas de Cloudflare
export const GENERALES = {
  ...COMUNES,
  'Content-Security-Policy': "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://api.github.com https://cloudflareinsights.com; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};

export const DE_ARMAR = {
  ...COMUNES,
  'Content-Security-Policy': "default-src 'self'; script-src 'self' https://unpkg.com https://api.tearrimo.app; worker-src 'self' blob: https://api.tearrimo.app; child-src 'self' blob:; style-src 'self' 'unsafe-inline' https://unpkg.com https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https://api.tearrimo.app https://tiles.openfreemap.org https://direcciones.ide.uy; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self), payment=(), usb=()',
};

// En /armar/ valen las dos reglas: con «!» se saca lo que puso la general. Si no, Cloudflare junta los dos valores.
const PROPIOS = ['Content-Security-Policy', 'Permissions-Policy'];

export function archivoHeaders() {
  const lineas = ['/*', ...Object.entries(GENERALES).map(([k, v]) => `  ${k}: ${v}`), '', '/armar/*'];
  for (const k of PROPIOS) lineas.push(`  ! ${k}`, `  ${k}: ${DE_ARMAR[k]}`);
  return lineas.join('\n') + '\n';
}

export function conEncabezados(cuerpo, { status = 200, headers = {} } = {}) {
  const h = new Headers(headers);
  for (const [k, v] of Object.entries(GENERALES)) h.set(k, v);
  return new Response(cuerpo, { status, headers: h });
}
