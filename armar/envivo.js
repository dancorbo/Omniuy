// Armá tu viaje (local), etapa 4: en vivo en la tarjeta de una parada (cada 20 s, como la app): «llega en N min ● en
// vivo» y dónde vienen esos ómnibus en el mapa; y los ómnibus cerca. El viaje y las líneas tienen el suyo en viaje.js
// y lineas.js.
import { mapa, ahoraEnMontevideo, ponerEnVivoParada, ponerBuses, cadaTanto, textoCorto, textoMinutosBus } from './armar.js';
import { pedir, cuandoEsteListo, estadoMotor } from './trabajador.js';

const CADA_MS = 20000;
let parar = null;

document.addEventListener('parada-abierta', async (e) => {
  if (parar) { parar(); parar = null; }
  ponerBuses('parada', []);
  const id = e.detail;
  if (id === null) return;
  if (estadoMotor() === 'cargando') await cuandoEsteListo();
  if (estadoMotor() !== 'listo') return;
  let detenido = false;
  const detener = cadaTanto(async () => {
    const lista = await pedir('enVivoParada', { idParada: id, ...ahoraEnMontevideo() });
    if (detenido) return;
    ponerEnVivoParada(id, lista);
    // Con los minutos que le faltan debajo (como la app)
    ponerBuses('parada', lista.map((b) => ({ ...b, texto: textoMinutosBus(b.minutos) })));
  }, CADA_MS);
  parar = () => { detenido = true; detener(); };
});

// ---------- Ómnibus en vivo cerca (como el mapa de la app): desde zoom 14, cada 15 s, los de la zona que se ve ----------
const ZOOM_CERCA = 14;
const CADA_MS_CERCA = 15000;
const GRILLA = 0.003; // ~300 m: mover un poco el mapa no vuelve a empezar
let pararCerca = null;
let zonaActual = null;
let esperaZona = null;

function zonaDe() {
  if (mapa.getZoom() < ZOOM_CERCA) return null;
  const c = mapa.getCenter();
  return `${Math.round(c.lat / GRILLA)},${Math.round(c.lng / GRILLA)}`;
}

function revisarZona() {
  const zona = zonaDe();
  if (zona === zonaActual) return;
  zonaActual = zona;
  clearTimeout(esperaZona);
  if (pararCerca) { pararCerca(); pararCerca = null; }
  if (!zona) { ponerBuses('cerca', []); return; }
  // Esperar a que el mapa se quede quieto antes de pedir (si no, al viajar por el mapa salían muchos pedidos)
  esperaZona = setTimeout(async () => {
    if (estadoMotor() === 'cargando') await cuandoEsteListo();
    if (estadoMotor() !== 'listo' || zona !== zonaActual) return;
    let detenido = false;
    const detener = cadaTanto(async () => {
      const c = mapa.getCenter();
      const lista = await pedir('enVivoCerca', { lat: c.lat, lon: c.lng });
      // Con su rumbo debajo, en letra más chica (así no se confunden los que van y los que vuelven)
      if (!detenido) ponerBuses('cerca', lista.map((b) => ({ ...b, texto: textoCorto(b.destino), chico: true })));
    }, CADA_MS_CERCA);
    pararCerca = () => { detenido = true; detener(); };
  }, 600);
}
mapa.on('moveend', revisarZona);
mapa.on('load', revisarZona);
revisarZona();
