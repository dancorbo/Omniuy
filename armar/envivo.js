// Armá tu viaje (local), etapa 4: en vivo en la tarjeta de una parada (cada 20 s, como la app): «llega en N min ● en
// vivo» y dónde vienen esos ómnibus en el mapa. El viaje y las líneas tienen el suyo en viaje.js y lineas.js.
import { ahoraEnMontevideo, ponerEnVivoParada, ponerBuses, cadaTanto } from './armar.js';
import { pedir, cuandoEsteListo, estadoMotor } from './viaje.js';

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
    ponerBuses('parada', lista);
  }, CADA_MS);
  parar = () => { detenido = true; detener(); };
});
