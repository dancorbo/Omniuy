// Pruebas de armar/tiempos.js (las horas y el orden de un viaje con el ómnibus en vivo). Correr con: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const cargar = () => import('../armar/tiempos.js');

const pie = (minutos) => ({ tipo: 'caminata', minutos });
const bus = (salidaMin, llegadaMin, sinBajarse = false) => ({ tipo: 'omnibus', salidaMin, llegadaMin, sinBajarse });
const directo = { salirEnMin: 2, llegadaMin: 41, tramos: [pie(1), bus(3, 36), pie(5)] };
const conTrasbordo = { salirEnMin: 0, llegadaMin: 60, tramos: [pie(4), bus(5, 20), pie(2), bus(30, 55), pie(5)] };
const vivo = (llegaEnMin, llegadaTotalMin) => ({ alcanzable: true, llegaEnMin, llegadaTotalMin });

test('sin dato en vivo, o si no lo alcanzás, valen las horas del horario', async () => {
  const { tiemposDe } = await cargar();
  for (const v of [undefined, { ...vivo(0, 41), alcanzable: false }]) {
    const t = tiemposDe(directo, v, 3);
    assert.deepEqual([t.salir, t.llegada, t.enVivo, t.tramos[1]], [2, 41, false, { salida: 3, llegada: 36 }]);
  }
});

test('directo: se corren la salida, la bajada y la llegada', async () => {
  const { tiemposDe } = await cargar();
  const t = tiemposDe(directo, vivo(48, 86), 0);
  assert.deepEqual([t.salir, t.llegada, t.tramos[1]], [47, 86, { salida: 48, llegada: 81 }]);
  // Cinco minutos después de buscar, con el ómnibus a 43: las mismas horas
  assert.deepEqual(tiemposDe(directo, vivo(43, 86), 5), t);
});

test('con trasbordo que se alcanza, la llegada sigue siendo la del horario', async () => {
  const { tiemposDe } = await cargar();
  const t = tiemposDe(conTrasbordo, vivo(9, 60), 0);
  assert.deepEqual([t.llegada, t.pierde, t.tramos[3]], [60, false, { salida: 30, llegada: 55 }]);
});

test('con trasbordo perdido, se llega más tarde y el segundo queda sin hora', async () => {
  const { tiemposDe } = await cargar();
  const t = tiemposDe(conTrasbordo, vivo(48, 60), 0); // baja a los 63 y llega a la otra parada a los 65: 35 tarde
  assert.deepEqual([t.salir, t.llegada, t.pierde, t.tramos[3]], [44, 95, true, null]);
});

test('llegar al trasbordo hasta 3 minutos tarde no se da por perdido', async () => {
  const { tiemposDe } = await cargar();
  assert.equal(tiemposDe(conTrasbordo, vivo(16, 60), 0).pierde, false); // a la otra parada a los 33, sale a los 30
  assert.equal(tiemposDe(conTrasbordo, vivo(17, 60), 0).pierde, true);
});

test('el mismo ómnibus con otro cartel no es un trasbordo: no se pierde', async () => {
  const { tiemposDe } = await cargar();
  const o = { salirEnMin: 0, llegadaMin: 40, tramos: [bus(0, 10), bus(15, 40, true)] };
  const t = tiemposDe(o, vivo(20, 55), 0);
  assert.deepEqual([t.pierde, t.llegada, t.tramos[1]], [false, 55, { salida: 30, llegada: 55 }]);
  assert.deepEqual(tiemposDe(o, vivo(2, 40), 0).tramos[1], { salida: 15, llegada: 40 });
});

test('el orden: la que llega antes primero, y las de trasbordo perdido al final', async () => {
  const { tiemposDe, ordenar } = await cargar();
  const opciones = [directo, conTrasbordo, { salirEnMin: 0, llegadaMin: 50, tramos: [bus(10, 50)] }];
  const orden = (vivos, prioridad = 0) => ordenar(opciones, opciones.map((o, i) => tiemposDe(o, vivos[i], 0)), prioridad);
  assert.deepEqual(orden([]), [0, 2, 1]);
  assert.deepEqual(orden([vivo(48, 86)]), [2, 1, 0]);
  assert.deepEqual(orden([vivo(48, 86), vivo(48, 60)]), [2, 0, 1]);
  assert.deepEqual(orden([vivo(48, 86)], 2), [2, 0, 1]);
});
