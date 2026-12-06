// Pruebas de api/viaje.js (la página de viaje compartido). Correr con: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const viaje = require('../api/viaje.js');

// Simula req/res de Vercel y devuelve lo que la función manda
function llamar(query) {
  const headers = {};
  let cuerpo = null;
  let estado = null;
  const res = {
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    status(c) { estado = c; return res; },
    send(html) { cuerpo = html; },
  };
  viaje({ query }, res);
  return { estado, headers, html: cuerpo };
}

const VALIDO = {
  o: '-34.9011,-56.1645',
  d: '-34.8500,-56.2000',
  on: 'Plaza Independencia',
  dn: 'Tres Cruces',
  l: '62,494',
  f: '202612061530',
  h: 's',
};

test('enlace completo: muestra el resumen del viaje', () => {
  const { estado, html } = llamar(VALIDO);
  assert.equal(estado, 200);
  assert.match(html, /<title>Viaje desde Plaza Independencia hasta Tres Cruces · TeArrimo<\/title>/);
  assert.match(html, /En ómnibus: 62 y 494/);
  assert.match(html, /Saliendo el 6\/12 a las 15:30/);
});

test('sin coordenadas válidas: avisa que el enlace está incompleto', () => {
  const { html } = llamar({ ...VALIDO, o: 'no-es-coordenada' });
  assert.match(html, /Este enlace de viaje no está completo/);
  assert.match(html, /<title>Viaje en TeArrimo · TeArrimo<\/title>/);
});

test('los nombres se escapan: no se puede inyectar HTML desde el enlace', () => {
  const { html } = llamar({ ...VALIDO, on: '<script>alert(1)</script>', dn: '"><img src=x onerror=1>' });
  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.equal(html.includes('<img src=x'), false);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

// El recorte de 120 caracteres aplica a lo que se muestra (título y tarjeta).
// El enlace de compartir sigue llevando el nombre completo: ver la nota en el PR.
test('el nombre mostrado se recorta a 120 caracteres', () => {
  const largo = 'a'.repeat(300);
  const { html } = llamar({ ...VALIDO, on: largo });
  assert.ok(html.includes('Viaje desde ' + 'a'.repeat(120) + ' hasta'));
  assert.equal(html.includes('a'.repeat(121) + ' hasta'), false);
});

test('líneas inválidas se ignoran', () => {
  const { html } = llamar({ ...VALIDO, l: '62;<b>' });
  assert.equal(html.includes('En ómnibus:'), false);
});

test('la fecha inválida no se muestra', () => {
  const { html } = llamar({ ...VALIDO, f: '2026-12-06' });
  assert.equal(html.includes('Saliendo'), false);
  assert.equal(html.includes('Llegando'), false);
});

test('cabeceras: caché de un día y sin indexar', () => {
  const { headers, html } = llamar(VALIDO);
  assert.equal(headers['cache-control'], 'public, s-maxage=86400, stale-while-revalidate=3600');
  assert.equal(headers['content-type'], 'text/html; charset=utf-8');
  assert.match(html, /<meta name="robots" content="noindex">/);
});
