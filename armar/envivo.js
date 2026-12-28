// Armá tu viaje (local), etapa 4: en vivo en la tarjeta de una parada (cada 20 s, como la app): «llega en N min ● en
// vivo» y dónde vienen esos ómnibus en el mapa; y los ómnibus cerca. El viaje y las líneas tienen el suyo en viaje.js
// y lineas.js.
import { mapa, ahoraEnMontevideo, ponerEnVivoParada, ponerBuses, cadaTanto, textoCorto, textoMinutosBus, ajustes } from './armar.js';
import { pedir, cuandoEsteListo, estadoMotor, cuandoHayaVivo } from './trabajador.js';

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

// ---------- Ómnibus en vivo en lo que se ve del mapa, cada 15 s ----------
// En la app aparecen de cerca (zoom 14); en la web, desde que se ve medio Montevideo (pedido del usuario 2026-12-06: son
// lo más llamativo). De lejos, si dos chapitas se pisan se ve una sola y el rumbo aparece al acercarse (armar.js)
const ZOOM_LEJOS = 12;
const CADA_MS_CERCA = 15000;
let pararCerca = null;
let esperaZona = null;

// Lo que se ve, con un margen alrededor (así al mover un poco el mapa ya están)
function cajaVisible() {
  const b = mapa.getBounds();
  const dLat = (b.getNorth() - b.getSouth()) * 0.15;
  const dLon = (b.getEast() - b.getWest()) * 0.15;
  return { sur: b.getSouth() - dLat, oeste: b.getWest() - dLon, norte: b.getNorth() + dLat, este: b.getEast() + dLon };
}

function revisarZona() {
  clearTimeout(esperaZona);
  esperaZona = null;
  if (pararCerca) { pararCerca(); pararCerca = null; }
  // Apagado en los ajustes del mapa, o muy de lejos: ninguno
  if (!ajustes.omnibusCerca || mapa.getZoom() < ZOOM_LEJOS) { ponerBuses('cerca', []); return; }
  // Esperar a que el mapa se quede quieto antes de pedir (si no, al viajar por el mapa salían muchos pedidos)
  const espera = setTimeout(async () => {
    if (!await cuandoHayaVivo()) return;
    if (espera !== esperaZona) return; // mientras se esperaba, el mapa se movió: ya hay otro pedido en camino
    let detenido = false;
    const detener = cadaTanto(async () => {
      const lista = await pedir('enVivoZona', cajaVisible());
      // Con su rumbo debajo, en letra más chica (así no se confunden los que van y los que vuelven)
      if (!detenido) ponerBuses('cerca', lista.map((b) => ({ ...b, texto: textoCorto(b.destino), chico: true, cerca: true })));
    }, CADA_MS_CERCA);
    pararCerca = () => { detenido = true; detener(); };
  }, 300);
  esperaZona = espera;
}
mapa.on('moveend', revisarZona);
mapa.on('load', revisarZona);
document.addEventListener('ajustes-del-mapa', revisarZona);
revisarZona();
