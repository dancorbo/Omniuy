// Arma dist/, lo que se publica en Cloudflare: solo lo de esta lista. Correr con: node cloudflare/armar.mjs
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { archivoHeaders } from './encabezados.mjs';

const PUBLICO = [
  '.well-known', 'armar', 'css', 'datos', 'fuentes', 'img', 'js', 'legal', 'privacidad', 'redes',
  'config.js', 'favicon.ico', 'index.html', 'robots.txt', 'sitemap.xml',
];
const CON_CONTADOR = ['index.html', 'datos/index.html', 'legal/index.html', 'privacidad/index.html'];
const CONTADOR_VERCEL = '<script defer src="/_vercel/insights/script.js"></script>';
// El identificador del contador de visitas de Cloudflare (es público: va escrito en la página).
const CONTADOR = '0d3c7ea2a39046dd9b07df7e50dd63c7';

const raiz = new URL('../', import.meta.url);
const dist = new URL('dist/', raiz);
const motorDePrueba = new URL('armar/motor', raiz).pathname; // solo está en la compu (.gitignore)

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
for (const f of PUBLICO) {
  cpSync(new URL(f, raiz), new URL(f, dist), { recursive: true, filter: (de) => !de.startsWith(motorDePrueba) });
}

const contador = CONTADOR
  ? `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${CONTADOR}"}'></script>`
  : '';
for (const f of CON_CONTADOR) {
  const html = readFileSync(new URL(f, dist), 'utf8');
  if (!html.includes(CONTADOR_VERCEL)) throw new Error(`${f}: no está la línea del contador de visitas`);
  writeFileSync(new URL(f, dist), html.replace(CONTADOR_VERCEL, contador));
}

cpSync(new URL('cloudflare/404.html', raiz), new URL('404.html', dist));
writeFileSync(new URL('_headers', dist), archivoHeaders());
