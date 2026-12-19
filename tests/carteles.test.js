// Pruebas de armar/carteles.js (lo que se calcula para dibujar las líneas). Correr con: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const cargar = () => import('../armar/carteles.js');

// Un camino recto de oeste a este, en la latitud dada (0.01° ≈ 915 m)
const recta = (lat, desde, hasta) => [[desde, lat], [hasta, lat]];
const sentido = (destino, puntos, parada = 'Primera parada') => ({ destino, recorridos: [{ puntos, paradas: [{ nombre: parada }] }] });

test('en el mapa oscuro el azul de CUTCSA se aclara; en el claro no cambia', async () => {
  const { colorEnMapa, bordeDeLinea } = await cargar();
  assert.equal(colorEnMapa('#1E5BB8', true), '#6A9BEA');
  assert.equal(colorEnMapa('#1e5bb8', true), '#6A9BEA');
  assert.equal(colorEnMapa('#1E5BB8', false), '#1E5BB8');
  assert.equal(colorEnMapa('#F2B705', true), '#F2B705');
  assert.equal(bordeDeLinea('#1E5BB8', true), '#0C0C0C');
  assert.match(bordeDeLinea('#1E5BB8', false), /^#[0-9A-F]{6}$/);
});

test('ida y vuelta: una punta de cada lado, con el nombre del destino de la otra', async () => {
  const { puntasDeLinea } = await cargar();
  const ida = sentido('Portones', recta(-34.9, -56.2, -56.1));
  const vuelta = sentido('Paso Molino (Por Rivera)', recta(-34.9, -56.1, -56.2));
  assert.deepEqual(puntasDeLinea([ida, vuelta]).map((c) => c.texto).sort(), ['Paso Molino', 'Portones']);
  // Con un solo sentido a la vista, el principio se sigue llamando como el destino del que vuelve
  assert.deepEqual(puntasDeLinea([ida], [ida, vuelta]).map((c) => c.texto), ['Portones', 'Paso Molino']);
});

test('los que se quedan a mitad de camino no llevan cartel y los ramales sí', async () => {
  const { puntasDeLinea } = await cargar();
  const textos = puntasDeLinea([
    sentido('Portones', recta(-34.9, -56.2, -56.1)),
    sentido('Mitad', recta(-34.9, -56.2, -56.15)),
    sentido('Ramal', [[-56.2, -34.9], [-56.15, -34.9], [-56.15, -34.86]]),
  ]).map((c) => c.texto);
  assert.ok(textos.includes('Ramal'));
  assert.ok(!textos.includes('Mitad'));
});

test('cada opción lleva su cartel donde se separa; la que va por el mismo camino, no', async () => {
  const { cartelesDeOpciones } = await cargar();
  const elegida = [Array.from({ length: 50 }, (_, i) => [-56.2 + i * 0.002, -34.9])];
  const carteles = cartelesDeOpciones([
    { opcion: 1, texto: '60', tramos: [[[-56.2, -34.9], [-56.15, -34.88], [-56.102, -34.9]]] },
    { opcion: 2, texto: '62', tramos: elegida },
    { opcion: 3, texto: '60', tramos: [[[-56.15, -34.95]]] },
  ], elegida);
  assert.deepEqual(carteles.map((c) => [c.opcion, c.texto, c.punto]), [[1, '60', [-56.15, -34.88]]]);
});

test('la punta de la chapita sale para el lado que va', async () => {
  const { verticesDeLaPunta, gradosDelDibujo } = await cargar();
  const cerca = (a, b) => assert.ok(Math.abs(a - b) < 0.1, `${a} ≠ ${b}`);
  const [arriba] = verticesDeLaPunta(19, 11.2, 8.8, 0);
  cerca(arriba[0], 0); cerca(arriba[1], -16.7);
  const [derecha] = verticesDeLaPunta(19, 11.2, 8.8, 90);
  cerca(derecha[0], 24.5); cerca(derecha[1], 0);
  assert.equal(gradosDelDibujo(358), 0);
  assert.equal(gradosDelDibujo(undefined), '');
});

test('al encuadrar una línea, los nombres de las puntas no quedan bajo el botón ni cortados', async () => {
  const { margenesParaCarteles } = await cargar();
  // La 151 en un celular de 375×812: Portones caía debajo del botón de ubicación
  const datos = {
    caja: [[-56.29, -34.91], [-56.09, -34.79]], ancho: 375, alto: 812, zoomMaximo: 15,
    margenes: { top: 80, bottom: 414, left: 32, right: 32 }, zona: { left: 0, right: 375, top: 55, bottom: 422 },
  };
  const boton = { left: 305, right: 357, top: 326, bottom: 378 };
  const carteles = [{ punto: [-56.29, -34.80], ancho: 132 }, { punto: [-56.09, -34.88], ancho: 76 }];
  const m = margenesParaCarteles({ ...datos, carteles, tapados: [boton] });
  const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI);
  const [w, h] = [375 - m.left - m.right, 812 - m.top - m.bottom];
  const escala = Math.min(w / (0.2 / 360), h / (merc(-34.79) - merc(-34.91)));
  for (const { punto, ancho } of carteles) {
    const x = m.left + w / 2 + ((punto[0] + 56.19) / 360) * escala;
    const y = m.top + h / 2 - (merc(punto[1]) - (merc(-34.79) + merc(-34.91)) / 2) * escala + 20;
    assert.ok(x - ancho / 2 >= 0 && x + ancho / 2 <= 375 && y - 12 >= 55 && y + 12 <= 422);
    assert.ok(x + ancho / 2 < boton.left || y + 12 < boton.top || y - 12 > boton.bottom);
  }
  // Si nada molesta, el encuadre no cambia
  assert.deepEqual(margenesParaCarteles({ ...datos, carteles: [] }), datos.margenes);
});
