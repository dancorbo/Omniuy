// Armá tu viaje (local), etapa 3: la pestaña «Líneas» como en la app: buscador por número o a dónde va, las 10 más
// frecuentes y la línea entera en el mapa (sus sentidos y sus paradas).
import { mapa, mostrarEnPanel, alCargarEstilo, esc, elegirEnMapa, ponerBuses, soloLosDe, cadaTanto, avisar, textoCorto } from './armar.js';
import { pedir, cuandoEsteListo, estadoMotor, chapa, oscurecer, margenesMapa } from './viaje.js';

const $ = (s) => document.querySelector(s);
const LINEAS_POPULARES = 10;
const campo = $('#buscarLinea');
const lista = $('#listaLineas');
const titulo = $('#tituloLineas');
let pedidoLista = 0;

async function mostrarLineas() {
  const texto = campo.value.trim();
  const miPedido = ++pedidoLista;
  if (estadoMotor() === 'cargando') {
    lista.innerHTML = '<li class="provisorio">Cargando líneas… (unos segundos, la primera vez)</li>';
    await cuandoEsteListo();
    if (miPedido !== pedidoLista) return;
  }
  if (estadoMotor() === 'error') {
    lista.innerHTML = '<li class="provisorio">No se pudieron cargar las líneas. Probá recargar la página.</li>';
    return;
  }
  const lineas = await pedir('lineas', { texto });
  if (miPedido !== pedidoLista) return;
  const mostradas = texto ? lineas : lineas.slice(0, LINEAS_POPULARES);
  titulo.textContent = texto ? (lineas.length ? `${lineas.length} ${lineas.length === 1 ? 'línea' : 'líneas'}` : 'Ninguna línea')
    : `Las ${LINEAS_POPULARES} más frecuentes`;
  lista.innerHTML = mostradas.length
    ? mostradas.map((l) => `<li><button class="fila-linea" data-linea="${esc(l.linea)}">${chapa(l)}` +
      `<span>${esc(l.destinos.slice(0, 3).join(' · '))}${l.destinos.length > 3 ? ' …' : ''}` +
      `${l.suburbana ? '<small>Suburbana</small>' : ''}</span></button></li>`).join('')
    : '<li class="provisorio">Probá con el número (100, L9, C1) o con un barrio o lugar a donde va.</li>';
  if (!texto) lista.insertAdjacentHTML('beforeend', '<li class="provisorio">Buscá arriba para ver otras.</li>');
}

let temporizador = null;
campo.addEventListener('input', () => { clearTimeout(temporizador); temporizador = setTimeout(mostrarLineas, 120); });
lista.addEventListener('click', (e) => {
  const b = e.target.closest('[data-linea]');
  if (b) abrirLinea(b.dataset.linea);
});
// La lista se arma cuando se abre la pestaña (así no compite con la carga del mapa)
document.querySelector('.pestana[data-pestana="lineas"]').addEventListener('click', () => {
  if (!lista.dataset.armada) { lista.dataset.armada = '1'; mostrarLineas(); }
});

// ---------- La línea entera ----------
let lineaAbierta = null;
let sentidoElegido = -1; // -1 = todos
let repintando = false;

async function abrirLinea(nombre) {
  let datos;
  try {
    datos = await pedir('linea', { linea: nombre });
  } catch (e) {
    console.error(e);
    return;
  }
  if (!datos.sentidos.length) { avisar(`No tenemos el recorrido de la línea ${nombre}.`); return; }
  lineaAbierta = datos;
  sentidoElegido = -1;
  soloLosDe('linea', true);
  pintarLinea(true);
  empezarEnVivoLinea(nombre);
}

// ---------- En vivo: los ómnibus de la línea, cada 10 s (como la app) ----------
let pararLinea = null;
let busesDeLaLinea = [];
function empezarEnVivoLinea(nombre) {
  if (pararLinea) pararLinea();
  busesDeLaLinea = [];
  let detenido = false;
  const detener = cadaTanto(async () => {
    const lista = await pedir('enVivoLinea', { linea: nombre });
    if (detenido) return;
    busesDeLaLinea = lista;
    mostrarBusesDeLinea();
  }, 10000);
  pararLinea = () => { detenido = true; detener(); busesDeLaLinea = []; ponerBuses('linea', []); };
}
// Con un sentido elegido, solo los que van para ese lado
function mostrarBusesDeLinea() {
  const l = lineaAbierta;
  if (!l) { ponerBuses('linea', []); return; }
  const destino = sentidoElegido === -1 ? null : l.sentidos[sentidoElegido].destino;
  const lista = destino ? busesDeLaLinea.filter((b) => b.destino === destino) : busesDeLaLinea;
  // Hacia dónde va cada uno, a su derecha; con un sentido elegido todos van al mismo lado y no hace falta (como la app)
  ponerBuses('linea', lista.map((b) => ({ ...b, texto: destino ? '' : textoCorto(b.destino), alLado: true })));
  const cuantos = $('#cuantosEnVivo');
  if (cuantos) {
    cuantos.innerHTML = lista.length
      ? `<span class="etiqueta-vivo"><i></i>en vivo</span> ${lista.length} ${lista.length === 1 ? 'ómnibus andando' : 'ómnibus andando'}${destino ? ' para este lado' : ''}`
      : '';
  }
}

function pintarLinea(encuadrar) {
  const l = lineaAbierta;
  const sentidos = l.sentidos;
  const pildoras = sentidos.length > 1
    ? `<div class="sentidos"><button class="pildora-sentido${sentidoElegido === -1 ? ' elegida' : ''}" data-s="-1">Todos</button>` +
      sentidos.map((s, i) => `<button class="pildora-sentido${sentidoElegido === i ? ' elegida' : ''}" data-s="${i}">→ ${esc(s.destino)}</button>`).join('') +
      '</div>'
    : '';
  // Paradas del sentido elegido (con «Todos», las del primero), en el orden del recorrido más largo
  const sentido = sentidos[sentidoElegido === -1 ? 0 : sentidoElegido];
  const recorrido = sentido.recorridos.reduce((a, b) => (b.paradas.length > a.paradas.length ? b : a));
  const paradas = recorrido.paradas.map((p) =>
    `<li><button class="fila-parada-linea" data-id="${p.id}" data-lon="${p.lon}" data-lat="${p.lat}">` +
    `<span class="bolita" style="border-color:${l.color}"></span>${esc(p.nombre)}</button></li>`).join('');
  repintando = true;
  mostrarEnPanel(
    `<div class="encabezado-linea">${chapa(l)}<b>${l.suburbana ? 'Línea suburbana' : 'Línea'} ${esc(l.linea)}</b></div>` +
    pildoras +
    '<p class="cuantos-en-vivo" id="cuantosEnVivo"></p>' +
    `<h3 class="titulo-opciones">Paradas → ${esc(sentido.destino)}</h3>` +
    `<ol class="paradas-linea" style="--color-linea:${l.color}">${paradas}</ol>` +
    `<p class="pie-tarjeta">${l.suburbana ? 'Recorrido según las paradas del Ministerio de Transporte.' : 'Recorrido de la Intendencia de Montevideo.'}</p>`,
    () => {
      // Volver a pintar la MISMA línea (otro sentido) no es cerrarla
      if (repintando) return;
      lineaAbierta = null; dibujarLinea(); elegirEnMapa(null); soloLosDe('linea', false);
      if (pararLinea) { pararLinea(); pararLinea = null; }
    },
  );
  repintando = false;
  const cuerpo = $('#cuerpo-panel');
  cuerpo.querySelectorAll('.pildora-sentido').forEach((b) => b.onclick = () => {
    sentidoElegido = Number(b.dataset.s);
    pintarLinea(true);
  });
  cuerpo.querySelectorAll('.fila-parada-linea').forEach((b) => b.onclick = () => {
    elegirEnMapa(Number(b.dataset.id));
    mapa.flyTo({ center: [Number(b.dataset.lon), Number(b.dataset.lat)], zoom: Math.max(mapa.getZoom(), 16) });
  });
  dibujarLinea(encuadrar);
  mostrarBusesDeLinea();
}

// ---------- En el mapa ----------
function geojsonLinea() {
  const features = [];
  const l = lineaAbierta;
  if (!l) return { type: 'FeatureCollection', features };
  const sentidos = sentidoElegido === -1 ? l.sentidos : [l.sentidos[sentidoElegido]];
  const yaPuestas = new Set();
  for (const s of sentidos) {
    for (const r of s.recorridos) {
      features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: r.puntos }, properties: { color: l.color, borde: oscurecer(l.color) } });
      for (const p of r.paradas) {
        if (yaPuestas.has(p.id)) continue;
        yaPuestas.add(p.id);
        features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { color: l.color, id: p.id } });
      }
    }
  }
  return { type: 'FeatureCollection', features };
}

function agregarCapasLinea() {
  if (mapa.getSource('linea')) return;
  mapa.addSource('linea', { type: 'geojson', data: geojsonLinea() });
  const antes = mapa.getLayer('viaje-caminata') ? 'viaje-caminata' : (mapa.getLayer('paradas') ? 'paradas' : undefined);
  const ancho = (a, b, c) => ['interpolate', ['linear'], ['zoom'], 11, a, 14, b, 17, c];
  mapa.addLayer({
    id: 'linea-borde', type: 'line', source: 'linea', filter: ['==', ['geometry-type'], 'LineString'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': ['get', 'borde'], 'line-width': ancho(3, 5, 8) },
  }, antes);
  mapa.addLayer({
    id: 'linea-recorrido', type: 'line', source: 'linea', filter: ['==', ['geometry-type'], 'LineString'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': ['get', 'color'], 'line-width': ancho(1.5, 3, 5) },
  }, antes);
  mapa.addLayer({
    id: 'linea-paradas', type: 'circle', source: 'linea', filter: ['==', ['geometry-type'], 'Point'], minzoom: 12.5,
    paint: {
      'circle-color': '#ffffff', 'circle-stroke-color': ['get', 'color'],
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 12.5, 2.5, 16, 5],
      'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 12.5, 1.5, 16, 2.5],
    },
  });
}
alCargarEstilo(agregarCapasLinea);

function dibujarLinea(encuadrar = false) {
  const fuente = mapa.getSource('linea');
  const datos = geojsonLinea();
  if (fuente) fuente.setData(datos);
  // Mientras se ve una línea, el viaje se esconde (y vuelve al cerrarla)
  for (const capa of ['viaje-caminata', 'viaje-borde', 'viaje-omnibus', 'viaje-puntos']) {
    if (mapa.getLayer(capa)) mapa.setLayoutProperty(capa, 'visibility', lineaAbierta ? 'none' : 'visible');
  }
  if (!encuadrar || !datos.features.length) return;
  const todos = datos.features.flatMap((f) => (f.geometry.type === 'Point' ? [f.geometry.coordinates] : f.geometry.coordinates));
  const caja = todos.reduce((b, p) => [[Math.min(b[0][0], p[0]), Math.min(b[0][1], p[1])], [Math.max(b[1][0], p[0]), Math.max(b[1][1], p[1])]],
    [[todos[0][0], todos[0][1]], [todos[0][0], todos[0][1]]]);
  mapa.fitBounds(caja, { padding: margenesMapa(), maxZoom: 15, duration: 600 });
}

// #linea=100 abre esa línea (para probar sin tocar)
const m = /linea=([^&]+)/.exec(location.hash);
if (m) {
  document.querySelector('.pestana[data-pestana="lineas"]').click();
  cuandoEsteListo().then(() => abrirLinea(decodeURIComponent(m[1])));
}

// Tocar un ómnibus en el mapa o una línea en la tarjeta de una parada: esa línea entera
document.addEventListener('ver-linea', (e) => abrirLinea(e.detail));
