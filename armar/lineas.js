// Armá tu viaje (local), etapa 3: la pestaña «Líneas» como en la app: buscador por número o a dónde va, las 10 más
// frecuentes y la línea entera en el mapa (sus sentidos y sus paradas).
import {
  mapa, mostrarEnPanel, alCargarEstilo, esc, elegirEnMapa, ponerBuses, soloLosDe, cadaTanto, avisar, textoCorto, verBus,
  agregarFlechas, agregarParadasEspeciales, paradaEspecial, ocultarParadas, ponerCarteles, oscuro,
  LETRA_CARTEL, anchoDeCartel,
} from './armar.js';
import { pedir, cuandoEsteListo, estadoMotor, chapa, margenesMapa } from './viaje.js';
import { colorEnMapa, bordeDeLinea, puntasDeLinea, margenesParaCarteles, ZOOM_DETALLE_LINEA } from './carteles.js';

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
  // Con un solo sentido no hay «Todos»: directo sus paradas
  sentidoElegido = datos.sentidos.length > 1 ? -1 : 0;
  soloLosDe('linea', true);
  pintarLinea(true);
  empezarEnVivoLinea(nombre);
}

// ---------- En vivo: los ómnibus de la línea, cada 10 s (como la app) ----------
let pararLinea = null;
let busesDeLaLinea = [];
let busesLlegaron = false; // hasta el primer dato, la lista dice «Buscando…» (no «no hay»)
function empezarEnVivoLinea(nombre) {
  if (pararLinea) pararLinea();
  busesDeLaLinea = [];
  busesLlegaron = false;
  let detenido = false;
  const detener = cadaTanto(async () => {
    const lista = await pedir('enVivoLinea', { linea: nombre });
    if (detenido) return;
    busesDeLaLinea = lista;
    busesLlegaron = true;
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
      ? `<span class="etiqueta-vivo"><i></i>en vivo</span> ${lista.length} ómnibus andando${destino ? ' para este lado' : ''}`
      : '';
  }
  // Con «Todos», la lista del costado son los ómnibus en vivo (pedido del usuario 2026-12-06)
  if (sentidoElegido === -1) pintarListaDeBuses(lista);
}

// ---------- El panel de la línea ----------
// Arriba, los recorridos en un deslizable (uno a la vista: «Todos» y cada sentido; se cambia deslizando o con las
// flechitas). Abajo, con «Todos» los ómnibus en vivo de la línea; con un sentido, sus paradas en orden.
function pintarLinea(encuadrar) {
  const l = lineaAbierta;
  const sentidos = l.sentidos;
  const diapos = sentidos.length > 1
    ? [{ s: -1, titulo: 'Todos los recorridos', sub: `${sentidos.length} destinos · deslizá para elegir uno` },
      ...sentidos.map((s, i) => ({ s: i, titulo: `→ ${s.destino}`, sub: `Recorrido ${i + 1} de ${sentidos.length}` }))]
    : [];
  const carrusel = diapos.length
    ? '<div class="carrusel-sentidos">' +
      '<button class="flecha-carrusel" data-paso="-1" aria-label="Recorrido anterior">‹</button>' +
      `<div class="carrusel" id="carruselSentidos">${diapos.map((d) =>
        `<div class="diapo" data-s="${d.s}"><b>${esc(d.titulo)}</b><small>${esc(d.sub)}</small></div>`).join('')}</div>` +
      '<button class="flecha-carrusel" data-paso="1" aria-label="Recorrido siguiente">›</button>' +
      `</div><div class="puntitos-carrusel">${diapos.map((d) => `<i data-s="${d.s}"></i>`).join('')}</div>`
    : `<p class="un-sentido">→ ${esc(sentidos[0].destino)}</p>`;
  repintando = true;
  mostrarEnPanel(
    `<div class="encabezado-linea">${chapa(l)}<b>${l.suburbana ? 'Línea suburbana' : 'Línea'} ${esc(l.linea)}</b></div>` +
    carrusel +
    '<p class="cuantos-en-vivo" id="cuantosEnVivo"></p>' +
    '<div id="contenidoLinea"></div>' +
    `<p class="pie-tarjeta">${l.suburbana ? 'Recorrido según las paradas del Ministerio de Transporte.' : 'Recorrido de la Intendencia de Montevideo.'}</p>`,
    () => {
      // Volver a pintar la MISMA línea no es cerrarla
      if (repintando) return;
      lineaAbierta = null; dibujarLinea(); elegirEnMapa(null); soloLosDe('linea', false);
      if (pararLinea) { pararLinea(); pararLinea = null; }
    },
  );
  repintando = false;
  const cuerpo = $('#cuerpo-panel');
  const lienzo = cuerpo.querySelector('#carruselSentidos');
  if (lienzo) {
    const indice = () => Math.round(lienzo.scrollLeft / Math.max(1, lienzo.clientWidth));
    let espera = null;
    // Al terminar de deslizar, ese recorrido
    lienzo.addEventListener('scroll', () => {
      clearTimeout(espera);
      espera = setTimeout(() => {
        const s = diapos[Math.min(diapos.length - 1, Math.max(0, indice()))].s;
        if (s !== sentidoElegido) elegirSentido(s);
      }, 140);
    });
    cuerpo.querySelectorAll('.flecha-carrusel').forEach((b) => b.onclick = () => {
      const i = Math.min(diapos.length - 1, Math.max(0, indice() + Number(b.dataset.paso)));
      lienzo.scrollTo({ left: i * lienzo.clientWidth, behavior: 'smooth' });
    });
    lienzo.scrollLeft = diapos.findIndex((d) => d.s === sentidoElegido) * lienzo.clientWidth;
  }
  pintarContenido();
  dibujarLinea(encuadrar);
  mostrarBusesDeLinea();
}

function elegirSentido(s) {
  sentidoElegido = s;
  pintarContenido();
  dibujarLinea(true);
  mostrarBusesDeLinea();
}

// Lo de abajo del deslizable: los puntitos, y la lista (paradas del recorrido elegido u ómnibus en vivo)
function pintarContenido() {
  const l = lineaAbierta;
  const cuerpo = $('#cuerpo-panel');
  const contenido = cuerpo && cuerpo.querySelector('#contenidoLinea');
  if (!l || !contenido) return;
  cuerpo.querySelectorAll('.puntitos-carrusel i').forEach((p) => p.classList.toggle('activo', Number(p.dataset.s) === sentidoElegido));
  cuerpo.querySelectorAll('.flecha-carrusel').forEach((b) => {
    const primero = sentidoElegido === -1;
    const ultimo = sentidoElegido === l.sentidos.length - 1;
    b.disabled = Number(b.dataset.paso) < 0 ? primero : ultimo;
  });
  if (sentidoElegido === -1) {
    contenido.innerHTML = '<h3 class="titulo-opciones">Ómnibus en vivo</h3><ul class="buses-linea" id="busesLinea"></ul>';
    pintarListaDeBuses(busesDeLaLinea);
    return;
  }
  // Las paradas del recorrido elegido, en el orden del más largo de ese sentido
  const sentido = l.sentidos[sentidoElegido];
  const recorrido = sentido.recorridos.reduce((a, b) => (b.paradas.length > a.paradas.length ? b : a));
  contenido.innerHTML = `<h3 class="titulo-opciones">Paradas → ${esc(sentido.destino)}</h3>` +
    `<ol class="paradas-linea" style="--color-linea:${l.color}">${recorrido.paradas.map((p) =>
      `<li><button class="fila-parada-linea" data-id="${p.id}" data-lon="${p.lon}" data-lat="${p.lat}">` +
      `<span class="bolita" style="border-color:${l.color}"></span>${esc(p.nombre)}</button></li>`).join('')}</ol>`;
  contenido.querySelectorAll('.fila-parada-linea').forEach((b) => b.onclick = () => {
    elegirEnMapa(Number(b.dataset.id));
    mapa.flyTo({ center: [Number(b.dataset.lon), Number(b.dataset.lat)], zoom: Math.max(mapa.getZoom(), 16) });
  });
}

// Los ómnibus en vivo de la línea, agrupados por a dónde van; tocar uno lo muestra en el mapa con su globito
function pintarListaDeBuses(lista) {
  const ul = document.querySelector('#busesLinea');
  if (!ul || !lineaAbierta) return;
  if (!lista.length) {
    ul.innerHTML = `<li class="provisorio">${busesLlegaron ? 'Ahora no hay ómnibus de esta línea andando (o la Intendencia no los está informando).' : 'Buscando ómnibus…'}</li>`;
    return;
  }
  const ordenados = [...lista].sort((a, b) => (a.destino || '').localeCompare(b.destino || '') || (a.coche ?? 0) - (b.coche ?? 0));
  ul.innerHTML = ordenados.map((b) =>
    `<li><button class="fila-bus" data-id="${b.id ?? ''}">${chapa(b)}<span><b>→ ${esc(b.destino || 'Sin destino')}</b>` +
    `<small>${esc([b.coche ? `Coche ${b.coche}` : null, b.empresa].filter(Boolean).join(' · '))}</small></span></button></li>`).join('');
  ul.querySelectorAll('.fila-bus').forEach((boton) => boton.onclick = () => {
    const b = busesDeLaLinea.find((x) => String(x.id) === boton.dataset.id);
    if (b) verBus(b);
  });
}

// ---------- En el mapa ----------
function geojsonLinea() {
  const features = [];
  const l = lineaAbierta;
  if (!l) return { type: 'FeatureCollection', features };
  const sentidos = sentidoElegido === -1 ? l.sentidos : [l.sentidos[sentidoElegido]];
  const yaPuestas = new Set();
  const color = colorEnMapa(l.color, oscuro);
  for (const s of sentidos) {
    for (const r of s.recorridos) {
      features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: r.puntos }, properties: { color, borde: bordeDeLinea(l.color, oscuro) } });
      for (const p of r.paradas) {
        if (yaPuestas.has(p.id)) continue;
        yaPuestas.add(p.id);
        // Del color de la línea, como las paradas del medio de la app (y de cerca, el poste con el cartel de ese color)
        const parada = paradaEspecial(p.lon, p.lat, color);
        parada.properties.id = p.id;
        features.push(parada);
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
  // Flechitas de sentido sobre el recorrido y sus paradas del color de la línea (como la app)
  agregarFlechas('linea-flechas', 'linea', ['==', ['geometry-type'], 'LineString']);
  agregarParadasEspeciales('linea-paradas', 'linea', ZOOM_DETALLE_LINEA);
  // Al cambiar claro/oscuro las capas vuelven a nacer visibles: con una línea abierta, se esconden otra vez las demás
  if (lineaAbierta) dibujarLinea();
}
alCargarEstilo(agregarCapasLinea);

function dibujarLinea(encuadrar = false) {
  const fuente = mapa.getSource('linea');
  const datos = geojsonLinea();
  if (fuente) fuente.setData(datos);
  // Mientras se ve una línea, el viaje se esconde (y vuelve al cerrarla)
  // Y las demás paradas también: solo se ven las de la línea (como la app; pedido del usuario 2026-12-06)
  for (const capa of ['viaje-otras-borde', 'viaje-otras', 'viaje-venida', 'viaje-caminata', 'viaje-borde', 'viaje-omnibus', 'viaje-puntos', 'viaje-flechas',
    'viaje-paradas-circulo', 'viaje-paradas-poste']) {
    if (mapa.getLayer(capa)) mapa.setLayoutProperty(capa, 'visibility', lineaAbierta ? 'none' : 'visible');
  }
  ocultarParadas('linea', !!lineaAbierta);
  // Cómo se llaman sus puntas
  const l = lineaAbierta;
  const puntas = l ? puntasDeLinea(sentidoElegido === -1 ? l.sentidos : [l.sentidos[sentidoElegido]], l.sentidos) : null;
  ponerCarteles('linea', puntas);
  if (!encuadrar || !datos.features.length) return;
  const todos = datos.features.flatMap((f) => (f.geometry.type === 'Point' ? [f.geometry.coordinates] : f.geometry.coordinates));
  const caja = todos.reduce((b, p) => [[Math.min(b[0][0], p[0]), Math.min(b[0][1], p[1])], [Math.max(b[1][0], p[0]), Math.max(b[1][1], p[1])]],
    [[todos[0][0], todos[0][1]], [todos[0][0], todos[0][1]]]);
  mapa.fitBounds(caja, { padding: margenesConPuntas(caja, puntas), maxZoom: ZOOM_MAXIMO_LINEA, duration: 600 });
}

// Los nombres de las puntas tienen que leerse enteros: ni cortados por el borde ni debajo del panel o del botón de ubicación
const ZOOM_MAXIMO_LINEA = 15;
function margenesConPuntas(caja, puntas) {
  const margenes = margenesMapa();
  const panel = $('#panel').getBoundingClientRect();
  const celular = innerWidth <= 760;
  const c = document.createElement('canvas').getContext('2d');
  c.font = LETRA_CARTEL;
  return margenesParaCarteles({
    caja, margenes, zoomMaximo: ZOOM_MAXIMO_LINEA, ancho: innerWidth, alto: innerHeight,
    carteles: puntas.map((p) => ({ punto: p.punto, ancho: anchoDeCartel(c, p.texto) })),
    zona: {
      left: celular ? 0 : panel.right, right: innerWidth,
      top: document.querySelector('header').getBoundingClientRect().bottom, bottom: celular ? panel.top : innerHeight,
    },
    tapados: [...document.querySelectorAll('#centrar, .maplibregl-ctrl-attrib')].map((e) => e.getBoundingClientRect()),
  });
}

// #linea=100 abre esa línea (para probar sin tocar)
const m = /linea=([^&]+)/.exec(location.hash);
if (m) {
  document.querySelector('.pestana[data-pestana="lineas"]').click();
  // «+» es un espacio (así lo manda el redirect de /linea?l=124 SD de vercel.json)
  cuandoEsteListo().then(() => abrirLinea(decodeURIComponent(m[1].replace(/\+/g, ' '))));
}

// Tocar un ómnibus en el mapa o una línea en la tarjeta de una parada: esa línea entera
document.addEventListener('ver-linea', (e) => abrirLinea(e.detail));
