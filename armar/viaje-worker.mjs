// Armá tu viaje (local): el buscador y el planificador de la app corren acá, «por detrás» (un Worker), así el mapa
// no se traba mientras carga los datos (unos segundos) o calcula un viaje.
// Mensajes: {id, tipo, ...} → responde {id, ok, valor} o {id, ok: false, error}. Al terminar de cargar manda {listo}
// (y antes, {vivo}: ya puede contestar los ómnibus de la zona).

const ARCHIVOS = [
  'paradas.geojson', 'recorridos.json', 'horarios.bin', 'calles.bin', 'empresas.json', 'lugares.json',
  'lugares-overture.json',
];
// Lo que hace falta para mostrar los ómnibus del mapa (la cuarta parte del total): se baja primero (2026-12-28)
const ARCHIVOS_EN_VIVO = ['paradas.geojson', 'recorridos.json', 'empresas.json'];
const URL_IDE = 'https://direcciones.ide.uy/api/v1/geocode/direcUnica';
// Ómnibus en vivo: nuestro servidor (el mismo de la app). Probando en la compu, el servidor de prueba lo pasa por /api
const EN_LA_COMPU = ['localhost', '127.0.0.1'].includes(self.location.hostname);
const URL_EN_VIVO = EN_LA_COMPU ? '/api/buses' : 'https://api.tearrimo.app/api/buses';

// Los ómnibus en vivo de esas líneas, como texto JSON. Lo traído hace menos de FRESCO_MS se reusa (al mover el mapa
// aparecen enseguida, sin esperar al servidor); lo que falta se pide de a 100 líneas (el tope del servidor), todo a la
// vez (pedido del usuario 2026-12-06: los ómnibus tardaban en aparecer)
const FRESCO_MS = 12000;
const porLinea = new Map(); // línea en mayúsculas → {momento, buses}
async function pedirLineas(lineas) {
  const r = await fetch(`${URL_EN_VIVO}?lines=${lineas.map(encodeURIComponent).join(',')}`);
  if (!r.ok) throw new Error(`en vivo: HTTP ${r.status}`);
  const lista = await r.json();
  const momento = Date.now();
  const nuevos = new Map(lineas.map((l) => [l.toUpperCase(), []]));
  for (const b of Array.isArray(lista) ? lista : []) nuevos.get(String(b.line ?? '').toUpperCase())?.push(b);
  for (const [l, buses] of nuevos) porLinea.set(l, { momento, buses });
}
async function busesDe(lineas) {
  if (!lineas.length) return '[]';
  const ahora = Date.now();
  const faltan = lineas.filter((l) => !(ahora - (porLinea.get(l.toUpperCase())?.momento ?? 0) < FRESCO_MS));
  const tandas = [];
  for (let i = 0; i < faltan.length; i += 100) tandas.push(pedirLineas(faltan.slice(i, i + 100)));
  await Promise.all(tandas);
  return JSON.stringify(lineas.flatMap((l) => porLinea.get(l.toUpperCase())?.buses ?? []));
}

// Apenas abre la página: un pedido cortito para que el servidor, si estaba en pausa (nadie lo usaba), vaya buscando los
// ómnibus a la Intendencia mientras acá se carga el resto (la primera vez tardaba ~3 s más)
fetch(`${URL_EN_VIVO}?lines=CA1`).catch(() => {});

import { BASE_MOTOR } from './donde.js';

let motor = null;
let motorEnVivo = null; // solo con ARCHIVOS_EN_VIVO, para los ómnibus de la zona mientras se baja el resto
let contenidosCargados = null;
let motorHorarios = null;
let armarMotorHorarios = null; // el de la etapa 1 (próximos de una parada), armado la primera vez que se pide
let cola = [];

async function cargar() {
  try {
    const { MotorViaje, Motor } = await import(`${BASE_MOTOR}motor.mjs`);
    const bajar = async (n) => {
      const r = await fetch(`${BASE_MOTOR}datos/${n}`);
      if (!r.ok) throw new Error(`${n}: HTTP ${r.status}`);
      return new Int8Array(await r.arrayBuffer());
    };
    const primeros = await Promise.all(ARCHIVOS_EN_VIVO.map(bajar));
    // El resto se va bajando mientras acá se arma lo de los ómnibus
    const resto = Promise.all(ARCHIVOS.map((n) => {
      const i = ARCHIVOS_EN_VIVO.indexOf(n);
      return i >= 0 ? primeros[i] : bajar(n);
    }));
    resto.catch(() => {}); // si falla, lo atiende el await de abajo
    motorEnVivo = new MotorViaje(ARCHIVOS_EN_VIVO, primeros);
    postMessage({ vivo: true });
    for (const m of cola.filter((c) => c.tipo === 'enVivoZona')) atender(m);
    cola = cola.filter((c) => c.tipo !== 'enVivoZona');
    const contenidos = await resto;
    // Este sale enseguida: las paradas y los recorridos ya leídos se reusan
    motor = new MotorViaje(ARCHIVOS, contenidos);
    contenidosCargados = contenidos;
    armarMotorHorarios = () => {
      const de = (n) => contenidosCargados[ARCHIVOS.indexOf(n)];
      const texto = (n) => new TextDecoder().decode(de(n));
      return new Motor(de('horarios.bin'), texto('recorridos.json'), texto('empresas.json'));
    };
    postMessage({ listo: true });
    for (const m of cola.splice(0)) atender(m);
    prepararDeAPoco();
  } catch (e) {
    postMessage({ listo: false, error: String(e && e.message || e) });
  }
}

// Lo pesado (horarios, calles, el planificador, los lugares y la tarjeta de parada) se arma por detrás, de a una parte
// y dejando pasar entre medio los pedidos que llegan (los ómnibus en vivo no esperan). Si algo se pide antes, se arma
// en ese momento
function prepararDeAPoco() {
  const pasos = [0, 1, 2, 3].map((p) => () => motor.preparar(p));
  pasos.push(() => { if (!motorHorarios) motorHorarios = armarMotorHorarios(); });
  const siguiente = () => {
    const paso = pasos.shift();
    if (!paso) return;
    try { paso(); } catch (e) { console.warn(e); }
    setTimeout(siguiente, 30);
  };
  setTimeout(siguiente, 300);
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
    } else if (tipo === 'proximos') {
      if (!motorHorarios) motorHorarios = armarMotorHorarios();
      const filas = motorHorarios.proximos(d.idParada, d.anio, d.mes, d.dia, d.minutoDelDia);
      valor = {
        aviso: motorHorarios.avisoDelDia(d.anio, d.mes, d.dia) ?? null,
        filas: Array.from(filas, (f) => ({
          linea: f.linea, destino: f.destino, empresa: f.empresa, suburbana: f.suburbana, minutos: f.minutos, horas: Array.from(f.horas),
        })),
      };
    } else if (tipo === 'enVivoParada') {
      const lineas = JSON.parse(motor.lineasDeParada(d.idParada));
      valor = JSON.parse(motor.enVivoDeParada(d.idParada, await busesDe(lineas), d.anio, d.mes, d.dia, d.minutoDelDia));
    } else if (tipo === 'enVivoLinea') {
      valor = JSON.parse(motor.busesDeLinea(d.linea, await busesDe([d.linea])));
    } else if (tipo === 'enVivoCerca') {
      const lineas = JSON.parse(motor.lineasCerca(d.lat, d.lon));
      valor = JSON.parse(motor.busesCerca(d.lat, d.lon, await busesDe(lineas)));
    } else if (tipo === 'enVivoZona') {
      // Los de lo que se ve del mapa (caja sur, oeste, norte, este)
      const m = motor || motorEnVivo;
      const lineas = JSON.parse(m.lineasEnZona(d.sur, d.oeste, d.norte, d.este));
      valor = JSON.parse(m.busesEnZona(d.sur, d.oeste, d.norte, d.este, await busesDe(lineas)));
    } else if (tipo === 'enVivoPlan') {
      const lineas = JSON.parse(motor.lineasDelPlan());
      valor = lineas.length ? JSON.parse(motor.enVivoDelPlan(await busesDe(lineas), d.anio, d.mes, d.dia, d.minutoDelDia)) : [];
    } else {
      throw new Error(`No sé hacer «${tipo}»`);
    }
    postMessage({ id, ok: true, valor });
  } catch (e) {
    postMessage({ id, ok: false, error: String(e && e.message || e) });
  }
}

onmessage = (e) => {
  if (motor || (motorEnVivo && e.data.tipo === 'enVivoZona')) atender(e.data);
  else cola.push(e.data);
};

cargar();
