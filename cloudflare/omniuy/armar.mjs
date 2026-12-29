// Arma dist/ de www.omniuy.app (proyecto aparte en Cloudflare, con esta carpeta como raíz). Correr con: node armar.mjs
// Lo único fijo: .well-known (Android lo lee para saber que los enlaces son de la app, y no puede redirigir) y lo que usa
// la página de un viaje, que si viniera del otro dominio lo frenaría la seguridad de la propia página (CSP).
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { archivoHeaders } from '../encabezados.mjs';

const FIJOS = [
  '.well-known', 'js/sin-app.js', 'fuentes/PlusJakartaSans.woff2', 'favicon.ico',
  'img/favicon.svg', 'img/icono-180.png', 'img/icono-192.png',
];

const raiz = new URL('../../', import.meta.url);
const dist = new URL('dist/', import.meta.url);
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
for (const f of FIJOS) cpSync(new URL(f, raiz), new URL(f, dist), { recursive: true });
writeFileSync(new URL('_headers', dist), archivoHeaders());
writeFileSync(new URL('_routes.json', dist), JSON.stringify({ version: 1, include: ['/*'], exclude: FIJOS.map((f) => (f === '.well-known' ? '/.well-known/*' : '/' + f)) }));
