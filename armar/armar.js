// Armá tu viaje (local): la página con el mapa de la app y el panel.
import { pedir, cuandoEsteListo, estadoMotor } from './trabajador.js';
import { BASE_MOTOR } from './donde.js';
import { grisDeLinea, gradosDelDibujo, verticesDeLaPunta, LARGO_PUNTA, ZOOM_DETALLE_LINEA } from './carteles.js';

// Para la tarea siguiente expone: `mapa`, `mostrarEnPanel(html, alVolver)`, `volverDelPanel()` y #contenido-panel.

const $ = (s) => document.querySelector(s);
const TRES_CRUCES = [-56.1664, -34.8937];

// ---------- Panel: pestañas y vista extra ----------
function mostrarVista(id) {
  document.querySelectorAll('.vista').forEach((v) => v.classList.toggle('activa', v.id === id));
  $('#contenido-panel').scrollTop = 0;
}
let pestanaActual = 'vista-viaje';
let alVolverPanel = null;

document.querySelectorAll('.pestana').forEach((p) => p.onclick = () => {
  document.querySelectorAll('.pestana').forEach((x) => x.classList.toggle('activa', x === p));
  pestanaActual = p.dataset.pestana === 'viaje' ? 'vista-viaje' : 'vista-lineas';
  const anterior = alVolverPanel;
  alVolverPanel = null;
  $('#vista-extra').innerHTML = '';
  if (anterior) anterior(true);
  mostrarVista(pestanaActual);
});

// Muestra `html` en el panel con una flecha para volver; `alVolver(reemplazado)` se llama cuando se va: con ← o
// tocando el mapa (false), o porque otra cosa ocupó su lugar o se cambió de pestaña (true: no mover el mapa).
function mostrarEnPanel(html, alVolver) {
  // Lo que estaba en el panel se va: que limpie lo suyo (por ejemplo, la línea dibujada en el mapa)
  const anterior = alVolverPanel;
  alVolverPanel = null;
  if (anterior) anterior(true);
  alVolverPanel = alVolver || null;
  const extra = $('#vista-extra');
  extra.innerHTML = `<button class="volver" id="volver-panel" aria-label="Volver">←</button><div id="cuerpo-panel">${html}</div>`;
  $('#volver-panel').onclick = volverDelPanel;
  mostrarVista('vista-extra');
}
function volverDelPanel() {
  const cb = alVolverPanel;
  alVolverPanel = null;
  $('#vista-extra').innerHTML = '';
  mostrarVista(pestanaActual);
  if (cb) cb(false);
}

// ---------- Celular: la hoja sube y baja ----------
$('#manija').onclick = () => {
  $('#panel').classList.toggle('entera');
  document.body.classList.toggle('hoja-entera');
};

// ---------- Tema claro / oscuro ----------
// El mismo que la página: el elegido con el botón sol/luna (localStorage «tema», ya puesto por /js/tema-inicio.js en
// data-theme) o, si no se eligió, el del celular
const temaElegido = document.documentElement.getAttribute('data-theme');
let oscuro = temaElegido ? temaElegido === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
// La barra del navegador, del color del panel (esta página va con sus propios colores: data-fijo en el meta)
function pintarBarraDelNavegador() {
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', oscuro ? '#0D0D0E' : '#FFFFFF');
}
pintarBarraDelNavegador();

// ---------- El mapa, con el estilo de la app ----------
async function cargarEstilo(esOscuro) {
  const base = `${BASE_MOTOR}mapa/`;
  const texto = await (await fetch(`${base}estilo_${esOscuro ? 'oscuro' : 'claro'}.json`)).text();
  return JSON.parse(texto.replaceAll('asset://mapa/', base));
}

let estiloInicial;
try {
  estiloInicial = await cargarEstilo(oscuro);
} catch (e) {
  console.error('No se pudo cargar el estilo del mapa', e);
}

const mapa = new maplibregl.Map({
  container: 'mapa',
  style: estiloInicial || { version: 8, sources: {}, layers: [] },
  center: TRES_CRUCES,
  zoom: 14,
  attributionControl: { compact: true },
});

// Cosas que hay que volver a agregar al mapa cada vez que se carga un estilo (setStyle borra fuentes y capas).
const alCargarEstiloFns = [];
let estiloCargado = false;
function alCargarEstilo(fn) {
  alCargarEstiloFns.push(fn);
  if (estiloCargado) fn();
}
mapa.on('style.load', () => {
  estiloCargado = true;
  alCargarEstiloFns.forEach((fn) => fn());
  // Los ómnibus en vivo, arriba de las capas que se agregaron después (viaje, línea)
  busesArriba();
});

let pedidoDeTema = 0;
$('#botonTema').onclick = async () => {
  const nuevoOscuro = !oscuro;
  const miPedido = ++pedidoDeTema;
  let estilo;
  try {
    estilo = await cargarEstilo(nuevoOscuro);
  } catch (e) {
    console.error('No se pudo cargar el estilo del mapa', e);
    return;
  }
  if (miPedido !== pedidoDeTema) return; // llegó un pedido más nuevo
  oscuro = nuevoOscuro;
  document.documentElement.setAttribute('data-theme', oscuro ? 'dark' : 'light');
  try { localStorage.setItem('tema', oscuro ? 'dark' : 'light'); } catch (e) { /* sin guardar: vale esta visita */ }
  pintarBarraDelNavegador();
  $('#botonTema').setAttribute('aria-label', oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
  estiloCargado = false;
  mapa.setStyle(estilo, { diff: false }); // sin diff: así siempre se dispara 'style.load'
};

// ---------- Centrar en mi ubicación (punto azul) ----------
let puntoAzul = null;
function ponerPuntoAzul(lngLat) {
  if (!puntoAzul) {
    const el = document.createElement('div');
    el.className = 'punto-ubicacion';
    puntoAzul = new maplibregl.Marker({ element: el }).setLngLat(lngLat).addTo(mapa);
  } else {
    puntoAzul.setLngLat(lngLat);
  }
}

// Tu ubicación como [lon, lat] (y pone el punto azul). Si falla, avisa por qué y devuelve null.
function obtenerUbicacion() {
  return new Promise((resolver) => {
    if (!navigator.geolocation || !window.isSecureContext) {
      avisar('Este navegador no deja usar la ubicación en esta página.');
      resolver(null);
      return;
    }
    const ubicar = (pos) => {
      const lngLat = [pos.coords.longitude, pos.coords.latitude];
      ponerPuntoAzul(lngLat);
      resolver(lngLat);
    };
    const fallar = (err) => {
      if (err.code === 1) avisar('Le diste que no al permiso de ubicación. Podés activarlo tocando el candadito al lado de la dirección.');
      else if (err.code === 2) avisar('Activá la ubicación del celular y probá de nuevo.');
      else avisar('No se pudo encontrar tu ubicación. Probá de nuevo.');
      resolver(null);
    };
    // Primero la precisa; si no llega a tiempo, la aproximada (como la app)
    navigator.geolocation.getCurrentPosition(ubicar, (err) => {
      if (err.code === 1) return fallar(err);
      navigator.geolocation.getCurrentPosition(ubicar, fallar, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
    }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 });
  });
}

$('#centrar').onclick = async () => {
  const lngLat = await obtenerUbicacion();
  if (lngLat) mapa.flyTo({ center: lngLat, zoom: 16 });
};

// Cartelito corto arriba del mapa
let temporizadorAviso = null;
function avisar(texto) {
  let el = document.getElementById('aviso-flotante');
  if (!el) {
    el = document.createElement('div');
    el.id = 'aviso-flotante';
    el.className = 'aviso-flotante';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = texto;
  el.classList.add('visible');
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => el.classList.remove('visible'), 5000);
}

// ---------- Horarios: el motor compilado corre en el navegador ----------
const MSG_CARGANDO = 'Cargando horarios… (unos segundos, la primera vez)';
const MSG_ERROR = 'No se pudieron cargar los horarios. Probá recargar la página.';
const URL_PARADAS = `${BASE_MOTOR}datos/paradas.geojson`;

// Lo último que calculó el motor para la parada abierta: {id, aviso, filas} (null = todavía nada)
let proximos = null;
const paradasPorId = new Map();
let paradaAbierta = null; // id de la parada cuya tarjeta está en el panel
let paradaElegida = null; // id resaltada en el mapa


// Las paradas: una sola bajada, para el mapa y para los nombres (los horarios los calcula el motor por detrás)
let datosParadas = null;
async function cargarParadas() {
  try {
    const r = await fetch(URL_PARADAS);
    if (!r.ok) throw new Error(`paradas: HTTP ${r.status}`);
    datosParadas = await r.json();
    for (const f of datosParadas.features) {
      const p = f.properties;
      paradasPorId.set(Number(p.id), { calle: p.calle || '', esquina: p.esquina || '', coords: f.geometry.coordinates });
    }
    const fuente = mapa.getSource('paradas');
    if (fuente) fuente.setData(datosParadas);
  } catch (e) {
    console.error('No se pudieron cargar las paradas', e);
  }
  if (paradaAbierta !== null) refrescarTarjeta();
  abrirDesdeHash();
}

// Hora de Montevideo, sin importar la zona horaria del navegador.
function ahoraEnMontevideo() {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Montevideo', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date());
  const v = (t) => Number(partes.find((p) => p.type === t).value);
  return { anio: v('year'), mes: v('month'), dia: v('day'), minutoDelDia: (v('hour') % 24) * 60 + v('minute') };
}

// ---------- Paradas en el mapa ----------
function agregarParadas() {
  mapa.addSource('paradas', { type: 'geojson', data: datosParadas ?? { type: 'FeatureCollection', features: [] } });
  const elegida = ['==', ['get', 'id'], paradaElegida === null ? -1 : paradaElegida];
  // De lejos, circulitos blancos con borde gris; desde el zoom 16, postes (como la app)
  mapa.addLayer({
    id: 'paradas', type: 'circle', source: 'paradas', minzoom: 14, maxzoom: ZOOM_POSTE,
    paint: {
      'circle-color': '#ffffff',
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 2.5, 15, 3.5, 16, 5, 18, 8],
      'circle-stroke-color': GRIS_BORDE_PARADA,
      'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 14, 1, 16, 1.5],
    },
  });
  const tamanoPoste = ['interpolate', ['linear'], ['zoom'], ZOOM_POSTE, 1, 18, 1.35];
  mapa.addLayer({
    id: 'paradas-poste', type: 'symbol', source: 'paradas', minzoom: ZOOM_POSTE, filter: ['!', elegida],
    layout: {
      'icon-image': iconoPoste(), 'icon-anchor': 'bottom', 'icon-offset': CORRIMIENTO_POSTE, 'icon-size': tamanoPoste,
      'icon-allow-overlap': true, 'icon-ignore-placement': true,
    },
  });
  // La elegida: círculo verde de lejos, poste con el cartel verde de cerca (se ve aunque las demás estén escondidas)
  mapa.addLayer({
    id: 'parada-elegida', type: 'circle', source: 'paradas', maxzoom: ZOOM_POSTE, filter: elegida,
    paint: {
      'circle-color': '#24DBAA', 'circle-radius': 9,
      'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2,
    },
  });
  mapa.addLayer({
    id: 'parada-elegida-poste', type: 'symbol', source: 'paradas', minzoom: ZOOM_POSTE, filter: elegida,
    layout: {
      'icon-image': iconoPoste('', '', true), 'icon-anchor': 'bottom', 'icon-offset': CORRIMIENTO_POSTE, 'icon-size': tamanoPoste,
      'icon-allow-overlap': true, 'icon-ignore-placement': true,
    },
  });
  ocultarParadas(null, false); // al cambiar claro/oscuro las capas nacen visibles: se vuelven a esconder si hace falta
}
alCargarEstilo(agregarParadas);

function elegirEnMapa(id) {
  paradaElegida = id;
  const es = ['==', ['get', 'id'], id === null ? -1 : id];
  if (mapa.getLayer('parada-elegida')) mapa.setFilter('parada-elegida', es);
  if (mapa.getLayer('parada-elegida-poste')) mapa.setFilter('parada-elegida-poste', es);
  if (mapa.getLayer('paradas-poste')) mapa.setFilter('paradas-poste', ['!', es]);
}

mapa.on('click', (e) => {
  const { x, y } = e.point;
  // Un ómnibus en vivo: su globito (como la app); otro toque en el mapa lo cierra
  const capas = CAPAS_BUSES.filter((c) => mapa.getLayer(c));
  const bus = capas.length ? mapa.queryRenderedFeatures([[x - 12, y - 10], [x + 12, y + 10]], { layers: capas }) : [];
  if (bus.length) {
    abrirGlobito(bus[0].properties.clave, e.lngLat);
    return;
  }
  if (globito) { cerrarGlobito(); return; }
  // El número de otra opción de viaje: esa pasa a ser la de color (lo atiende viaje.js)
  const cartel = mapa.getLayer('carteles') ? mapa.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], { layers: ['carteles'] })
    .find((f) => f.properties.opcion !== undefined) : null;
  if (cartel) { document.dispatchEvent(new CustomEvent('opcion-del-mapa', { detail: cartel.properties.opcion })); return; }
  // Las paradas (con una línea abierta, solo se ven las suyas)
  const capasParadas = ['paradas', 'paradas-poste', 'parada-elegida', 'parada-elegida-poste', 'linea-paradas-circulo',
    'linea-paradas-poste', 'viaje-paradas-circulo', 'viaje-paradas-poste'].filter((c) => mapa.getLayer(c) && mapa.getLayoutProperty(c, 'visibility') !== 'none');
  const hit = capasParadas.length
    ? mapa.queryRenderedFeatures([[x - 14, y - 14], [x + 14, y + 14]], { layers: capasParadas })
    : [];
  if (hit.length) {
    // la más cercana al toque
    const dist = (f) => {
      const p = mapa.project(f.geometry.coordinates);
      return (p.x - x) ** 2 + (p.y - y) ** 2;
    };
    const cerca = hit.reduce((a, b) => (dist(b) < dist(a) ? b : a));
    abrirParada(Number(cerca.properties.id));
  } else if (paradaAbierta !== null) {
    volverDelPanel(); // tocar el mapa vuelve al panel anterior
  }
});
for (const capa of ['paradas', 'paradas-poste', 'linea-paradas-circulo', 'linea-paradas-poste', 'viaje-paradas-circulo', 'viaje-paradas-poste']) {
  mapa.on('mousemove', capa, () => { mapa.getCanvas().style.cursor = 'pointer'; });
  mapa.on('mouseleave', capa, () => { mapa.getCanvas().style.cursor = ''; });
}

// ---------- Tarjeta de parada ----------
function esc(t) {
  return String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const COLOR_EMPRESA = {
  CUTCSA: ['#1E5BB8', '#fff'], UCOT: ['#F2B705', '#111'], COETC: ['#D32F2F', '#fff'], COME: ['#EF6C00', '#fff'],
  COPSA: ['#7A1F2B', '#fff'], CASANOVA: ['#4FB3E8', '#111'], CITA: ['#D4A017', '#111'], TALA: ['#6D6D6D', '#fff'],
  OTRA: ['#78909C', '#fff'],
};
function chapa(linea, empresa) {
  const [fondo, letra] = COLOR_EMPRESA[empresa] || COLOR_EMPRESA.OTRA;
  return `<span class="chapa" style="background:${fondo};color:${letra}">${esc(linea)}</span>`;
}
function nombreDeParada(id) {
  const p = paradasPorId.get(id);
  if (!p) return 'Parada';
  return p.esquina ? `${p.calle} esq. ${p.esquina}` : p.calle;
}

function htmlTarjeta(id) {
  let cuerpo;
  if (estadoMotor() === 'error') {
    cuerpo = `<p class="provisorio">${MSG_ERROR}</p>`;
  } else if (!proximos || proximos.id !== id) {
    cuerpo = `<p class="provisorio">${MSG_CARGANDO}</p>`;
  } else {
    const { aviso, filas } = proximos;
    const vivo = enVivoParada.id === id ? enVivoParada.porGrupo : new Map();
    cuerpo = (aviso ? `<p class="aviso-dia">${esc(aviso)}</p>` : '') +
      // Lo que pasa pronto primero, con el dato en vivo si lo hay (como la app)
      (filas.length ? [...filas].map((f) => ({ f, m: vivo.get(`${f.linea}|${f.destino}`)?.minutos ?? f.minutos }))
        .sort((a, b) => a.m - b.m).map(({ f }) => f).map((f) => {
        const otras = f.horas.slice(1).join(' · ');
        // En vivo (etapa 4): si hay un ómnibus de esta línea y destino en camino, manda su dato (como la app)
        const v = vivo.get(`${f.linea}|${f.destino}`);
        const minutos = v
          ? `<b class="minutos en-vivo">${v.minutos === 0 ? 'llegando' : `${v.minutos} min`}</b> <span class="etiqueta-vivo"><i></i>en vivo</span>`
          : `<b class="minutos">${f.minutos === 0 ? 'ahora' : `${f.minutos} min`}</b>${otras ? ` <small>· ${esc(otras)}</small>` : ''}`;
        return `<div class="fila-proximo" data-ver-linea="${esc(f.linea)}" title="Ver la línea ${esc(f.linea)} entera">${chapa(f.linea, f.empresa)}<div class="datos">` +
          `<div>${minutos}</div>` +
          `<small>${esc(f.destino)}</small>` +
          (f.suburbana ? '<small class="sub">según horario del Ministerio</small>' : '') +
          '</div></div>';
      }).join('') : '<p class="provisorio">No hay ómnibus en las próximas 2 horas</p>') +
      `<p class="pie-tarjeta">Horarios teóricos de la Intendencia${vivo.size ? '; «en vivo»: dónde está el ómnibus ahora' : ''}</p>`;
  }
  const p = paradasPorId.get(id);
  // «¿Cómo llego acá?» lo atiende viaje.js (pone esta parada en «Hasta» y busca)
  const irAca = p ? `<button class="ir-aca" data-lon="${p.coords[0]}" data-lat="${p.coords[1]}" data-nombre="${esc(nombreDeParada(id))}">¿Cómo llego acá?</button>` : '';
  return `<h2 class="titulo-parada">${esc(nombreDeParada(id))}</h2><div class="numero-parada">Parada Nº ${esc(id)}</div>${irAca}${cuerpo}`;
}

// ---------- En vivo (etapa 4) ----------
// Lo último que llegó para la parada abierta: «línea|destino» → {minutos, coche…}
let enVivoParada = { id: null, porGrupo: new Map() };
function ponerEnVivoParada(id, lista) {
  if (id !== paradaAbierta) return;
  enVivoParada = { id, porGrupo: new Map(lista.map((l) => [`${l.linea}|${l.destino}`, l])) };
  pintarTarjeta();
}

// Ómnibus en vivo en el mapa: cada parte de la página (parada, línea, viaje) pone los suyos y se ven todos juntos
const busesPorDueno = new Map();
// Con una línea abierta se ven solo sus ómnibus; con un viaje en el mapa, solo el que te sirve (como la app). Si no,
// los de la parada abierta y los de cerca
const soloDe = new Set();
function soloLosDe(dueno, si) {
  if (si) soloDe.add(dueno); else soloDe.delete(dueno);
  ponerBuses(dueno, busesPorDueno.get(dueno) || []);
}
// ---------- Cómo se mueven (MovimientoOmnibus.kt de la app) ----------
// Cada ómnibus se desliza por la calle desde donde se lo ve hasta su lugar nuevo, en vez de saltar: solo el DIBUJO, por
// el camino que da el motor (sobre su recorrido). Dura un poco más que lo que tarda el dato siguiente, como en la app
const DESLIZAR_MS = { cerca: 16500, linea: 11500, parada: 11500, plan: 8000 };

// ---------- Ajustes del mapa (como la sección «Mapa» de Ajustes de la app; pedido del usuario 2026-12-06) ----------
// Se guardan en este navegador. «En vivo» viene prendido, como en la app; «en movimiento» viene APAGADO en la web
// (decisión del usuario 2026-12-06: con muchos ómnibus deslizándose se pisaban y titilaban; quien quiera lo prende)
function leerAjuste(clave, porDefecto) {
  try {
    const v = localStorage.getItem(clave);
    return v === null ? porDefecto : v !== 'no';
  } catch (e) { return porDefecto; }
}
const ajustes = { omnibusCerca: leerAjuste('omnibusCerca', true), omnibusEnMovimiento: leerAjuste('omnibusEnMovimiento', false) };
{
  const boton = $('#botonAjustes');
  const menu = $('#menuAjustes');
  const abrir = (si) => { menu.hidden = !si; boton.setAttribute('aria-expanded', String(si)); };
  boton.onclick = (e) => { e.stopPropagation(); abrir(menu.hidden); };
  document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) abrir(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') abrir(false); });
  for (const [id, clave] of [['#ajusteOmnibusCerca', 'omnibusCerca'], ['#ajusteOmnibusMovimiento', 'omnibusEnMovimiento']]) {
    const casilla = $(id);
    casilla.checked = ajustes[clave];
    casilla.onchange = () => {
      ajustes[clave] = casilla.checked;
      try { localStorage.setItem(clave, casilla.checked ? 'si' : 'no'); } catch (e) { /* vale esta visita */ }
      // Sin movimiento: los que se estaban deslizando quedan donde están de verdad
      if (clave === 'omnibusEnMovimiento' && !casilla.checked) { tramos.clear(); dibujarBuses(performance.now()); }
      document.dispatchEvent(new CustomEvent('ajustes-del-mapa'));
    };
  }
}
// Las capas de los ómnibus (de abajo hacia arriba) y desde qué zoom los de la zona llevan su rumbo
const CAPAS_BUSES = ['buses-flecha', 'buses-lejos', 'buses-cerca', 'buses'];
const ZOOM_TEXTO_CERCA = 14;
// Los nombres de las puntas de una línea abierta van arriba de los ómnibus; el número de las otras opciones, debajo
function busesArriba() {
  const orden = cartelesPorDueno.has('linea') ? [...CAPAS_BUSES, 'carteles'] : ['carteles', ...CAPAS_BUSES];
  orden.forEach((c) => { if (mapa.getLayer(c)) mapa.moveLayer(c); });
}
const tramos = new Map(); // número del ómnibus → { camino, metros, inicio, duracion }
function metrosEntre(a, b) {
  const x = (b[0] - a[0]) * 111320 * Math.cos((a[1] * Math.PI) / 180);
  const y = (b[1] - a[1]) * 110540;
  return Math.hypot(x, y);
}
function puntoDelTramo(t, ahora) {
  const fin = t.camino[t.camino.length - 1];
  const avance = (ahora - t.inicio) / t.duracion;
  if (t.camino.length < 2 || avance >= 1) return fin;
  const buscado = t.metros[t.metros.length - 1] * Math.max(0, avance);
  const i = t.metros.findIndex((m) => m >= buscado);
  if (i <= 0) return i === 0 ? t.camino[0] : fin;
  const largo = t.metros[i] - t.metros[i - 1];
  const f = largo === 0 ? 1 : (buscado - t.metros[i - 1]) / largo;
  const a = t.camino[i - 1];
  const b = t.camino[i];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}
function nuevoTramo(b, duracion, ahora) {
  const destino = [b.lon, b.lat];
  const antes = tramos.get(b.id);
  if (antes) {
    const fin = antes.camino[antes.camino.length - 1];
    // No se movió: sigue con lo que estaba haciendo
    if (fin[0] === destino[0] && fin[1] === destino[1]) return;
  }
  // Con camino, desde donde se lo ve ahora (si todavía iba deslizándose, desde ahí) por la calle hasta su lugar
  let camino = [destino];
  if (antes && b.camino && b.camino.length > 1 && duracion > 0) {
    camino = [puntoDelTramo(antes, ahora), ...b.camino.slice(1)];
  }
  const metros = [0];
  for (let i = 1; i < camino.length; i++) metros.push(metros[i - 1] + metrosEntre(camino[i - 1], camino[i]));
  tramos.set(b.id, { camino, metros, inicio: ahora, duracion });
}

// El texto de cada ómnibus: el rumbo de los cerca, en letra chica debajo; el de la línea entera, al costado; los
// minutos debajo (ver BusEnMapa en la app). Lo pone quien manda los ómnibus (texto, chico, alLado)
function textoCorto(texto, maximo = 20) {
  return !texto || texto.length <= maximo ? texto || '' : `${texto.slice(0, maximo - 1).trimEnd()}…`;
}
const textoMinutosBus = (minutos) => (minutos <= 0 ? 'ya llega' : `${minutos} min`);

// ---------- El globito de un ómnibus (GlobitoCoche.kt de la app) ----------
// Al tocarlo aparece encima con todo lo que se sabe del coche y «Ver la línea entera». Se cierra tocando el mapa o
// moviéndolo; su chapita queda con borde verde mientras está abierto
const busesPorClave = new Map();
let globito = null;
let claveElegida = null;
const ICONOS_COCHE = {
  accesible: '<circle cx="11" cy="4.2" r="1.6"/><path d="M11 7.5V13H16L18 18.5M11 10H15"/><path d="M8 11.3A5 5 0 1 0 14.6 18"/>',
  aire: '<path d="M12 3V21M4.2 7.5L19.8 16.5M4.2 16.5L19.8 7.5M9.6 4.4L12 6.4L14.4 4.4M9.6 19.6L12 17.6L14.4 19.6M4.5 10.6L7.4 9.6L6.9 6.6M17.1 17.4L16.6 14.4L19.5 13.4M4.5 13.4L7.4 14.4L6.9 17.4M17.1 6.6L16.6 9.6L19.5 10.6"/>',
  rayo: '<path d="M13 3L5 13.5H11L10 21L18 10.5H12L13 3Z"/>',
};
const pildoraCoche = (texto, icono) =>
  `<span class="pildora-coche"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONOS_COCHE[icono]}</svg>${esc(texto)}</span>`;

function abrirGlobito(clave, lngLat) {
  const b = busesPorClave.get(clave);
  if (!b) return;
  cerrarGlobito();
  claveElegida = clave;
  const partes = [b.coche ? `Coche ${b.coche}` : null, b.empresa].filter(Boolean);
  const pildoras = [
    b.acceso ? pildoraCoche(b.acceso, 'accesible') : '',
    b.aire ? pildoraCoche('Aire', 'aire') : '',
    b.electrico ? pildoraCoche('Eléctrico', 'rayo') : '',
  ].join('');
  const html = '<div class="globito-coche">' +
    `<div class="globito-titulo"><span class="chapa" style="background:${esc(b.color)};color:${esc(b.colorTexto)}">${esc(b.linea)}</span>` +
    `${b.rumbo ? `<b>${esc(b.rumbo)}</b>` : ''}</div>` +
    (partes.length ? `<p class="globito-coche-datos">${esc(partes.join(' · '))}</p>` : '') +
    (pildoras ? `<div class="pildoras-coche">${pildoras}</div>`
      : b.sinDatosCoche ? '<p class="globito-sin-datos">La Intendencia no informa cómo es este coche</p>' : '') +
    `<button class="boton-texto" data-globito-linea="${esc(b.linea)}">Ver la línea entera</button></div>`;
  globito = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 16, maxWidth: '300px', className: 'globito' })
    .setLngLat(lngLat).setHTML(html).addTo(mapa);
  globito.getElement().querySelector('[data-globito-linea]').onclick = (ev) => {
    const linea = ev.currentTarget.dataset.globitoLinea;
    cerrarGlobito();
    document.dispatchEvent(new CustomEvent('ver-linea', { detail: linea }));
  };
  dibujarBuses(performance.now());
}
// Un ómnibus de una lista (la de la línea entera): el mapa va hasta él y abre su globito
function verBus(b) {
  const clave = String(b.id ?? `${b.linea}|${b.coche ?? `${b.lon},${b.lat}`}`);
  cerrarGlobito();
  mapa.once('moveend', () => {
    // Donde se lo ve ahora (puede venir deslizándose)
    const t = b.id != null ? tramos.get(b.id) : null;
    abrirGlobito(clave, t ? puntoDelTramo(t, performance.now()) : [b.lon, b.lat]);
  });
  mapa.easeTo({ center: [b.lon, b.lat], zoom: Math.max(mapa.getZoom(), 15), duration: 700 });
}
function cerrarGlobito() {
  if (globito) { globito.remove(); globito = null; }
  if (claveElegida !== null) { claveElegida = null; dibujarBuses(performance.now()); }
}
// Moverlo con la mano lo cierra (no cuando la página mueve sola el mapa)
mapa.on('dragstart', cerrarGlobito);
mapa.on('zoomstart', (e) => { if (e.originalEvent) cerrarGlobito(); });

function geojsonBuses(ahora = performance.now()) {
  const vistos = new Set();
  const features = [];
  busesPorClave.clear();
  // Con una parada abierta (y sin línea ni viaje), solo los que pasan por ella, de lejos y de cerca (pedido del usuario
  // 2026-12-06)
  const manda = soloDe.has('linea') ? 'linea' : soloDe.has('plan') ? 'plan' : soloDe.has('parada') ? 'parada' : null;
  for (const [dueno, lista] of busesPorDueno) {
    // Los de la parada abierta se ven siempre (son los que la tarjeta dice que vienen)
    if (manda && dueno !== manda && dueno !== 'parada') continue;
    for (const b of lista) {
      const clave = b.id ?? `${b.linea}|${b.coche ?? `${b.lon},${b.lat}`}`;
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      const t = b.id != null ? tramos.get(b.id) : null;
      busesPorClave.set(String(clave), b);
      const elegido = String(clave) === claveElegida ? 1 : 0;
      const grados = gradosDelDibujo(b.grados);
      // Con la punta para el lado del texto, el texto se corre para no pisarla
      const aLaDerecha = grados !== '' && grados >= 45 && grados <= 135 ? 0.4 : 0;
      const paraAbajo = grados !== '' && grados >= 120 && grados <= 240 ? 0.4 : 0;
      features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: t ? puntoDelTramo(t, ahora) : [b.lon, b.lat] },
        properties: {
          linea: b.linea, clave: String(clave), elegido, cerca: !!b.cerca,
          icono: `chapa|${b.linea}|${b.color}|${b.colorTexto}|${b.gris ? 1 : 0}|${elegido}|${grados}`,
          // La línea entera de lejos: una flechita en vez de la chapita (salvo la del globito)
          flecha: `flecha-bus|${grados}|${oscuro ? 1 : 0}`, deLejosFlecha: dueno === 'linea' && !elegido,
          texto: b.texto || '', tamano: b.chico ? 11 : 13,
          // Si dos chapitas se pisan, gana siempre la misma (la del globito primero, después por número de ómnibus): si
          // no, ganaba la que llegaba primero y al actualizar se turnaban, apareciendo y desapareciendo (2026-12-06)
          orden: elegido ? -1 : (typeof b.id === 'number' ? b.id : 1e9),
          ancla: b.alLado ? 'left' : 'top',
          corrimiento: b.alLado ? [1.6 + b.linea.length * 0.32 + aLaDerecha, 0] : [0, 1.15 + paraAbajo],
        } });
    }
  }
  return { type: 'FeatureCollection', features };
}

let cuadro = null;
let ultimoCuadro = 0;
// Mientras alguno se desliza, se redibuja ~30 veces por segundo
// Mientras se mueve el mapa los ómnibus se quedan quietos: redibujarlos usa el mismo ayudante del mapa que arma las
// calles, y al moverlo con muchos ómnibus las calles nuevas tardaban (se veía negro y se trababa; 2026-12-06)
let mapaMoviendose = false;
mapa.on('movestart', () => { mapaMoviendose = true; });
mapa.on('moveend', () => {
  mapaMoviendose = false;
  if (!cuadro) cuadro = requestAnimationFrame(animar);
});

function animar() {
  cuadro = null;
  if (mapaMoviendose) return; // sigue al terminar de moverse (moveend)
  const ahora = performance.now();
  let moviendose = 0;
  for (const t of tramos.values()) if (t.camino.length > 1 && ahora - t.inicio < t.duracion) moviendose++;
  if (!moviendose) { dibujarBuses(ahora); return; }
  // Con pocos ómnibus, ~30 cuadros por segundo; con muchos, 10 (casi no se nota y el mapa queda libre). Y solo cuando el
  // mapa terminó de armar lo que estaba armando (calles nuevas, el recorrido de una línea, el cuadro anterior): si no,
  // los ómnibus le hacían hacer fila y al elegir una línea quedaba negro unos segundos (2026-12-06)
  if (ahora - ultimoCuadro >= (moviendose > 40 ? 100 : 33) && mapa.areTilesLoaded()) { ultimoCuadro = ahora; dibujarBuses(ahora); }
  cuadro = requestAnimationFrame(animar);
}
function dibujarBuses(ahora) {
  const fuente = mapa.getSource('buses');
  if (fuente) fuente.setData(geojsonBuses(ahora));
}

function ponerBuses(dueno, lista) {
  const ahora = performance.now();
  if (lista && lista.length) busesPorDueno.set(dueno, lista); else busesPorDueno.delete(dueno);
  // De lejos (muchos ómnibus y el movimiento casi no se nota) los de la zona saltan: así el celular no se cansa
  const deslizar = !ajustes.omnibusEnMovimiento || (dueno === 'cerca' && mapa.getZoom() < 13.5) ? 0 : (DESLIZAR_MS[dueno] ?? 8000);
  for (const b of lista || []) if (b.id != null) nuevoTramo(b, deslizar, ahora);
  // Los que ya no se ven en ningún lado se olvidan (al volver aparecen donde están)
  const enUso = new Set([...busesPorDueno.values()].flat().map((b) => b.id).filter((id) => id != null));
  for (const id of tramos.keys()) if (!enUso.has(id)) tramos.delete(id);
  dibujarBuses(ahora);
  // El del globito ya no se ve (se fue de la zona, se cerró la línea): el globito se cierra
  if (claveElegida !== null && !busesPorClave.has(claveElegida)) cerrarGlobito();
  if (!cuadro) cuadro = requestAnimationFrame(animar);
  // Siempre arriba de todo (las capas del viaje y de la línea se agregan después)
  busesArriba();
}
// Al dejar de ver la página, se olvida dónde iban (al volver aparecen donde están, sin deslizarse desde lejos)
document.addEventListener('visibilitychange', () => { if (document.hidden) tramos.clear(); });

// La chapita de cada ómnibus (iconoChapaBus de la app): un rectángulo redondeado del color de su empresa con el número
// de la línea, borde blanco, 22,4 de alto y al menos 1,7 veces más ancha, con una punta hacia donde va. Se dibuja cuando el mapa la pide
mapa.on('styleimagemissing', (e) => {
  if (!e.id.startsWith('chapa|')) return;
  const [, linea, color, colorTexto, gris, elegido, grados] = e.id.split('|');
  const d = Math.max(2, Math.ceil(window.devicePixelRatio || 1));
  // El del globito abierto, con un borde verde grueso alrededor (conBordeVerde de la app)
  const verde = elegido === '1' ? 3.5 * d : 0;
  const alto = 22.4 * d;
  const borde = 1.6 * d;
  const letra = `700 ${(linea.length >= 4 ? 13 : 15) * 0.8 * d}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const medir = document.createElement('canvas').getContext('2d');
  medir.font = letra;
  const ancho = Math.ceil(Math.max(alto * 1.7, medir.measureText(linea).width + 2 * borde + 14.4 * d));
  // Lugar para la punta, igual de los cuatro lados: así la chapita sigue centrada en el ómnibus
  const margen = grados ? Math.ceil((LARGO_PUNTA + 1.5) * d) : 0;
  const lienzo = document.createElement('canvas');
  const w = Math.ceil(ancho + 2 * verde);
  const h = Math.ceil(alto + 2 * verde);
  lienzo.width = w + 2 * margen;
  lienzo.height = h + 2 * margen;
  const c = lienzo.getContext('2d');
  c.translate(margen, margen);
  const radio = 8.8 * d;
  const redondeado = (x, y, an, al, r) => { c.beginPath(); c.roundRect(x, y, an, al, r); c.fill(); };
  if (grados) {
    c.fillStyle = c.strokeStyle = verde ? '#49DFB7' : '#ffffff';
    c.lineJoin = 'round'; c.lineWidth = 1.2 * d;
    c.beginPath();
    verticesDeLaPunta(w / 2 / d, h / 2 / d, (radio + verde) / d, Number(grados))
      .forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](w / 2 + x * d, h / 2 + y * d));
    c.closePath(); c.fill(); c.stroke();
  }
  if (verde) {
    c.fillStyle = '#49DFB7';
    redondeado(0, 0, w, h, radio + verde);
  }
  c.fillStyle = '#ffffff';
  redondeado(verde, verde, w - 2 * verde, h - 2 * verde, radio);
  c.fillStyle = gris === '1' ? '#9E9E9E' : color;
  redondeado(verde + borde, verde + borde, w - 2 * (verde + borde), h - 2 * (verde + borde), radio - borde);
  c.fillStyle = gris === '1' ? '#ffffff' : colorTexto;
  c.font = letra;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(linea, w / 2, h / 2 + 0.5 * d);
  if (!mapa.hasImage(e.id)) mapa.addImage(e.id, c.getImageData(0, 0, lienzo.width, lienzo.height), { pixelRatio: d });
});

// ---------- Dibujos de la app: el poste de parada y la flechita de sentido (CapasMapa.kt) ----------
// «poste|cartel|borde|oscuro|elegida» (cartel y borde vacíos = la común: blanca con borde gris) y «flecha-sentido». En las
// medidas de la app (dp = px de la web): 22 × 30, el pie del poste en (5,5; 29)
const GRIS_BORDE_PARADA = '#546E7A';
const POSTE = { ancho: 22, alto: 30, x: 5.5, pie: 29 };
mapa.on('styleimagemissing', (e) => {
  const d = Math.max(2, Math.ceil(window.devicePixelRatio || 1));
  let lienzo;
  if (e.id === 'flecha-sentido') {
    // Una «>» blanca con borde negro, acostada: el mapa la gira para que apunte hacia donde sigue la línea
    const lado = 12;
    lienzo = document.createElement('canvas');
    lienzo.width = lienzo.height = lado * d;
    const c = lienzo.getContext('2d');
    c.scale(d, d);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const trazo = (color, ancho) => {
      c.strokeStyle = color; c.lineWidth = ancho;
      c.beginPath(); c.moveTo(lado * 0.32, lado * 0.2); c.lineTo(lado * 0.68, lado * 0.5); c.lineTo(lado * 0.32, lado * 0.8); c.stroke();
    };
    trazo('#000000', 2.6 + 2 * 1.2);
    trazo('#ffffff', 2.6);
  } else if (e.id.startsWith('flecha-bus|')) {
    // Un ómnibus de la línea entera visto de lejos: flechita hacia donde va (un puntito si no se sabe)
    const [, grados, oscuroTxt] = e.id.split('|');
    const lado = 22;
    lienzo = document.createElement('canvas');
    lienzo.width = lienzo.height = lado * d;
    const c = lienzo.getContext('2d');
    c.scale(d, d); c.translate(lado / 2, lado / 2); c.lineJoin = 'round';
    c.beginPath();
    if (grados === '') c.arc(0, 0, 4.5, 0, 2 * Math.PI);
    else {
      c.rotate((Number(grados) * Math.PI) / 180);
      c.moveTo(0, -6.5); c.lineTo(5.07, 5.53); c.lineTo(0, 2.93); c.lineTo(-5.07, 5.53); c.closePath();
    }
    const pintar = (color, grosor) => { c.fillStyle = c.strokeStyle = color; c.lineWidth = grosor; c.fill(); c.stroke(); };
    pintar(oscuroTxt === '1' ? '#0C0C0C' : '#FFFFFF', 4.5);
    pintar(oscuroTxt === '1' ? '#FFFFFF' : '#1A1A1A', 1);
  } else if (e.id.startsWith('cartel|')) {
    // Una píldora blanca o negra según el tema, con borde gris
    const oscuroCartel = e.id[7] === '1';
    const texto = e.id.slice(9);
    lienzo = document.createElement('canvas');
    const c = lienzo.getContext('2d');
    c.font = LETRA_CARTEL;
    const an = anchoDeCartel(c, texto);
    const al = 24;
    lienzo.width = an * d; lienzo.height = al * d;
    c.scale(d, d);
    c.fillStyle = grisDeLinea(oscuroCartel);
    c.beginPath(); c.roundRect(0, 0, an, al, al / 2); c.fill();
    c.fillStyle = oscuroCartel ? '#1E1F1F' : '#FFFFFF';
    c.beginPath(); c.roundRect(1.5, 1.5, an - 3, al - 3, al / 2 - 1.5); c.fill();
    c.fillStyle = oscuroCartel ? '#FFFFFF' : '#1A1A1A';
    c.font = LETRA_CARTEL; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(texto, an / 2, al / 2 + 0.5);
  } else if (e.id.startsWith('poste|')) {
    const [, cartel, borde, oscuroTxt, elegidaTxt] = e.id.split('|');
    const oscuroPoste = oscuroTxt === '1';
    const elegida = elegidaTxt === '1';
    lienzo = document.createElement('canvas');
    lienzo.width = POSTE.ancho * d; lienzo.height = POSTE.alto * d;
    const c = lienzo.getContext('2d');
    c.scale(d, d);
    const rect = (x, y, w, h, r, fondo, colorBorde, grosor) => {
      c.beginPath(); c.roundRect(x, y, w, h, r);
      if (fondo) { c.fillStyle = fondo; c.fill(); }
      c.strokeStyle = colorBorde; c.lineWidth = grosor; c.stroke();
    };
    // Sombrita en el pie
    c.fillStyle = GRIS_BORDE_PARADA; c.globalAlpha = 0.5;
    c.beginPath(); c.ellipse(POSTE.x, POSTE.pie, 3.2, 1, 0, 0, 2 * Math.PI); c.fill();
    c.globalAlpha = 1;
    // Poste: gris oscuro en el mapa claro, blanco con borde gris en el oscuro
    const poste = oscuroPoste ? '#ffffff' : '#37474F';
    rect(4.2, 2.5, 2.6, 26.5, 1.2, poste, oscuroPoste ? GRIS_BORDE_PARADA : poste, 1.2);
    // Cartel
    rect(7.4, 1.6, 14, 13, 2.2, cartel || (elegida ? '#24DBAA' : '#ffffff'), borde || GRIS_BORDE_PARADA, borde ? 2.2 : 1.3);
    // Ómnibus de frente: carrocería, parabrisas y dos ruedas
    const dibujo = elegida || cartel ? '#ffffff' : GRIS_BORDE_PARADA;
    const x = 11.2, y = 4.6, w = 6.8, h = w * 0.82;
    rect(x, y, w, h * 0.8, w * 0.16, null, dibujo, 1.1);
    c.lineCap = 'round';
    const linea = (x1, y1, x2, y2, grosor) => { c.lineWidth = grosor; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
    linea(x + w * 0.12, y + h * 0.42, x + w * 0.88, y + h * 0.42, 1);
    linea(x + w * 0.25, y + h * 0.8, x + w * 0.25, y + h * 0.98, 1.3);
    linea(x + w * 0.75, y + h * 0.8, x + w * 0.75, y + h * 0.98, 1.3);
  } else {
    return;
  }
  if (!mapa.hasImage(e.id)) mapa.addImage(e.id, lienzo.getContext('2d').getImageData(0, 0, lienzo.width, lienzo.height), { pixelRatio: d });
});
// El nombre del poste de esos colores (para el mapa claro u oscuro que se ve ahora)
const iconoPoste = (cartel = '', borde = '', elegida = false) => `poste|${cartel}|${borde}|${oscuro ? 1 : 0}|${elegida ? 1 : 0}`;
// De cerca (desde este zoom) las paradas son postes; más lejos, circulitos (ZOOM_PARADAS_POSTE de la app)
const ZOOM_POSTE = 16;
// El ancla «abajo» queda en el medio del dibujo: se corre para que el pie del poste caiga en la parada
const CORRIMIENTO_POSTE = [POSTE.ancho / 2 - POSTE.x, POSTE.alto - POSTE.pie];

// Flechitas de sentido sobre las líneas de [fuente] (solo de cerca, como la app)
function agregarFlechas(id, fuente, filtro) {
  if (mapa.getLayer(id)) return;
  mapa.addLayer({
    id, type: 'symbol', source: fuente, minzoom: 13, filter: filtro,
    layout: {
      'symbol-placement': 'line', 'symbol-spacing': ['interpolate', ['linear'], ['zoom'], 13, 60, 18, 110],
      'icon-image': 'flecha-sentido', 'icon-rotation-alignment': 'map',
      'icon-size': ['interpolate', ['linear'], ['zoom'], 13, 1, 18, 1.5],
      'icon-allow-overlap': true, 'icon-ignore-placement': true,
    },
  });
}

/**
 * Las paradas especiales de un viaje o una línea (ParadaEspecial de la app) en la fuente [fuente]: cada una con su
 * «relleno» (el color de la línea), «borde» (su papel), «trazo» y «delMedio». De lejos, círculos; de cerca, el poste con
 * el cartel de esos colores. Devuelve los nombres de las capas (para esconderlas juntas).
 */
function agregarParadasEspeciales(prefijo, fuente, minzoom = 0, antes = undefined) {
  const delMedio = ['==', ['get', 'delMedio'], true];
  // Solo los puntos que son paradas (la fuente puede tener también las líneas)
  const filter = ['has', 'relleno'];
  if (!mapa.getLayer(`${prefijo}-circulo`)) {
    mapa.addLayer({
      id: `${prefijo}-circulo`, type: 'circle', source: fuente, minzoom, maxzoom: ZOOM_POSTE, filter,
      paint: {
        'circle-color': ['get', 'relleno'], 'circle-stroke-color': ['get', 'borde'], 'circle-stroke-width': ['get', 'trazo'],
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, ['case', delMedio, 3, 8], 16, ['case', delMedio, 6, 8]],
      },
    }, antes);
    mapa.addLayer({
      id: `${prefijo}-poste`, type: 'symbol', source: fuente, minzoom: ZOOM_POSTE, filter,
      layout: {
        'icon-image': ['get', 'icono'], 'icon-anchor': 'bottom', 'icon-offset': CORRIMIENTO_POSTE,
        'icon-allow-overlap': true, 'icon-ignore-placement': true,
        // Las especiales (subida, trasbordo, bajada) arriba de las del medio
        'symbol-sort-key': ['case', delMedio, 0, 1],
        'icon-size': ['interpolate', ['linear'], ['zoom'], ZOOM_POSTE, ['case', delMedio, 1, 1.15], 18, ['case', delMedio, 1.35, 1.5]],
      },
    });
  }
  return [`${prefijo}-circulo`, `${prefijo}-poste`];
}
/** Una parada especial como Feature: [papel] = color del borde (null = del medio, sin borde). */
function paradaEspecial(lon, lat, colorLinea, papel = null) {
  const delMedio = papel === null;
  return {
    type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] },
    properties: {
      relleno: colorLinea, borde: papel ?? colorLinea, trazo: delMedio ? 0 : 3, delMedio,
      icono: iconoPoste(colorLinea, papel ?? colorLinea),
    },
  };
}

// ---------- Carteles: las puntas de la línea entera y el número de las otras opciones ----------
// Cada parte pone los suyos ({punto, texto, centrado, opcion}); con una línea abierta se ven solo los de ella
const LETRA_CARTEL = '700 12.5px Jakarta, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const anchoDeCartel = (c, texto) => Math.ceil(Math.max(c.measureText(texto).width + 20, 34)); // con c.font = LETRA_CARTEL
const cartelesPorDueno = new Map();
function geojsonCarteles() {
  const lista = cartelesPorDueno.get('linea') || cartelesPorDueno.get('viaje') || [];
  return { type: 'FeatureCollection', features: lista.map((c, i) => ({
    type: 'Feature', geometry: { type: 'Point', coordinates: c.punto },
    properties: { icono: `cartel|${oscuro ? 1 : 0}|${c.texto}`, orden: i, centrado: !!c.centrado, ...(c.opcion === undefined ? {} : { opcion: c.opcion }) },
  })) };
}
function ponerCarteles(dueno, lista) {
  if (lista) cartelesPorDueno.set(dueno, lista); else cartelesPorDueno.delete(dueno);
  mapa.getSource('carteles')?.setData(geojsonCarteles());
  busesArriba();
}
alCargarEstilo(() => {
  if (mapa.getSource('carteles')) return;
  mapa.addSource('carteles', { type: 'geojson', data: geojsonCarteles() });
  mapa.addLayer({
    id: 'carteles', type: 'symbol', source: 'carteles',
    layout: {
      'icon-image': ['get', 'icono'], 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'symbol-sort-key': ['get', 'orden'],
      'icon-offset': ['case', ['get', 'centrado'], ['literal', [0, 0]], ['literal', [0, 20]]],
    },
  });
});
mapa.on('mousemove', 'carteles', (e) => {
  if (e.features.some((f) => f.properties.opcion !== undefined)) mapa.getCanvas().style.cursor = 'pointer';
});
mapa.on('mouseleave', 'carteles', () => { mapa.getCanvas().style.cursor = ''; });

// Las demás paradas se esconden mientras se ve un viaje o una línea (como la app); cada parte avisa con su nombre
const ocultanParadas = new Set();
function ocultarParadas(quien, si) {
  if (si) ocultanParadas.add(quien); else ocultanParadas.delete(quien);
  for (const capa of ['paradas', 'paradas-poste']) {
    if (mapa.getLayer(capa)) mapa.setLayoutProperty(capa, 'visibility', ocultanParadas.size ? 'none' : 'visible');
  }
}

alCargarEstilo(() => {
  if (mapa.getSource('buses')) return;
  mapa.addSource('buses', { type: 'geojson', data: geojsonBuses() });
  // Arriba de todo: la chapita, y su rumbo o sus minutos (si los textos se pisan, se ocultan los que sobran)
  const texto = {
    'text-field': ['get', 'texto'], 'text-font': ['Noto Sans Bold'], 'text-size': ['get', 'tamano'],
    'text-max-width': 30, 'text-anchor': ['get', 'ancla'], 'text-offset': ['get', 'corrimiento'],
    'text-allow-overlap': false, 'text-optional': true,
  };
  const pintura = {
    'text-color': oscuro ? '#FFFFFF' : '#263238',
    'text-halo-color': oscuro ? '#000000' : '#FFFFFF', 'text-halo-width': 2,
  };
  const esCerca = ['==', ['get', 'cerca'], true];
  // Los de la zona: si dos chapitas se pisan, una sola (como la app); de lejos, más chicas y sin texto
  mapa.addLayer({
    id: 'buses-lejos', type: 'symbol', source: 'buses', filter: esCerca, maxzoom: ZOOM_TEXTO_CERCA,
    layout: {
      'icon-image': ['get', 'icono'], 'icon-allow-overlap': false, 'icon-padding': 1, 'symbol-sort-key': ['get', 'orden'],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 12, 0.72, ZOOM_TEXTO_CERCA, 1],
    },
  });
  mapa.addLayer({
    id: 'buses-cerca', type: 'symbol', source: 'buses', filter: esCerca, minzoom: ZOOM_TEXTO_CERCA,
    layout: { 'icon-image': ['get', 'icono'], 'icon-allow-overlap': false, 'icon-padding': 1, 'symbol-sort-key': ['get', 'orden'], ...texto },
    paint: pintura,
  });
  // La línea entera de lejos: sus ómnibus son flechitas (desde ZOOM_DETALLE_LINEA, chapitas)
  const flechita = ['==', ['get', 'deLejosFlecha'], true];
  mapa.addLayer({
    id: 'buses-flecha', type: 'symbol', source: 'buses', filter: ['all', ['!', esCerca], flechita], maxzoom: ZOOM_DETALLE_LINEA,
    layout: { 'icon-image': ['get', 'flecha'], 'icon-allow-overlap': true, 'icon-ignore-placement': true },
  });
  // Los de una línea, un viaje o una parada: siempre todos (el tuyo y el que no alcanzás)
  mapa.addLayer({
    id: 'buses', type: 'symbol', source: 'buses',
    filter: ['all', ['!', esCerca], ['any', ['!', flechita], ['>=', ['zoom'], ZOOM_DETALLE_LINEA]]],
    layout: { 'icon-image': ['get', 'icono'], 'icon-allow-overlap': true, 'icon-ignore-placement': true, ...texto },
    paint: pintura,
  });
});

// Repite [fn] cada [ms] mientras la pestaña está a la vista; devuelve con qué pararlo
function cadaTanto(fn, ms) {
  let parado = false;
  let temporizador = null;
  const vuelta = async () => {
    if (parado) return;
    if (!document.hidden) { try { await fn(); } catch (e) { console.warn(e); } }
    if (!parado) temporizador = setTimeout(vuelta, ms);
  };
  vuelta();
  return () => { parado = true; clearTimeout(temporizador); };
}

// Tocar una línea de la tarjeta: su recorrido entero (lo atiende lineas.js)
document.addEventListener('click', (e) => {
  const fila = e.target.closest('[data-ver-linea]');
  if (fila) document.dispatchEvent(new CustomEvent('ver-linea', { detail: fila.dataset.verLinea }));
});
for (const capa of CAPAS_BUSES) {
  mapa.on('mousemove', capa, () => { mapa.getCanvas().style.cursor = 'pointer'; });
  mapa.on('mouseleave', capa, () => { mapa.getCanvas().style.cursor = ''; });
}

// Vuelve a dibujar la tarjeta abierta con lo que ya se sabe
function pintarTarjeta() {
  const cuerpo = $('#cuerpo-panel');
  if (paradaAbierta === null || !cuerpo || cuerpo.dataset.parada !== String(paradaAbierta)) return;
  cuerpo.innerHTML = htmlTarjeta(paradaAbierta);
}
// Le pide al motor los próximos de la parada abierta y la vuelve a dibujar
async function refrescarTarjeta() {
  const id = paradaAbierta;
  if (id === null) return;
  pintarTarjeta();
  if (estadoMotor() === 'cargando') await cuandoEsteListo();
  if (estadoMotor() !== 'listo' || id !== paradaAbierta) { pintarTarjeta(); return; }
  try {
    const r = await pedir('proximos', { idParada: id, ...ahoraEnMontevideo() });
    if (id === paradaAbierta) proximos = { id, ...r };
  } catch (e) {
    console.error(e);
  }
  pintarTarjeta();
}

function abrirParada(id) {
  // Primero el panel (así lo que estaba antes, por ejemplo otra parada, se cierra) y después la parada nueva
  mostrarEnPanel(htmlTarjeta(id), () => {
    if (paradaAbierta !== id) return;
    paradaAbierta = null; elegirEnMapa(null); soloLosDe('parada', false);
    document.dispatchEvent(new CustomEvent('parada-abierta', { detail: null }));
  });
  paradaAbierta = id;
  soloLosDe('parada', true);
  if (enVivoParada.id !== id) enVivoParada = { id, porGrupo: new Map() };
  elegirEnMapa(id);
  $('#cuerpo-panel').dataset.parada = String(id);
  refrescarTarjeta();
  document.dispatchEvent(new CustomEvent('parada-abierta', { detail: id }));
  // en el celular la hoja queda a la mitad
  $('#panel').classList.remove('entera');
  document.body.classList.remove('hoja-entera');
}

// Cada 60 s se recalcula; si la tarjeta ya no está a la vista, se suelta la selección.
setInterval(() => {
  if (paradaAbierta === null) return;
  const cuerpo = $('#cuerpo-panel');
  const visible = cuerpo && cuerpo.dataset.parada === String(paradaAbierta) && $('#vista-extra').classList.contains('activa');
  if (!visible) { paradaAbierta = null; elegirEnMapa(null); return; }
  refrescarTarjeta();
}, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refrescarTarjeta(); });
document.querySelectorAll('.pestana').forEach((p) => p.addEventListener('click', () => {
  paradaAbierta = null; elegirEnMapa(null);
}));

// #parada=4019 abre esa tarjeta (sirve para probar sin tocar el mapa).
function abrirDesdeHash() {
  const m = /parada=(\d+)/.exec(location.hash);
  if (!m) return;
  const id = Number(m[1]);
  if (paradaAbierta === id) return;
  abrirParada(id);
  const p = paradasPorId.get(id);
  if (p) mapa.jumpTo({ center: p.coords, zoom: Math.max(mapa.getZoom(), 16) });
}
addEventListener('hashchange', abrirDesdeHash);

cargarParadas();

export {
  mapa, mostrarEnPanel, volverDelPanel, alCargarEstilo, avisar, esc, ahoraEnMontevideo, obtenerUbicacion,
  nombreDeParada, paradasPorId, abrirParada, elegirEnMapa, ponerEnVivoParada, ponerBuses, soloLosDe, cadaTanto,
  textoCorto, textoMinutosBus, verBus, ajustes,
  agregarFlechas, agregarParadasEspeciales, paradaEspecial, ocultarParadas, ponerCarteles, oscuro,
  LETRA_CARTEL, anchoDeCartel,
};
