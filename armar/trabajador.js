// Armá tu viaje (local): el motor de la app corre «por detrás» (viaje-worker.mjs) para que el mapa no se trabe.
// Lo usan todas las partes de la página: horarios de parada, viaje, líneas y en vivo. Una sola copia de los datos.
const trabajador = new Worker(new URL('./viaje-worker.mjs', import.meta.url), { type: 'module' });
let motorListo = false;
let motorFallo = false;
const esperando = new Map();
let proximoId = 1;
const alEstarListo = [];

trabajador.onmessage = (e) => {
  const m = e.data;
  if ('listo' in m) {
    motorListo = m.listo;
    motorFallo = !m.listo;
    if (!m.listo) console.error('No se pudo cargar el planificador', m.error);
    alEstarListo.splice(0).forEach((fn) => fn());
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
  alEstarListo.splice(0).forEach((fn) => fn());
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

export { pedir, cuandoEsteListo, estadoMotor };
