// Armá tu viaje (local), etapa 2: Desde / Hasta con el buscador de la app, las opciones del planificador de la app y
// el paso a paso con el viaje dibujado en el mapa. El cálculo corre por detrás (viaje-worker.mjs).
import {
  mapa, mostrarEnPanel, alCargarEstilo, avisar, esc, ahoraEnMontevideo, obtenerUbicacion, ponerBuses, soloLosDe, cadaTanto,
  textoMinutosBus, agregarFlechas, agregarParadasEspeciales, paradaEspecial, ocultarParadas, ponerCarteles, oscuro,
} from './armar.js';
import { colorEnMapa, bordeDeLinea, grisDeLinea, cartelesDeOpciones } from './carteles.js';
import { tiemposDe, ordenar } from './tiempos.js';

// Los colores de las paradas del viaje (NombresDelMapa.kt de la app)
const VERDE_ORIGEN = '#24DBAA';
const NARANJA_BUS = '#F57C00';
const AMBAR_CAMBIO = '#F9A825';
const ROJO_DESTINO = '#C62828';

const $ = (s) => document.querySelector(s);
const MI_UBICACION = 'Mi ubicación';

import { pedir, cuandoEsteListo, estadoMotor } from './trabajador.js';

// ---------- Lo elegido en Desde y Hasta ----------
// { nombre, lngLat } (lngLat null = tu ubicación, se pide al buscar)
let desde = { nombre: MI_UBICACION, lngLat: null };
let hasta = null;
const campoDesde = $('#desde');
const campoHasta = $('#hasta');

function ponerLugar(cual, lugar) {
  if (cual === 'desde') { desde = lugar; campoDesde.value = lugar ? lugar.nombre : ''; }
  else { hasta = lugar; campoHasta.value = lugar ? lugar.nombre : ''; }
}

// ---------- Sugerencias mientras escribís ----------
const lista = $('#sugerencias');
let campoActivo = null;
let sugerencias = [];
let pedidoSugerencias = 0;
let temporizador = null;

const ICONO_TIPO = { parada: 'i-bus', lugar: 'i-pin', esquina: 'i-pin', direccion: 'i-pin', ubicacion: 'i-centrar' };

function mostrarSugerencias(items) {
  sugerencias = items;
  if (!items.length || !campoActivo) { lista.hidden = true; lista.innerHTML = ''; return; }
  lista.innerHTML = items.map((s, i) =>
    `<li role="option" data-i="${i}"><svg class="ic"><use href="#${ICONO_TIPO[s.tipo] || 'i-pin'}"/></svg>` +
    `<span><b>${esc(s.titulo)}</b>${s.detalle ? `<small>${esc(s.detalle)}</small>` : ''}</span></li>`).join('');
  // La lista va debajo del campo que se está escribiendo
  const campo = campoActivo.closest('.campo');
  lista.style.top = `${campo.offsetTop + campo.offsetHeight + 4}px`;
  lista.hidden = false;
}

async function buscarSugerencias(campo) {
  const texto = campo.value.trim();
  const miPedido = ++pedidoSugerencias;
  const fijas = campo === campoDesde ? [{ titulo: MI_UBICACION, detalle: '', tipo: 'ubicacion' }] : [];
  if (texto.length < 2) { mostrarSugerencias(fijas); return; }
  if (estadoMotor() === 'cargando') {
    mostrarSugerencias([{ titulo: 'Cargando el buscador…', detalle: 'Unos segundos, la primera vez', tipo: 'espera' }]);
    await cuandoEsteListo();
    if (miPedido !== pedidoSugerencias) return;
    if (estadoMotor() === 'error') { mostrarSugerencias([]); avisar('No se pudo cargar el buscador. Probá recargar la página.'); return; }
  }
  try {
    const encontrados = await pedir('buscar', { texto });
    if (miPedido !== pedidoSugerencias) return;
    mostrarSugerencias([...fijas, ...encontrados]);
    // Calle con número de puerta: además, el buscador de direcciones del Estado (puede tardar un poco)
    const direcciones = await pedir('direcciones', { texto });
    if (miPedido !== pedidoSugerencias || !direcciones.length) return;
    mostrarSugerencias([...fijas, ...direcciones, ...encontrados]);
  } catch (e) {
    console.error(e);
  }
}

for (const campo of [campoDesde, campoHasta]) {
  campo.addEventListener('focus', () => {
    campoActivo = campo;
    if (campo.value === MI_UBICACION) campo.select();
    buscarSugerencias(campo);
  });
  campo.addEventListener('input', () => {
    // Lo escrito ya no es el lugar elegido
    if (campo === campoDesde) desde = null; else hasta = null;
    clearTimeout(temporizador);
    temporizador = setTimeout(() => buscarSugerencias(campo), 140);
  });
  campo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !lista.hidden && sugerencias.length && sugerencias[0].tipo !== 'espera') {
      e.preventDefault();
      elegirSugerencia(0);
    } else if (e.key === 'Escape') {
      lista.hidden = true;
    }
  });
}
// Se cierra al tocar fuera (con un respiro para que el toque en la lista llegue)
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.buscador-viaje')) { lista.hidden = true; campoActivo = null; }
});
lista.addEventListener('pointerdown', (e) => e.preventDefault()); // que el campo no pierda el foco
lista.addEventListener('click', (e) => {
  const li = e.target.closest('li[data-i]');
  if (li) elegirSugerencia(Number(li.dataset.i));
});

function elegirSugerencia(i) {
  const s = sugerencias[i];
  if (!s || s.tipo === 'espera') return;
  const cual = campoActivo === campoDesde ? 'desde' : 'hasta';
  ponerLugar(cual, s.tipo === 'ubicacion' ? { nombre: MI_UBICACION, lngLat: null } : { nombre: s.titulo, lngLat: [s.lon, s.lat] });
  lista.hidden = true;
  campoActivo.blur();
  campoActivo = null;
  // Con los dos elegidos, busca solo (como la app)
  if (desde && hasta) buscarViaje();
  else if (cual === 'desde') campoHasta.focus();
}

document.querySelectorAll('[data-limpiar]').forEach((b) => b.onclick = () => {
  const cual = b.dataset.limpiar;
  ponerLugar(cual, null);
  (cual === 'desde' ? campoDesde : campoHasta).focus();
});

$('#invertir').onclick = () => {
  const a = desde, b = hasta;
  const textoA = campoDesde.value, textoB = campoHasta.value;
  desde = b; hasta = a;
  campoDesde.value = textoB; campoHasta.value = textoA;
  if (desde && hasta) buscarViaje();
};

$('#formViaje').onsubmit = (e) => { e.preventDefault(); buscarViaje(); };

// ---------- Buscar el viaje ----------
const resultado = $('#resultadoViaje');
const ayudaInicial = resultado.innerHTML;
let opciones = [];

// «Cancelar viaje» (pedido del usuario 2026-12-06: en la compu no había cómo sacar el viaje del mapa y volver a ver
// todos los ómnibus en vivo): borra el destino, las opciones y el dibujo, y vuelven las paradas y los ómnibus de la zona
const botonCancelar = $('#cancelarViaje');
botonCancelar.onclick = () => {
  pedidoViaje++; // si se estaba calculando un viaje, ya no se muestra
  pararElEnVivo();
  opciones = [];
  dibujar(null);
  ponerLugar('hasta', null);
  resultado.innerHTML = ayudaInicial;
  botonCancelar.hidden = true;
};
// Píldora de prioridades, como la app: 0 más rápido, 1 menos caminata, 2 menos trasbordos
let prioridad = 0;
const PRIORIDADES = ['Más rápido', 'Menos caminata', 'Menos trasbordos'];
let horaDeBusqueda = null; // minutoDelDia de cuando se buscó (las horas se cuentan desde ahí)

function mensaje(html) { resultado.innerHTML = `<p class="provisorio">${html}</p>`; }

let pedidoViaje = 0;
async function buscarViaje() {
  const miPedido = ++pedidoViaje;
  lista.hidden = true;
  if (!desde && campoDesde.value.trim()) { avisar('Elegí «Desde» de la lista.'); campoDesde.focus(); return; }
  if (!hasta) { avisar(campoHasta.value.trim() ? 'Elegí «Hasta» de la lista.' : 'Escribí a dónde vas.'); campoHasta.focus(); return; }
  if (!desde) desde = { nombre: MI_UBICACION, lngLat: null };
  botonCancelar.hidden = false;
  // El en vivo del viaje anterior ya no corresponde
  pararElEnVivo();
  let origen = desde.lngLat;
  let destino = hasta.lngLat;
  if (!origen || !destino) {
    // «Mi ubicación» puede estar en Desde o (después de ⇅) en Hasta
    mensaje('Buscando tu ubicación…');
    const aca = await obtenerUbicacion();
    if (miPedido !== pedidoViaje) return;
    if (!aca) { mensaje('Sin tu ubicación no puedo saber dónde estás: escribí el lugar en vez de «Mi ubicación».'); return; }
    origen = origen || aca;
    destino = destino || aca;
  }
  if (estadoMotor() === 'cargando') {
    mensaje('Cargando el planificador… (unos segundos, la primera vez)');
    await cuandoEsteListo();
    if (miPedido !== pedidoViaje) return;
    if (estadoMotor() === 'error') { mensaje('No se pudo cargar el planificador. Probá recargar la página.'); return; }
  }
  mensaje('Buscando las mejores opciones…');
  const ahora = ahoraEnMontevideo();
  let nuevas;
  try {
    nuevas = await pedir('planificar', {
      oLat: origen[1], oLon: origen[0], dLat: destino[1], dLon: destino[0], ...ahora, prioridad,
    });
  } catch (e) {
    console.error(e);
    if (miPedido === pedidoViaje) mensaje('Algo salió mal al buscar el viaje. Probá de nuevo.');
    return;
  }
  // Mientras se calculaba se pidió otro viaje: este ya no sirve
  if (miPedido !== pedidoViaje) return;
  opciones = nuevas;
  horaDeBusqueda = ahora.minutoDelDia;
  origenUsado = origen;
  destinoUsado = destino;
  mostrarOpciones();
  empezarEnVivo();
}
let origenUsado = null;
let destinoUsado = null;

// ---------- Horas y textos ----------
function hora(minDesdeAhora) {
  const m = ((horaDeBusqueda + minDesdeAhora) % 1440 + 1440) % 1440;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}
function duracion(min) {
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${min % 60 ? `${min % 60} min` : ''}`.trim();
}
function chapa(t) {
  return `<span class="chapa" style="background:${t.color};color:${t.colorTexto}">${esc(t.linea)}</span>`;
}
// Las horas de cada opción, con su ómnibus en vivo si hay (tiempos.js), y en qué orden se muestran (posiciones en
// `opciones`, que queda como vino: el motor las nombra por ese número)
let tiempos = [];
let orden = [];
let ordenadas = false; // ya se ordenaron con el en vivo: una sola vez, para que no se muevan mientras las leés
let desdeCalculo = 0; // minutos desde que se buscó, al llegar el último dato en vivo
const calcularTiempos = () => { tiempos = opciones.map((o, i) => tiemposDe(o, enVivo.get(i), desdeCalculo)); };

function salirTexto(i) {
  const t = tiempos[i];
  const falta = t.enVivo ? t.salir - desdeCalculo : t.salir;
  return falta <= 0 ? 'Salí ya' : `Salí en ${duracion(falta)}`;
}
// Con el trasbordo perdido no se sabe cuándo pasa el siguiente: es lo más temprano que se podría llegar
const duracionTexto = (t) => (t.pierde ? '+' : '') + duracion(t.llegada - t.salir);
const arribaDeOpcion = (i) => `<b class="duracion">${duracionTexto(tiempos[i])}</b>` +
  `<span class="horas">${hora(tiempos[i].salir)} – ${hora(tiempos[i].llegada)}${tiempos[i].pierde ? ' o más' : ''}</span>`;

// ---------- Las opciones ----------
function mostrarOpciones() {
  desdeCalculo = 0;
  ordenadas = false;
  orden = opciones.map((_, i) => i);
  calcularTiempos();
  if (!opciones.length) {
    dibujar(null);
    mensaje('No encontré cómo llegar saliendo ahora (puede que a esta hora no haya ómnibus cerca). Probá con otro punto de partida.');
    return;
  }
  resultado.innerHTML = '<div class="prioridades">' +
    PRIORIDADES.map((p, i) => `<button class="pildora-sentido${i === prioridad ? ' elegida' : ''}" data-prioridad="${i}">${p}</button>`).join('') +
    '</div><h3 class="titulo-opciones">Opciones · saliendo ahora</h3>' + opciones.map((o, i) => {
    const pasos = o.tramos.map((t) => t.tipo === 'omnibus'
      ? (t.sinBajarse ? `<span class="sigue" title="Sigue el mismo ómnibus">=</span>${chapa(t)}` : chapa(t))
      : `<span class="a-pie"><svg class="ic"><use href="#i-caminar"/></svg>${t.minutos}</span>`)
      .filter((p, j, a) => !(p.startsWith('<span class="a-pie"') && /<\/svg>0<\/span>$/.test(p)))
      .join('<span class="flecha">›</span>');
    return `<button class="opcion" data-i="${i}">` +
      `<div class="opcion-arriba" data-arriba="${i}">${arribaDeOpcion(i)}</div>` +
      `<div class="opcion-pasos">${pasos}</div>` +
      `<div class="opcion-pie" data-pie="${i}">${pieOpcion(o, i)}</div>` +
      '</button>';
  }).join('') + '<p class="pie-tarjeta">Según los horarios de la Intendencia y del Ministerio de Transporte.</p>';
  resultado.querySelectorAll('[data-prioridad]').forEach((b) => b.onclick = () => {
    prioridad = Number(b.dataset.prioridad);
    buscarViaje();
  });
  resultado.querySelectorAll('.opcion').forEach((b) => {
    b.onclick = () => abrirPasoAPaso(Number(b.dataset.i));
    b.onmouseenter = () => dibujar(opciones[Number(b.dataset.i)]);
  });
  dibujar(opciones[0], true);
  // #opcion=N abre ese paso a paso (para probar sin tocar)
  const m = /opcion=(\d+)/.exec(location.hash);
  if (m && opciones[Number(m[1])]) abrirPasoAPaso(Number(m[1]));
}

function avisoTrasbordo(i) {
  if (tiempos[i].pierde) return 'Viene atrasado: perdés el trasbordo y hay que esperar el siguiente';
  const v = enVivo.get(i);
  return v?.alcanzable && v.trasbordoEnRiesgo ? 'Viene atrasado: podés perder el trasbordo' : '';
}

// El pie de una opción: «Salí en…» o, si hay un ómnibus en vivo, cuándo llega a tu parada (como la app)
function pieOpcion(o, i) {
  const primero = o.tramos.find((t) => t.tipo === 'omnibus');
  const desdeDonde = primero ? ` · desde ${esc(primero.subida)}` : '';
  const v = enVivo.get(i);
  if (!v) return `<b>${salirTexto(i)}</b>${desdeDonde}`;
  const etiqueta = '<span class="etiqueta-vivo"><i></i>en vivo</span>';
  if (!v.alcanzable) {
    return `<span class="no-llegas">El ${esc(v.linea)} pasa en ${v.llegaEnMin} min: no llegás</span> ${etiqueta}<br>` +
      `<b>${salirTexto(i)}</b>${desdeDonde}`;
  }
  const aviso = avisoTrasbordo(i);
  return `<b class="minutos en-vivo">${esc(v.linea)} llega en ${v.llegaEnMin === 0 ? 'menos de 1' : v.llegaEnMin} min</b> ${etiqueta}` +
    `${aviso ? `<br><span class="no-llegas">${aviso}</span>` : ''}${desdeDonde}`;
}

// ---------- En vivo (etapa 4): el primer ómnibus de cada opción, cada 30 s ----------
let enVivo = new Map(); // índice de la opción → dato en vivo
let pararEnVivo = null;
let planDelEnVivo = 0;
const CADA_MS_PLAN = 30000;
const MAXIMO_EN_VIVO_MIN = 60; // después de una hora el plan ya no sirve: no se pregunta más

function pararElEnVivo() {
  if (pararEnVivo) pararEnVivo();
  pararEnVivo = null;
  planDelEnVivo++;
  enVivo = new Map();
  mostrarBusDelPlan(); // saca el ómnibus y su camino (queda la venida del recorrido)
}

function empezarEnVivo() {
  pararElEnVivo();
  if (!opciones.some((o) => o.tramos.some((t) => t.tipo === 'omnibus'))) return;
  const miPlan = ++planDelEnVivo;
  const empezo = Date.now();
  pararEnVivo = cadaTanto(async () => {
    if (Date.now() - empezo > MAXIMO_EN_VIVO_MIN * 60000) { pararEnVivo(); return; }
    const ahora = ahoraEnMontevideo();
    const lista = await pedir('enVivoPlan', ahora);
    if (miPlan !== planDelEnVivo) return;
    enVivo = new Map(lista.map((v) => [v.opcion, v]));
    desdeCalculo = (ahora.minutoDelDia - horaDeBusqueda + 1440) % 1440; // también si pasó la medianoche
    calcularTiempos();
    resultado.querySelectorAll('[data-arriba]').forEach((el) => { el.innerHTML = arribaDeOpcion(Number(el.dataset.arriba)); });
    resultado.querySelectorAll('[data-pie]').forEach((el) => {
      const i = Number(el.dataset.pie);
      if (opciones[i]) el.innerHTML = pieOpcion(opciones[i], i);
    });
    document.querySelectorAll('[data-paso-a-paso]').forEach((el) => { el.innerHTML = pasoAPaso(Number(el.dataset.pasoAPaso)); });
    if (!ordenadas && lista.length) ordenarConEnVivo();
    mostrarBusDelPlan();
  }, CADA_MS_PLAN);
}

// Con el primer dato en vivo, la que llega antes pasa adelante (como la app)
function ordenarConEnVivo() {
  ordenadas = true;
  const primera = opciones[orden[0]];
  const nuevo = ordenar(opciones, tiempos, prioridad);
  if (nuevo.every((i, n) => i === orden[n])) return;
  orden = nuevo;
  const conFoco = document.activeElement;
  const pie = resultado.querySelector('.pie-tarjeta');
  for (const i of orden) pie.before(resultado.querySelector(`.opcion[data-i="${i}"]`));
  if (conFoco?.matches('.opcion')) conFoco.focus({ preventScroll: true });
  // En el mapa también, salvo que estés mirando otra o en el paso a paso
  if (verOtras && dibujado === primera && opciones[orden[0]] !== primera) dibujar(opciones[orden[0]], true);
}

// En el paso a paso, debajo del primer ómnibus
function textoVivoPaso(i) {
  const v = enVivo.get(i);
  if (!v) return '';
  return v.alcanzable
    ? `<span class="etiqueta-vivo"><i></i>en vivo</span> llega en ${v.llegaEnMin === 0 ? 'menos de 1' : v.llegaEnMin} min${v.coche ? ` (coche ${v.coche})` : ''}`
    : `<span class="etiqueta-vivo"><i></i>en vivo</span> el que viene pasa en ${v.llegaEnMin} min: no llegás`;
}

// En el mapa: el ómnibus que viene a buscarte en la opción que se ve (gris si no llegás)
function mostrarBusDelPlan() {
  const i = opciones.indexOf(dibujado);
  const v = enVivo.get(i);
  // Con los minutos debajo; el que no alcanzás, gris y «no llegás» (si no, parecía el tuyo)
  // (sin `camino`: acá es por dónde viene hasta tu parada, no el deslizamiento del ómnibus)
  const { camino, ...bus } = v || {};
  ponerBuses('plan', v ? [{ ...bus, gris: !v.alcanzable, texto: v.alcanzable ? textoMinutosBus(v.llegaEnMin) : 'no llegás' }] : []);
  mapa.getSource('viaje-venida')?.setData(geojsonVenida(dibujado, v));
  // Apareció el ómnibus de la opción encuadrada: encuadrar de nuevo con él adentro
  if (v && dibujado && dibujado === encuadrada && !encuadroConBus) encuadrarOpcion(dibujado);
}

// ---------- Paso a paso ----------
// Se vuelve a armar con cada dato en vivo
function pasoAPaso(i) {
  const o = opciones[i];
  const tiempo = tiempos[i];
  if (!o || !tiempo) return '';
  const filas = [];
  filas.push(paso('inicio', `<b>Salí de ${esc(desde?.nombre)}</b>`, hora(tiempo.salir)));
  const primerOmnibus = o.tramos.find((t) => t.tipo === 'omnibus');
  for (const [n, t] of o.tramos.entries()) {
    const horas = tiempo.tramos[n]; // null: después de un trasbordo perdido no se sabe a qué hora pasa
    const bajada = `bajate en ${esc(t.bajada)}${horas ? ` ≈ ${hora(horas.llegada)}` : ''}`;
    if (t.tipo === 'caminata') {
      if (t.minutos <= 0 && t.metros < 30) continue;
      filas.push(paso('caminata', `Caminá ${duracion(Math.max(1, t.minutos))} <span class="metros">(${t.metros} m)</span>` +
        `<small>hasta ${t.hasta ? esc(t.hasta) : 'tu destino'}</small>`));
    } else if (t.sinBajarse) {
      filas.push(paso('omnibus', `${chapa(t)} <b>Quedate arriba</b><small>En la terminal el mismo ómnibus sigue como ${esc(t.linea)} → ${esc(t.destino)}` +
        `${t.puedeSerElMismo ? '. Si te hacen bajar, esperá el siguiente en la misma parada' : ''}</small>` +
        `<small>${t.paradas} paradas · ${bajada}</small>`, '', t.color));
    } else {
      const enVivoEste = t === primerOmnibus && tiempo.enVivo;
      const cuando = !horas ? `: esperá el siguiente (el de las ${hora(t.salidaMin)} no lo alcanzás)`
        : enVivoEste ? ` ≈ <b>${hora(horas.salida)}</b>${horas.salida !== t.salidaMin ? ` (horario ${hora(t.salidaMin)})` : ''}`
          : ` a las <b>${hora(horas.salida)}</b>`;
      filas.push(paso('omnibus', `${chapa(t)} <b>→ ${esc(t.destino || 'su destino')}</b>` +
        `<small>Tomalo en ${esc(t.subida)}${cuando}</small>` +
        (t === primerOmnibus ? `<small class="vivo-paso">${textoVivoPaso(i)}</small>` : '') +
        (t === primerOmnibus && avisoTrasbordo(i) ? `<small class="no-llegas">${avisoTrasbordo(i)}</small>` : '') +
        `<small>${t.paradas} ${t.paradas === 1 ? 'parada' : 'paradas'} · ${bajada}</small>` +
        (t.suburbana ? '<small>Suburbana: según el horario del Ministerio</small>' : ''), '', t.color));
    }
  }
  const llegas = `${tiempo.pierde ? '' : '≈ '}${hora(tiempo.llegada)}${tiempo.pierde ? ' o más' : ''}`;
  filas.push(paso('fin', `<b>Llegás a ${esc(hasta?.nombre)}</b>`, llegas));
  return `<div class="encabezado-paso"><b class="duracion">${duracionTexto(tiempo)}</b>` +
    `<span class="horas">${salirTexto(i)} · llegás ${llegas}</span></div>` +
    `<ol class="pasos">${filas.join('')}</ol>`;
}

function abrirPasoAPaso(i) {
  const o = opciones[i];
  mostrarEnPanel(
    `<div data-paso-a-paso="${i}">${pasoAPaso(i)}</div>` +
    '<button class="ir-aca" id="compartirViaje"><svg class="ic"><use href="#i-compartir"/></svg> Compartir este viaje</button>' +
    '<p class="pie-tarjeta">Horas estimadas. En la app, el viaje en curso te avisa cuándo bajarte.</p>',
    // Con ←, el mapa vuelve a la primera opción; si otra cosa ocupó el panel (una parada, una línea), no se mueve
    (reemplazado) => { verOtras = true; dibujar(opciones[orden[0]], !reemplazado); },
  );
  verOtras = false;
  dibujar(o, true);
  $('#compartirViaje').onclick = compartir;
}

// El mismo enlace que arma la app (https://www.tearrimo.app/viaje?o=lat,lon&on=…&d=…&dn=…): abre la app si la
// tienen, y si no esta página con el viaje
async function compartir() {
  const coords = ([lon, lat]) => `${lat.toFixed(5)},${lon.toFixed(5)}`;
  const datos = new URLSearchParams({ o: coords(origenUsado), on: desde.nombre === MI_UBICACION ? 'Punto de partida' : desde.nombre,
    d: coords(destinoUsado), dn: hasta.nombre === MI_UBICACION ? 'Destino' : hasta.nombre });
  const enlace = `https://www.tearrimo.app/viaje?${datos}`;
  const texto = `Cómo llegar a ${hasta.nombre} en ómnibus`;
  try {
    if (navigator.share) { await navigator.share({ title: texto, url: enlace }); return; }
    await navigator.clipboard.writeText(enlace);
    avisar('Enlace copiado: pegalo donde quieras.');
  } catch (e) {
    if (e && e.name !== 'AbortError') avisar('No se pudo compartir.');
  }
}

function paso(tipo, html, horaTexto = '', color = '') {
  const icono = tipo === 'caminata' ? '<svg class="ic"><use href="#i-caminar"/></svg>'
    : tipo === 'omnibus' ? '<svg class="ic"><use href="#i-bus"/></svg>'
      : `<span class="punto-paso ${tipo}"></span>`;
  return `<li class="paso ${tipo}" style="${color ? `--color-linea:${color}` : ''}">` +
    `<div class="icono-paso">${icono}</div><div class="texto-paso">${html}</div>` +
    `${horaTexto ? `<div class="hora-paso">${horaTexto}</div>` : ''}</li>`;
}

// ---------- El viaje en el mapa ----------
let dibujado = null;

// Con la lista de opciones a la vista, las demás van en gris con su número (tocarlo la elige); en el paso a paso, solo esa
let verOtras = true;
const omnibusDe = (o) => o.tramos.filter((t) => t.tipo === 'omnibus' && t.puntos.length > 1);
const otrasOpciones = () => (dibujado && verOtras ? opciones.filter((o) => o !== dibujado) : []);
function geojsonOtras() {
  return { type: 'FeatureCollection', features: otrasOpciones().flatMap(omnibusDe).map((t) => (
    { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: t.puntos } })) };
}
function dibujarOtras() {
  mapa.getSource('viaje-otras')?.setData(geojsonOtras());
  ponerCarteles('viaje', dibujado ? cartelesDeOpciones(otrasOpciones().map((o) => ({
    opcion: opciones.indexOf(o), texto: omnibusDe(o).map((t) => t.linea).join(' › '), tramos: omnibusDe(o).map((t) => t.puntos),
  })).filter((o) => o.texto), dibujado.tramos.map((t) => t.puntos)) : null);
  // En la lista, cuál es la de color
  resultado.querySelectorAll('.opcion').forEach((b) => b.classList.toggle('en-el-mapa', opciones[Number(b.dataset.i)] === dibujado));
}
document.addEventListener('opcion-del-mapa', (e) => {
  const o = opciones[e.detail];
  if (!o) return;
  dibujar(o);
  resultado.querySelector(`.opcion[data-i="${e.detail}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
});

function geojsonDe(o) {
  const features = [];
  if (!o) return { type: 'FeatureCollection', features };
  for (const t of o.tramos) {
    if (t.puntos.length < 2) continue;
    features.push({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: t.puntos },
      properties: t.tipo === 'omnibus'
        ? { tipo: 'omnibus', color: colorEnMapa(t.color, oscuro), borde: bordeDeLinea(t.color, oscuro) }
        : { tipo: 'caminata' },
    });
  }
  // Las paradas del viaje, como la app (MapaScreen, «cómo llegar»): las del medio del color de su línea, sin borde; la
  // subida al primer ómnibus con borde verde, los trasbordos naranja, donde el mismo ómnibus cambia de cartel ámbar y la
  // bajada roja si tu destino es esa parada
  const buses = o.tramos.filter((t) => t.tipo === 'omnibus' && t.enParadas?.length);
  const primeroT = o.tramos[0];
  const ultimoT = o.tramos[o.tramos.length - 1];
  // Sin caminar (o casi) al principio / al final: salís de la parada / tu destino es la parada
  const origenEnParada = !!primeroT && (primeroT.tipo === 'omnibus' || primeroT.metros < 15);
  const destinoEnParada = !!ultimoT && (ultimoT.tipo === 'omnibus' || ultimoT.metros < 15);
  const especiales = new Set(buses.flatMap((b) => [...(b.sinBajarse ? [] : [b.idSubida]), b.idBajada]));
  const vistas = new Set();
  const conId = (f, id) => { f.properties.id = id; return f; };
  for (const b of buses) {
    for (const [id, lon, lat] of b.enParadas.slice(b.sinBajarse ? 0 : 1, -1)) {
      if (especiales.has(id) || vistas.has(id)) continue;
      vistas.add(id);
      features.push(conId(paradaEspecial(lon, lat, colorEnMapa(b.color, oscuro)), id));
    }
  }
  buses.forEach((b, i) => {
    if (!b.sinBajarse) {
      const [id, lon, lat] = b.enParadas[0];
      features.push(conId(paradaEspecial(lon, lat, colorEnMapa(b.color, oscuro), i === 0 ? VERDE_ORIGEN : NARANJA_BUS), id));
    }
    const [id, lon, lat] = b.enParadas[b.enParadas.length - 1];
    const papel = buses[i + 1]?.sinBajarse ? AMBAR_CAMBIO : i === buses.length - 1 && destinoEnParada ? ROJO_DESTINO : NARANJA_BUS;
    features.push(conId(paradaEspecial(lon, lat, colorEnMapa(b.color, oscuro), papel), id));
  });
  // De dónde salís y adónde vas: un punto, salvo que sea la misma parada donde subís / te bajás
  const primero = primeroT?.puntos[0] || origenUsado;
  const ultimo = ultimoT?.puntos[ultimoT.puntos.length - 1] || destinoUsado;
  if (primero && !origenEnParada) features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: primero }, properties: { tipo: 'origen' } });
  if (ultimo && !destinoEnParada) features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: ultimo }, properties: { tipo: 'destino' } });
  return { type: 'FeatureCollection', features };
}

function agregarCapasViaje() {
  if (mapa.getSource('viaje')) return;
  mapa.addSource('viaje', { type: 'geojson', data: geojsonDe(dibujado) });
  const antes = mapa.getLayer('paradas') ? 'paradas' : undefined;
  const ancho = (a, b, c) => ['interpolate', ['linear'], ['zoom'], 11, a, 14, b, 17, c];
  // Las otras opciones: grises, debajo de todo
  mapa.addSource('viaje-otras', { type: 'geojson', data: geojsonOtras() });
  for (const [id, color, anchos] of [['viaje-otras-borde', bordeDeLinea(grisDeLinea(oscuro), oscuro), ancho(3.5, 5.5, 8)],
    ['viaje-otras', grisDeLinea(oscuro), ancho(2, 3.5, 5)]]) {
    mapa.addLayer({
      id, type: 'line', source: 'viaje-otras', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': color, 'line-width': anchos },
    }, antes);
  }
  // Por dónde viene el ómnibus hasta tu parada: semitransparente y sin borde, debajo de todo (como la app)
  mapa.addSource('viaje-venida', { type: 'geojson', data: geojsonVenida(dibujado, enVivo.get(opciones.indexOf(dibujado))) });
  mapa.addLayer({
    id: 'viaje-venida', type: 'line', source: 'viaje-venida',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': ['get', 'color'], 'line-width': ancho(2.5, 4, 6), 'line-opacity': 0.45 },
  }, antes);
  mapa.addLayer({
    id: 'viaje-caminata', type: 'line', source: 'viaje', filter: ['==', ['get', 'tipo'], 'caminata'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#7E7E7E', 'line-width': ancho(2, 3, 5), 'line-dasharray': [0.1, 2] },
  }, antes);
  mapa.addLayer({
    id: 'viaje-borde', type: 'line', source: 'viaje', filter: ['==', ['get', 'tipo'], 'omnibus'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': ['get', 'borde'], 'line-width': ancho(4, 6.5, 9) },
  }, antes);
  mapa.addLayer({
    id: 'viaje-omnibus', type: 'line', source: 'viaje', filter: ['==', ['get', 'tipo'], 'omnibus'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': ['get', 'color'], 'line-width': ancho(2.5, 4, 6) },
  }, antes);
  agregarFlechas('viaje-flechas', 'viaje', ['==', ['get', 'tipo'], 'omnibus']);
  agregarParadasEspeciales('viaje-paradas', 'viaje');
  // De dónde salís (verde) y adónde vas (rojo), como la app
  mapa.addLayer({
    id: 'viaje-puntos', type: 'circle', source: 'viaje', filter: ['all', ['==', ['geometry-type'], 'Point'], ['has', 'tipo']],
    paint: {
      'circle-radius': 9,
      'circle-color': ['match', ['get', 'tipo'], 'origen', VERDE_ORIGEN, ROJO_DESTINO],
      'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2,
    },
  });
  // Al cambiar claro/oscuro las capas nacen visibles: con un viaje, las demás paradas se vuelven a esconder
  ocultarParadas('viaje', !!dibujado);
}
alCargarEstilo(agregarCapasViaje);

// El encuadre: la opción que se encuadró y si ya incluía su ómnibus en vivo. Cuando aparece el ómnibus de esa opción,
// se encuadra UNA vez más para incluirlo (como la app, MapaScreen.kt: hayOmnibusEnVivo)
let encuadrada = null;
let encuadroConBus = false;

function dibujar(o, encuadrar = false) {
  dibujado = o;
  const fuente = mapa.getSource('viaje');
  if (fuente) fuente.setData(geojsonDe(o));
  dibujarOtras();
  soloLosDe('plan', !!o);
  // Con un viaje en el mapa, solo sus paradas (como la app; pedido del usuario 2026-12-06)
  ocultarParadas('viaje', !!o);
  if (encuadrar) { encuadrada = o; encuadroConBus = false; }
  mostrarBusDelPlan();
  if (!o || !encuadrar) return;
  encuadrarOpcion(o);
}

function encuadrarOpcion(o) {
  const v = enVivo.get(opciones.indexOf(o));
  const todos = [...o.tramos.flatMap((t) => t.puntos), ...(v ? [[v.lon, v.lat]] : [])];
  if (!todos.length) return;
  if (v) encuadroConBus = true;
  const caja = todos.reduce((b, p) => [[Math.min(b[0][0], p[0]), Math.min(b[0][1], p[1])], [Math.max(b[1][0], p[0]), Math.max(b[1][1], p[1])]],
    [[todos[0][0], todos[0][1]], [todos[0][0], todos[0][1]]]);
  mapa.fitBounds(caja, { padding: margenesMapa(), maxZoom: 16, duration: 600 });
}

// La línea tenue de venida (como la app): el recorrido del primer ómnibus desde donde arranca hasta tu parada y, si el
// que viene a buscarte llega a tiempo, por dónde viene (si viene terminando otro recorrido), en el color de la línea
function geojsonVenida(o, v) {
  const features = [];
  const primero = o?.tramos.find((t) => t.tipo === 'omnibus');
  const linea = (puntos, color) => {
    if (puntos && puntos.length > 1) features.push({ type: 'Feature', properties: { color: colorEnMapa(color, oscuro) }, geometry: { type: 'LineString', coordinates: puntos } });
  };
  if (primero) linea(primero.venida, primero.color);
  if (v && v.alcanzable && primero) linea(v.camino, primero.color);
  return { type: 'FeatureCollection', features };
}

// Lo que tapa el panel: en la compu a la izquierda, en el celular la hoja de abajo
function margenesMapa() {
  const panel = $('#panel').getBoundingClientRect();
  if (innerWidth <= 760) return { top: 80, bottom: innerHeight - panel.top + 24, left: 32, right: 32 };
  return { top: 90, bottom: 40, left: panel.right + 40, right: 90 };
}

// ---------- «¿Cómo llego acá?» desde el mapa ----------
let globo = null;
function ofrecerIrAca(lngLat) {
  if (globo) globo.remove();
  const el = document.createElement('div');
  el.innerHTML = '<button class="ir-aca globo-boton">¿Cómo llego acá?</button>';
  el.querySelector('button').onclick = () => {
    globo.remove();
    irA({ nombre: 'Punto en el mapa', lngLat: [lngLat.lng, lngLat.lat] });
  };
  globo = new maplibregl.Popup({ closeButton: false, offset: 8, className: 'globo-ir' }).setLngLat(lngLat).setDOMContent(el).addTo(mapa);
}
mapa.on('contextmenu', (e) => ofrecerIrAca(e.lngLat));
// En el celular: mantener apretado
let apretado = null;
mapa.on('touchstart', (e) => {
  if (e.originalEvent.touches.length !== 1) return;
  const lngLat = e.lngLat;
  clearTimeout(apretado);
  apretado = setTimeout(() => ofrecerIrAca(lngLat), 600);
});
for (const ev of ['touchend', 'touchmove', 'touchcancel', 'movestart']) mapa.on(ev, () => clearTimeout(apretado));

function irA(lugar) {
  ponerLugar('hasta', lugar);
  // Volver a la pestaña Viaje si estaba en otra cosa
  if (!$('#vista-viaje').classList.contains('activa')) {
    document.querySelector('.pestana[data-pestana="viaje"]').click();
  }
  buscarViaje();
}

// La tarjeta de parada tiene «¿Cómo llego acá?» (armar.js)
document.addEventListener('click', (e) => {
  const b = e.target.closest('.ir-aca[data-lat]');
  if (!b) return;
  irA({ nombre: b.dataset.nombre, lngLat: [Number(b.dataset.lon), Number(b.dataset.lat)] });
});

// ---------- Viaje que llega en la dirección (los enlaces que comparte la app: ?o=lat,lon&on=…&d=lat,lon&dn=…) ----------
function puntoDe(texto) {
  const partes = (texto || '').split(',').map(Number);
  if (partes.length !== 2 || partes.some((x) => !Number.isFinite(x))) return null;
  const [lat, lon] = partes;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return [lon, lat];
}
const datosDeLaDireccion = new URLSearchParams(location.search);
const destinoCompartido = puntoDe(datosDeLaDireccion.get('d'));
if (destinoCompartido) {
  const origenCompartido = puntoDe(datosDeLaDireccion.get('o'));
  if (origenCompartido) ponerLugar('desde', { nombre: datosDeLaDireccion.get('on') || 'Punto de partida', lngLat: origenCompartido });
  ponerLugar('hasta', { nombre: datosDeLaDireccion.get('dn') || 'Destino', lngLat: destinoCompartido });
  buscarViaje();
}

export { pedir, cuandoEsteListo, estadoMotor, chapa, margenesMapa, irA };
