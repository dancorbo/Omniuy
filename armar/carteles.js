// Lo que se calcula para dibujar el mapa con el estilo del 2026-12-18 (CartelesDelMapa.kt y Empresas.kt de la app):
// colores de las líneas en el mapa oscuro, carteles de las puntas y de las otras opciones, y la punta de las chapitas.
// Sin mapa ni página: se prueba en tests/carteles.test.js. Los puntos son [lon, lat].

const canales = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const aHex = (c) => `#${c.map((v) => Math.max(0, Math.min(255, Math.trunc(v))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
const masClaro = (hex, cuanto = 0.45) => aHex(canales(hex).map((v) => v + (255 - v) * cuanto));

// El tono de cada empresa para las LÍNEAS en el mapa oscuro: el de siempre se perdía sobre el negro. Las chapitas siguen
// con el color de la empresa. Las que no están acá ya se ven bien
const TONO_EN_OSCURO = {
  '#1E5BB8': '#6A9BEA', // CUTCSA
  '#7A1F2B': '#D2707E', // COPSA
  '#D32F2F': '#F0706C', // COETC
  '#EF6C00': '#FF8A2B', // COME
  '#6D6D6D': '#A3A3A3', // TALA
};
// También el más claro: el mismo ómnibus que sigue con otro cartel
const DEL_CLARO_AL_OSCURO = new Map(Object.entries(TONO_EN_OSCURO).flatMap(([a, b]) => [[a, b], [masClaro(a), masClaro(b)]]));

export const colorEnMapa = (hex, oscuro) => (oscuro && DEL_CLARO_AL_OSCURO.get(hex.toUpperCase())) || hex;
export const bordeDeLinea = (hex, oscuro) => (oscuro ? '#0C0C0C' : aHex(canales(hex).map((v) => v * 0.6)));
// Las líneas que no son la tuya (las otras opciones)
export const grisDeLinea = (oscuro) => (oscuro ? '#6B7078' : '#9AA3B0');
// Desde este zoom se ven las paradas y las chapitas de la línea entera; de más lejos, solo flechitas y las puntas
export const ZOOM_DETALLE_LINEA = 13;

function enMetros(p, o) {
  return [(p[0] - o[0]) * 111320 * Math.cos((o[1] * Math.PI) / 180), (p[1] - o[1]) * 110540];
}
const metros = (a, b) => Math.hypot(...enMetros(b, a));
const algunos = (camino, maximo) => (camino.length <= maximo ? camino
  : Array.from({ length: maximo }, (_, i) => camino[Math.floor((i * (camino.length - 1)) / (maximo - 1))]));

// Metros de un punto al camino, contando las calles entre un punto y el siguiente
function metrosAlCamino(p, camino) {
  let menor = Infinity;
  for (let i = 1; i < camino.length; i++) {
    const [ax, ay] = enMetros(camino[i - 1], p);
    const [bx, by] = enMetros(camino[i], p);
    const dx = bx - ax;
    const dy = by - ay;
    const largo2 = dx * dx + dy * dy;
    const t = largo2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / largo2));
    menor = Math.min(menor, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return menor;
}

const MISMA_PUNTA_M = 600; // terminan así de cerca: es el mismo lugar (los andenes de una terminal)
const RAMAL_M = 2500; // un ramal se nombra aparte si termina así de lejos del recorrido más largo
const MAXIMO_DE_PUNTAS = 4;
const APARTE_DE_LA_ELEGIDA_M = 120;
const corto = (t, maximo) => (t.length <= maximo ? t : `${t.slice(0, maximo - 1).trimEnd()}…`);

/**
 * Las puntas de una línea con su nombre: las dos del recorrido más largo de los [mostrados] y las de los ramales que se
 * abren lejos. Donde empieza un recorrido se llama como el destino del que vuelve (buscado en [todos]) o, si no hay, como
 * su primera parada. Los sentidos son los del motor: [{destino, recorridos: [{puntos, paradas: [{nombre}]}]}].
 */
export function puntasDeLinea(mostrados, todos = mostrados) {
  const recorridosDe = (sentidos) => sentidos.flatMap((s) => s.recorridos.filter((r) => r.puntos.length > 1)
    .map((r) => ({ destino: s.destino, puntos: r.puntos, paradas: r.paradas })));
  const vueltas = recorridosDe(todos).filter((r) => r.destino);
  const nombreDelInicio = (r) => {
    const cerca = vueltas.map((v) => [v.destino, metros(v.puntos[v.puntos.length - 1], r.puntos[0])])
      .filter(([, m]) => m < MISMA_PUNTA_M).sort((a, b) => a[1] - b[1])[0];
    return cerca ? cerca[0] : r.paradas[0]?.nombre;
  };
  const largo = (r) => r.puntos.reduce((m, p, i) => (i ? m + metros(r.puntos[i - 1], p) : 0), 0);
  const porLargo = recorridosDe(mostrados).map((r) => [r, largo(r)]).sort((a, b) => b[1] - a[1]).map(([r]) => r);
  const puntas = [];
  if (!porLargo.length) return puntas;
  const camino = algunos(porLargo[0].puntos, 200);
  for (const r of porLargo) {
    for (const [punto, nombre] of [[r.puntos[r.puntos.length - 1], r.destino], [r.puntos[0], nombreDelInicio(r)]]) {
      if (!nombre || puntas.length >= MAXIMO_DE_PUNTAS || puntas.some((c) => metros(c.punto, punto) < MISMA_PUNTA_M)) continue;
      if (r !== porLargo[0] && metrosAlCamino(punto, camino) <= RAMAL_M) continue;
      puntas.push({ punto, texto: corto(nombre.split(' (')[0], 24) });
    }
  }
  return puntas;
}

/**
 * El cartel con las líneas de cada una de las [otras] opciones ({opcion, texto, tramos: [puntos]}): donde más se separa de
 * la [elegida] (sus tramos) y de los carteles ya puestos. La que va toda por el mismo camino se queda sin cartel.
 */
export function cartelesDeOpciones(otras, elegida) {
  const ocupado = elegida.flatMap((t) => algunos(t, 120));
  const textos = new Set();
  const carteles = [];
  for (const { opcion, texto, tramos } of otras) {
    if (textos.has(texto)) continue;
    let donde = null;
    let lejos = -1;
    for (const p of tramos.flatMap((t) => algunos(t, 60))) {
      const m = ocupado.reduce((menor, q) => Math.min(menor, metros(q, p)), Infinity);
      if (m > lejos) { lejos = m; donde = p; }
    }
    if (!donde || lejos < APARTE_DE_LA_ELEGIDA_M) continue;
    ocupado.push(donde);
    textos.add(texto);
    carteles.push({ punto: donde, texto, centrado: true, opcion });
  }
  return carteles;
}

export const LARGO_PUNTA = 5.5;
const MEDIA_BASE = 5.5;
/** El rumbo redondeado para el dibujo (cada 15 grados, así no se arma un dibujo por grado); '' si no se sabe. */
export const gradosDelDibujo = (grados) => (typeof grados === 'number' ? (Math.round(grados / 15) * 15) % 360 : '');

/**
 * Los tres vértices de la punta de una chapita de medio ancho [mitadX] y medio alto [mitadY] con esquinas de radio [radio]
 * (desde su centro; y para abajo): sale LARGO_PUNTA del borde hacia [grados] (desde arriba, como las agujas del reloj).
 */
export function verticesDeLaPunta(mitadX, mitadY, radio, grados) {
  const a = (grados * Math.PI) / 180;
  const ux = Math.sin(a);
  const uy = -Math.cos(a);
  const adentro = (t) => Math.hypot(Math.max(Math.abs(ux * t) - (mitadX - radio), 0), Math.max(Math.abs(uy * t) - (mitadY - radio), 0)) <= radio;
  let desde = 0;
  let hasta = mitadX + mitadY;
  for (let i = 0; i < 12; i++) { const t = (desde + hasta) / 2; if (adentro(t)) desde = t; else hasta = t; }
  const punta = desde + LARGO_PUNTA;
  const base = Math.max(desde - MEDIA_BASE, 0);
  return [
    [ux * punta, uy * punta],
    [ux * base - uy * MEDIA_BASE, uy * base + ux * MEDIA_BASE],
    [ux * base + uy * MEDIA_BASE, uy * base - ux * MEDIA_BASE],
  ];
}

const ALTO_CARTEL = 24;
const CORRIDO_CARTEL = 20; // el centro del cartel queda así de abajo de la punta (icon-offset de la capa 'carteles')
const AIRE_CARTEL = 6;
const enMercator = ([lon, lat]) => [(lon + 180) / 360,
  (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2];

/**
 * Los márgenes para encuadrar [caja] ([[oeste, sur], [este, norte]]) sin que los [carteles] ({punto, ancho}) se salgan de
 * la [zona] libre ni queden debajo de los [tapados] (los botones; todos {left, top, right, bottom} en la pantalla).
 * Parte de [margenes] y les suma lo que haga falta, quedándose con el que deja la línea más grande.
 */
export function margenesParaCarteles({ caja, carteles, margenes, zona, tapados = [], ancho, alto, zoomMaximo }) {
  const [x0, y1] = enMercator(caja[0]);
  const [x1, y0] = enMercator(caja[1]);
  const puntos = carteles.map((c) => [...enMercator(c.punto), c.ancho / 2 + AIRE_CARTEL]);
  const medio = ALTO_CARTEL / 2 + AIRE_CARTEL;
  const pasos = [0, 16, 32, 48, 64, 80, 96, 112];
  let mejor = null;
  for (const abajo of pasos) for (const izquierda of pasos) for (const derecha of pasos) {
    const m = { top: margenes.top, bottom: margenes.bottom + abajo, left: margenes.left + izquierda, right: margenes.right + derecha };
    const w = ancho - m.left - m.right;
    const h = alto - m.top - m.bottom;
    if (w < 60 || h < 60) continue;
    const escala = Math.min(w / (x1 - x0 || 1e-12), h / (y1 - y0 || 1e-12), 512 * 2 ** zoomMaximo);
    const tapadosAhora = puntos.filter(([px, py, mitad]) => {
      const x = m.left + w / 2 + (px - (x0 + x1) / 2) * escala;
      const y = m.top + h / 2 + (py - (y0 + y1) / 2) * escala + CORRIDO_CARTEL;
      return x - mitad < zona.left || x + mitad > zona.right || y - medio < zona.top || y + medio > zona.bottom
        || tapados.some((t) => x + mitad > t.left && x - mitad < t.right && y + medio > t.top && y - medio < t.bottom);
    }).length;
    const puntaje = [tapadosAhora, -escala, abajo + izquierda + derecha];
    const i = mejor ? puntaje.findIndex((v, k) => v !== mejor.puntaje[k]) : 0;
    if (!mejor || (i >= 0 && puntaje[i] < mejor.puntaje[i])) mejor = { puntaje, m };
  }
  return mejor ? mejor.m : margenes;
}
