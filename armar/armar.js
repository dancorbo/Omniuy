// Armá tu viaje (local): la página con el mapa de la app y el panel.
import { pedir, cuandoEsteListo, estadoMotor } from './trabajador.js';
import { BASE_MOTOR } from './donde.js';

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
let oscuro = matchMedia('(prefers-color-scheme: dark)').matches;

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
  if (mapa.getLayer('buses-fondo')) { mapa.moveLayer('buses-fondo'); mapa.moveLayer('buses-numero'); }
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
  document.documentElement.dataset.tema = oscuro ? 'oscuro' : 'claro';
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
  mapa.addLayer({
    id: 'paradas', type: 'circle', source: 'paradas', minzoom: 14,
    paint: {
      'circle-color': '#ffffff',
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 2.5, 15, 3.5, 16, 5, 18, 8],
      'circle-stroke-color': '#546E7A',
      'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 14, 1, 16, 1.5],
    },
  });
  mapa.addLayer({
    id: 'parada-elegida', type: 'circle', source: 'paradas',
    filter: ['==', ['get', 'id'], paradaElegida === null ? -1 : paradaElegida],
    paint: {
      'circle-color': '#24DBAA', 'circle-radius': 9,
      'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2,
    },
  });
}
alCargarEstilo(agregarParadas);

function elegirEnMapa(id) {
  paradaElegida = id;
  if (mapa.getLayer('parada-elegida')) mapa.setFilter('parada-elegida', ['==', ['get', 'id'], id === null ? -1 : id]);
}

mapa.on('click', (e) => {
  const { x, y } = e.point;
  // Un ómnibus en vivo: su línea entera (lo atiende lineas.js)
  const bus = mapa.getLayer('buses-fondo')
    ? mapa.queryRenderedFeatures([[x - 10, y - 10], [x + 10, y + 10]], { layers: ['buses-fondo'] })
    : [];
  if (bus.length) {
    document.dispatchEvent(new CustomEvent('ver-linea', { detail: bus[0].properties.linea }));
    return;
  }
  const hit = mapa.getLayer('paradas')
    ? mapa.queryRenderedFeatures([[x - 14, y - 14], [x + 14, y + 14]], { layers: ['paradas'] })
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
mapa.on('mousemove', 'paradas', () => { mapa.getCanvas().style.cursor = 'pointer'; });
mapa.on('mouseleave', 'paradas', () => { mapa.getCanvas().style.cursor = ''; });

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
function geojsonBuses() {
  const vistos = new Set();
  const features = [];
  const manda = soloDe.has('linea') ? 'linea' : soloDe.has('plan') ? 'plan' : null;
  for (const [dueno, lista] of busesPorDueno) {
    // Los de la parada abierta se ven siempre (son los que la tarjeta dice que vienen)
    if (manda && dueno !== manda && dueno !== 'parada') continue;
    for (const b of lista) {
      const clave = `${b.linea}|${b.coche ?? `${b.lon},${b.lat}`}`;
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [b.lon, b.lat] },
        properties: { linea: b.linea, color: b.color, colorTexto: b.colorTexto, gris: !!b.gris } });
    }
  }
  return { type: 'FeatureCollection', features };
}
function ponerBuses(dueno, lista) {
  if (lista && lista.length) busesPorDueno.set(dueno, lista); else busesPorDueno.delete(dueno);
  const fuente = mapa.getSource('buses');
  if (!fuente) return;
  fuente.setData(geojsonBuses());
  // Siempre arriba de todo (las capas del viaje y de la línea se agregan después)
  if (mapa.getLayer('buses-fondo')) { mapa.moveLayer('buses-fondo'); mapa.moveLayer('buses-numero'); }
}
alCargarEstilo(() => {
  if (mapa.getSource('buses')) return;
  mapa.addSource('buses', { type: 'geojson', data: geojsonBuses() });
  // Una pastilla del color de la empresa con el número de la línea, arriba de todo
  mapa.addLayer({
    id: 'buses-fondo', type: 'circle', source: 'buses',
    paint: {
      'circle-color': ['case', ['get', 'gris'], '#9E9E9E', ['get', 'color']],
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 7, 16, 13],
      'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2,
    },
  });
  mapa.addLayer({
    id: 'buses-numero', type: 'symbol', source: 'buses',
    layout: {
      'text-field': ['get', 'linea'], 'text-font': ['Noto Sans Bold'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 11, 8, 16, 11],
      'text-allow-overlap': true, 'text-ignore-placement': true,
    },
    paint: { 'text-color': ['case', ['get', 'gris'], '#ffffff', ['get', 'colorTexto']] },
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
mapa.on('mousemove', 'buses-fondo', () => { mapa.getCanvas().style.cursor = 'pointer'; });
mapa.on('mouseleave', 'buses-fondo', () => { mapa.getCanvas().style.cursor = ''; });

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
    paradaAbierta = null; elegirEnMapa(null);
    document.dispatchEvent(new CustomEvent('parada-abierta', { detail: null }));
  });
  paradaAbierta = id;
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
};
