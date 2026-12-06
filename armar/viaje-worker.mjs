// Armá tu viaje (local): el buscador y el planificador de la app corren acá, «por detrás» (un Worker), así el mapa
// no se traba mientras carga los datos (unos segundos) o calcula un viaje.
// Mensajes: {id, tipo, ...} → responde {id, ok, valor} o {id, ok: false, error}. Al terminar de cargar manda {listo}.

const ARCHIVOS = [
  'paradas.geojson', 'recorridos.json', 'horarios.bin', 'calles.bin', 'empresas.json', 'lugares.json',
  'lugares-overture.json',
];
const URL_IDE = 'https://direcciones.ide.uy/api/v1/geocode/direcUnica';

let motor = null;
const cola = [];

async function cargar() {
  try {
    const { MotorViaje } = await import('./motor/motor.mjs');
    const contenidos = await Promise.all(ARCHIVOS.map(async (n) => {
      const r = await fetch(`motor/datos/${n}`);
      if (!r.ok) throw new Error(`${n}: HTTP ${r.status}`);
      return new Int8Array(await r.arrayBuffer());
    }));
    motor = new MotorViaje(ARCHIVOS, contenidos);
    postMessage({ listo: true });
    for (const m of cola.splice(0)) atender(m);
  } catch (e) {
    postMessage({ listo: false, error: String(e && e.message || e) });
  }
}

async function atender({ id, tipo, ...d }) {
  try {
    let valor;
    if (tipo === 'buscar') {
      valor = JSON.parse(motor.buscar(d.texto, d.lat ?? NaN, d.lon ?? NaN));
    } else if (tipo === 'direcciones') {
      // Calle con número de puerta: el buscador de direcciones del Estado (como en la app)
      valor = [];
      if (motor.esCalleConPuerta(d.texto)) {
        const r = await fetch(`${URL_IDE}?q=${encodeURIComponent(`${d.texto}, montevideo`)}&limit=5`);
        if (r.ok) valor = JSON.parse(motor.leerDirecciones(await r.text(), d.texto));
      }
    } else if (tipo === 'planificar') {
      valor = JSON.parse(motor.planificar(d.oLat, d.oLon, d.dLat, d.dLon, d.anio, d.mes, d.dia, d.minutoDelDia, d.prioridad ?? 0));
    } else if (tipo === 'lineas') {
      valor = JSON.parse(motor.lineas(d.texto || ''));
    } else if (tipo === 'linea') {
      valor = JSON.parse(motor.linea(d.linea));
    } else {
      throw new Error(`No sé hacer «${tipo}»`);
    }
    postMessage({ id, ok: true, valor });
  } catch (e) {
    postMessage({ id, ok: false, error: String(e && e.message || e) });
  }
}

onmessage = (e) => {
  if (motor) atender(e.data);
  else cola.push(e.data);
};

cargar();
