// Armá tu viaje (local): la página con el mapa de la app y el panel.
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
  alVolverPanel = null;
  mostrarVista(pestanaActual);
});

// Muestra `html` en el panel con una flecha para volver; `alVolver` se llama al volver.
function mostrarEnPanel(html, alVolver) {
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
  if (cb) cb();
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
  const base = new URL('motor/mapa/', location.href).href;
  const texto = await (await fetch(`motor/mapa/estilo_${esOscuro ? 'oscuro' : 'claro'}.json`)).text();
  return JSON.parse(texto.replaceAll('asset://mapa/', base));
}

const mapa = new maplibregl.Map({
  container: 'mapa',
  style: await cargarEstilo(oscuro),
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
$('#centrar').onclick = () => {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition((pos) => {
    const lngLat = [pos.coords.longitude, pos.coords.latitude];
    if (!puntoAzul) {
      const el = document.createElement('div');
      el.className = 'punto-ubicacion';
      puntoAzul = new maplibregl.Marker({ element: el }).setLngLat(lngLat).addTo(mapa);
    } else {
      puntoAzul.setLngLat(lngLat);
    }
    mapa.flyTo({ center: lngLat, zoom: 16 });
  }, () => { /* si se niega, no pasa nada más */ }, { enableHighAccuracy: true, timeout: 10000 });
};

export { mapa, mostrarEnPanel, volverDelPanel, alCargarEstilo };
