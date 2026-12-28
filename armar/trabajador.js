// Armá tu viaje (local): el motor de la app corre «por detrás» (viaje-worker.mjs) para que el mapa no se trabe.
// Lo usan todas las partes de la página: horarios de parada, viaje, líneas y en vivo. Una sola copia de los datos.
const trabajador = new Worker(new URL('./viaje-worker.mjs', import.meta.url), { type: 'module' });
let motorListo = false;
let motorFallo = false;
let vivoListo = false; // ya puede contestar los ómnibus de la zona (lo demás, con motorListo)
const esperando = new Map();
let proximoId = 1;
const alEstarListo = [];
const alHaberVivo = [];

trabajador.onmessage = (e) => {
  const m = e.data;
  if ('vivo' in m) {
    vivoListo = true;
    alHaberVivo.splice(0).forEach((fn) => fn());
    return;
  }
  if ('listo' in m) {
    motorListo = m.listo;
    motorFallo = !m.listo;
    if (!m.listo) console.error('No se pudo cargar el planificador', m.error);
    alEstarListo.splice(0).forEach((fn) => fn());
    alHaberVivo.splice(0).forEach((fn) => fn());
    return;
  }
  const p = esperando.get(m.id);
  if (!p) return;
  esperando.delete(m.id);
  if (m.ok) p.resolver(m.valor);
  else p.rechazar(new Error(m.error));
};
trabajador.onerror = (e) => {
  console.error('El planificador se cerró', e);
  motorFallo = true;
  vivoListo = false;
  alEstarListo.splice(0).forEach((fn) => fn());
  alHaberVivo.splice(0).forEach((fn) => fn());
};

function pedir(tipo, datos) {
  return new Promise((resolver, rechazar) => {
    const id = proximoId++;
    esperando.set(id, { resolver, rechazar });
    trabajador.postMessage({ id, tipo, ...datos });
  });
}
function cuandoEsteListo() {
  return new Promise((r) => (motorListo || motorFallo ? r() : alEstarListo.push(r)));
}

function estadoMotor() { return motorListo ? 'listo' : motorFallo ? 'error' : 'cargando'; }

// Los ómnibus de la zona no esperan a que se baje todo. Devuelve si se pueden pedir
async function cuandoHayaVivo() {
  if (!vivoListo && !motorFallo) await new Promise((r) => alHaberVivo.push(r));
  return vivoListo;
}

export { pedir, cuandoEsteListo, estadoMotor, cuandoHayaVivo };
