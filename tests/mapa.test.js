// Pruebas de armar/lamina.js y armar/vecinos.js (los cálculos, sin el mapa). Correr con: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const caja = (x, y, w = 10, h = 10) => ({ x1: x, y1: y, x2: x + w, y2: y + h });

test('si dos se pisan queda el más importante; los que solo se tocan se ven los dos', async () => {
  const { sinPisarse } = await import('../armar/lamina.js');
  assert.deepEqual([...sinPisarse([{ clave: 'a', caja: caja(0, 0) }, { clave: 'b', caja: caja(5, 5) }, { clave: 'c', caja: caja(10, 0) }])], ['a', 'c']);
});

test('el que ya se veía sigue: no se turnan', async () => {
  const { sinPisarse } = await import('../armar/lamina.js');
  const dos = [{ clave: 'a', caja: caja(0, 0) }, { clave: 'b', caja: caja(5, 5) }];
  assert.deepEqual([...sinPisarse(dos, [], new Set(['b']))], ['b']);
});

test('un texto no va encima de la chapita de otro, pero la suya no molesta', async () => {
  const { sinPisarse } = await import('../armar/lamina.js');
  const chapas = [{ clave: 'a', caja: caja(0, 0) }];
  assert.deepEqual([...sinPisarse([{ clave: 'a', caja: caja(0, 5) }, { clave: 'b', caja: caja(5, 5) }], chapas)], ['a']);
});

test('de cerca: si se rozan se ven las dos; si se tapan mucho, una sola', async () => {
  const { sinTaparse } = await import('../armar/lamina.js');
  const a = { clave: 'a', caja: caja(0, 0) };
  assert.deepEqual([...sinTaparse([a, { clave: 'b', caja: caja(9.5, 0) }])], ['a', 'b']);
  assert.deepEqual([...sinTaparse([a, { clave: 'b', caja: caja(4, 0) }])], ['a']);
  // La de una línea, un viaje o una parada se ve siempre, y manda sobre la de la zona
  assert.deepEqual([...sinTaparse([a, { clave: 'b', caja: caja(4, 0), fija: true }])], ['b']);
});

test('de cerca: la que se ve no cambia por moverse un poquito (no parpadea)', async () => {
  const { sinTaparse } = await import('../armar/lamina.js');
  let antes = new Set();
  const vistas = [];
  // «b» va y viene alrededor de quedar tapada un 20 %
  for (const x of [20, 8.5, 7.8, 8.2, 7.8, 8.2, 5, 7.8, 8.2, 7.8, 9.5]) {
    antes = sinTaparse([{ clave: 'a', caja: caja(0, 0) }, { clave: 'b', caja: caja(x, 0) }], antes);
    vistas.push(antes.has('b') ? 1 : 0);
  }
  assert.equal(vistas.join(''), '11111100001');
});

test('pedazos vecinos: los de alrededor, sin repetir los que ya se ven', async () => {
  const { pedazosVecinos } = await import('../armar/vecinos.js');
  const celu = { oeste: -56.174, este: -56.158, sur: -34.908, norte: -34.880 };
  const lista = pedazosVecinos(celu, 15);
  assert.ok(lista.length > 0 && lista.length <= 12, `${lista.length} pedazos`);
  assert.ok(lista.every(([z]) => z === 14));
  assert.equal(new Set(lista.map(String)).size, lista.length);
  assert.equal(pedazosVecinos(celu, 15, 0).length, 0);
});
