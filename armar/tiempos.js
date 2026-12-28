// Las horas y el orden de las opciones de un viaje con el ómnibus en vivo (como la app: TarjetaPlan.kt y EnVivoPlan.kt).
// Antes la web mostraba «llega en 48 min» y dejaba la duración, la llegada y el orden del horario (2026-12-28).
// Todos los minutos se cuentan desde que se buscó el viaje.

const PENALIZACION_TRASBORDO_MIN = 5; // la de Planificador.kt
// Llegar tarde al trasbordo por esto o menos todavía puede salvarse (los minutos en vivo son estimados): solo se avisa
const TARDE_QUE_SE_SALVA_MIN = 3;

const caminando = (tramos) => tramos.reduce((s, t) => s + (t.tipo === 'caminata' ? t.minutos : 0), 0);
const esOmnibus = (t) => t.tipo === 'omnibus';

/**
 * Cuándo salís y cuándo llegás con la opción [o]. [v]: el dato en vivo de su primer ómnibus, si hay. [desdeCalculo]:
 * cuántos minutos pasaron desde que se buscó. Devuelve {salir, llegada, enVivo, pierde, tramos}: [tramos] tiene la
 * {salida, llegada} de cada uno (null en las caminatas). [pierde]: el primero viene tan atrasado que el trasbordo ya se
 * fue; ahí [llegada] es lo más temprano que se podría llegar, y los ómnibus de después no tienen hora (null).
 */
export function tiemposDe(o, v, desdeCalculo = 0) {
  const tramos = o.tramos.map((t) => (esOmnibus(t) ? { salida: t.salidaMin, llegada: t.llegadaMin } : null));
  const i = o.tramos.findIndex(esOmnibus);
  if (!v?.alcanzable || i < 0) return { salir: Math.max(0, o.salirEnMin), llegada: o.llegadaMin, enVivo: false, pierde: false, tramos };

  const antes = o.tramos[i - 1];
  const salida = desdeCalculo + v.llegaEnMin;
  let baja = salida + o.tramos[i].llegadaMin - o.tramos[i].salidaMin;
  tramos[i] = { salida, llegada: baja };
  let j = i + 1;
  // El mismo ómnibus sigue con otro cartel: si llega antes a la terminal espera su salida; si llega tarde, sigue enseguida
  for (; j < o.tramos.length && o.tramos[j].sinBajarse; j++) {
    const t = o.tramos[j];
    const sale = Math.max(baja, t.salidaMin);
    baja = sale + t.llegadaMin - t.salidaMin;
    tramos[j] = { salida: sale, llegada: baja };
  }
  const otro = o.tramos.findIndex((t, k) => k >= j && esOmnibus(t));
  const tarde = otro < 0 ? 0 : baja + caminando(o.tramos.slice(j, otro)) - o.tramos[otro].salidaMin;
  const pierde = tarde > TARDE_QUE_SE_SALVA_MIN;
  if (pierde) for (let k = otro; k < tramos.length; k++) tramos[k] = null;
  return {
    salir: salida - (antes?.tipo === 'caminata' ? antes.minutos : 0),
    llegada: pierde ? o.llegadaMin + tarde : v.llegadaTotalMin,
    enVivo: true, pierde, tramos,
  };
}

/**
 * En qué orden mostrar las [opciones] con esos [tiempos] (uno por opción): las posiciones, la mejor primero. El criterio
 * es el de la app según la [prioridad] (0 más rápido, 1 menos caminata, 2 menos trasbordos); las que pierden el trasbordo,
 * al final.
 */
export function ordenar(opciones, tiempos, prioridad) {
  const trasbordos = (o) => Math.max(0, o.tramos.filter((t) => esOmnibus(t) && !t.sinBajarse).length - 1);
  const peso = (i) => tiempos[i].llegada + (prioridad === 2 ? 0
    : trasbordos(opciones[i]) * PENALIZACION_TRASBORDO_MIN + (prioridad === 1 ? caminando(opciones[i].tramos) : 0));
  return opciones.map((_, i) => i).sort((a, b) => (tiempos[a].pierde - tiempos[b].pierde)
    || (prioridad === 2 ? trasbordos(opciones[a]) - trasbordos(opciones[b]) : 0)
    || peso(a) - peso(b) || a - b);
}
