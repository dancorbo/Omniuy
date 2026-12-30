// Pruebas de lo que corre en Cloudflare (functions/ y cloudflare/). Correr con: node --test tests/*
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { DE_ARMAR, GENERALES, archivoHeaders } from '../cloudflare/encabezados.mjs';
import { onRequest as viaje } from '../functions/viaje.js';
import { onRequest as linea } from '../functions/linea.js';
import { onRequest as lineas } from '../functions/lineas/[[ruta]].js';
import { onRequest as omniuy } from '../cloudflare/omniuy/functions/[[ruta]].js';

const T = 'https://www.tearrimo.app';
const O = 'https://www.omniuy.app';
const pedir = (f, url, opciones) => f({ request: new Request(url, opciones), waitUntil: () => {} });
const VIAJE = '/viaje?o=-34.9011,-56.1645&d=-34.85,-56.2&on=Plaza+Independencia&dn=Tres%20Cruces&l=62,494';

function llevaEncabezados(r) {
  for (const [k, v] of Object.entries(GENERALES)) assert.equal(r.headers.get(k), v, k);
}

// ---- /viaje y www.omniuy.app

test('/viaje muestra el viaje y lleva los encabezados', async () => {
  const r = await pedir(viaje, T + VIAJE);
  const html = await r.text();
  assert.equal(r.status, 200);
  assert.match(html, /og:title" content="Viaje desde Plaza Independencia hasta Tres Cruces"/);
  assert.match(html, /intent:\/\/www\.omniuy\.app\/viaje\?/);
  llevaEncabezados(r);
});

test('omniuy: /viaje se muestra ahí mismo, sin redirigir, igual que en tearrimo', async () => {
  const viejo = await pedir(omniuy, O + VIAJE);
  assert.equal(viejo.status, 200);
  assert.equal(await viejo.text(), await (await pedir(viaje, T + VIAJE)).text());
  assert.equal((await pedir(omniuy, O + '/api/viaje')).status, 200);
});

test('omniuy: lo demás va a tearrimo con la misma ruta y los mismos datos', async () => {
  for (const ruta of ['/', '/legal/?a=1', '/linea?l=124%20SD', '/lineas/100/', '/viajes', '//otro.sitio/x']) {
    const r = await pedir(omniuy, O + ruta);
    assert.equal(r.status, 308, ruta);
    assert.equal(r.headers.get('location'), T + ruta);
  }
});

test('omniuy: todo lo que carga la página de un viaje está en su propia dirección', async () => {
  const carpeta = new URL('../cloudflare/omniuy/', import.meta.url);
  execFileSync(process.execPath, ['armar.mjs'], { cwd: carpeta });
  const { exclude } = JSON.parse(readFileSync(new URL('dist/_routes.json', carpeta), 'utf8'));
  const html = await (await pedir(omniuy, O + VIAJE)).text();
  const usa = [...html.matchAll(/(?:src="|url\(|<link[^>]+href=")(\/[^"?)]+)/g)].map((m) => m[1]);
  assert.ok(usa.length >= 6);
  for (const f of usa) {
    assert.ok(existsSync(new URL('dist' + f, carpeta)), f);
    assert.ok(exclude.includes(f), f);
  }
  assert.ok(existsSync(new URL('dist/.well-known/assetlinks.json', carpeta)));
});

test('en Cloudflare, las páginas llevan su contador y no el de Vercel', () => {
  execFileSync(process.execPath, ['cloudflare/armar.mjs'], { cwd: new URL('..', import.meta.url) });
  for (const f of ['index.html', 'datos/index.html', 'legal/index.html', 'privacidad/index.html']) {
    const html = readFileSync(new URL('../dist/' + f, import.meta.url), 'utf8');
    assert.match(html, /cloudflareinsights\.com\/beacon\.min\.js" data-cf-beacon='\{"token": "[0-9a-f]{32}"\}'/, f);
    assert.ok(!html.includes('_vercel'), f);
  }
});

// ---- /linea

test('/linea va a esa línea en «Armá tu viaje», o a todas si no dice cuál', async () => {
  const casos = {
    '/linea?l=100': '/armar/?l=100#linea=100',
    '/linea?l=124%20SD': '/armar/?l=124%20SD#linea=124+SD',
    '/linea?otra=1&l=D10': '/armar/?otra=1&l=D10#linea=D10',
    '/linea': '/lineas/',
    '/linea?l=': '/lineas/',
  };
  for (const [ruta, destino] of Object.entries(casos)) {
    const r = await pedir(linea, T + ruta);
    assert.equal(r.status, 307, ruta);
    assert.equal(r.headers.get('location'), destino);
  }
});

// ---- /lineas/

function simular(contestar) {
  const guardadas = new Map();
  const pedidos = [];
  const pendientes = [];
  globalThis.caches = { default: {
    match: async (k) => guardadas.get(k)?.clone(),
    put: async (k, r) => { guardadas.set(k, r); },
  } };
  globalThis.fetch = async (url) => { pedidos.push(url); return contestar(url); };
  return {
    guardadas, pedidos,
    pedir: (ruta, opciones) => lineas({ request: new Request(T + ruta, opciones), waitUntil: (p) => pendientes.push(p) }),
    terminar: () => Promise.all(pendientes),
    envejecer(segundos) {
      for (const [k, r] of guardadas) {
        const h = new Headers(r.headers);
        h.set('X-Guardada', String(Date.now() - segundos * 1000));
        guardadas.set(k, new Response(r.clone().body, { headers: h }));
      }
    },
  };
}
const pagina = (texto, status = 200) => new Response(texto, {
  status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex' },
});

test('/lineas/100/ sale del servidor, sin el «noindex» que la sacaría de los buscadores', async () => {
  const s = simular(() => pagina('la 100'));
  const r = await s.pedir('/lineas/100/?x=1');
  assert.deepEqual(s.pedidos, ['https://api.tearrimo.app/web/lineas/100/']);
  assert.equal(await r.text(), 'la 100');
  assert.equal(r.headers.get('x-robots-tag'), null);
  assert.equal(r.headers.get('cache-control'), 'public, max-age=300');
  llevaEncabezados(r);
  // La segunda vez sale de la copia, también sin «noindex»
  const otra = await s.pedir('/lineas/100/');
  assert.equal(await otra.text(), 'la 100');
  assert.equal(otra.headers.get('x-robots-tag'), null);
  assert.equal(s.pedidos.length, 1);
});

test('con más de una hora: muestra la copia y busca la nueva para la próxima', async () => {
  let version = 'vieja';
  const s = simular(() => pagina(version));
  await s.pedir('/lineas/100/');
  s.envejecer(3700);
  version = 'nueva';
  assert.equal(await (await s.pedir('/lineas/100/')).text(), 'vieja');
  await s.terminar();
  assert.equal(await (await s.pedir('/lineas/100/')).text(), 'nueva');
});

test('si el servidor no contesta: la copia si hay, y si no, un aviso que no se guarda', async () => {
  let caido = false;
  const s = simular(() => { if (caido) throw new Error('caído'); return pagina('la 100'); });
  await s.pedir('/lineas/100/');
  s.envejecer(7200);
  caido = true;
  assert.equal(await (await s.pedir('/lineas/100/')).text(), 'la 100');
  await s.terminar();
  const r = await s.pedir('/lineas/62/');
  assert.equal(r.status, 502);
  assert.equal(r.headers.get('cache-control'), 'no-store');
});

test('si no se puede guardar la copia, la página se muestra igual', async () => {
  const s = simular(() => pagina('la 100'));
  globalThis.caches.default.put = async () => { throw new Error('sin lugar'); };
  assert.equal(await (await s.pedir('/lineas/100/')).text(), 'la 100');
});

test('una línea que no existe es 404 y no se guarda; un error del servidor tampoco', async () => {
  const s = simular((url) => pagina('no está', url.includes('rota') ? 500 : 404));
  assert.equal((await s.pedir('/lineas/noexiste/')).status, 404);
  assert.equal((await s.pedir('/lineas/rota/')).status, 502);
  assert.equal(s.guardadas.size, 0);
});

test('/lineas lleva la barra, y no se puede escribir', async () => {
  const s = simular(() => pagina(''));
  const r = await s.pedir('/lineas');
  assert.equal(r.status, 308);
  assert.equal(r.headers.get('location'), '/lineas/');
  assert.equal((await s.pedir('/lineas/100/', { method: 'POST' })).status, 405);
});

// ---- Encabezados: iguales a los de Vercel mientras estén los dos

const vercel = new URL('../vercel.json', import.meta.url);
test('los encabezados dicen lo mismo que vercel.json', { skip: !existsSync(vercel) }, () => {
  const sinContador = (v) => v.replace(' https://static.cloudflareinsights.com', '').replace(' https://cloudflareinsights.com', '');
  const [general, armar] = JSON.parse(readFileSync(vercel, 'utf8')).headers;
  for (const [regla, nuestros] of [[general, GENERALES], [armar, DE_ARMAR]]) {
    for (const { key, value } of regla.headers) assert.equal(sinContador(nuestros[key]), value, `${regla.source} ${key}`);
  }
});

test('_headers: ninguna línea pasa el máximo de Cloudflare (2000 letras)', () => {
  for (const l of archivoHeaders().split('\n')) assert.ok(l.length < 2000);
});
