// Los ómnibus en vivo se dibujan en una lámina transparente encima del mapa, y no como una capa más: así, cuando uno
// avanza, se vuelve a dibujar solo la lámina y no las calles con sus nombres. Como capa, el mapa los borraba y los hacía
// aparecer de a poco en cada paso (parpadeaban) y trababan la carga de las calles (2026-12-28).

const LETRA_TEXTO = (px) => `700 ${px}px Jakarta, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
const ALTO_CHAPA = 22.4;
const REVISAR_TEXTOS_MS = 2000;

/** ¿Se pisan dos cajas {x1, y1, x2, y2}? */
export const sePisan = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;

/**
 * De [cosas] ({clave, caja}, la más importante primero), las claves que se pueden mostrar sin pisarse entre ellas ni pisar
 * [ocupadas] ({clave, caja}; la propia no cuenta). Las que ya se veían ([antes]) tienen prioridad: así no se turnan.
 */
export function sinPisarse(cosas, ocupadas = [], antes = new Set()) {
  const puestas = [];
  const visibles = new Set();
  for (const c of [...cosas.filter((x) => antes.has(x.clave)), ...cosas.filter((x) => !antes.has(x.clave))]) {
    if (ocupadas.some((o) => o.clave !== c.clave && sePisan(o.caja, c.caja))) continue;
    if (puestas.some((p) => sePisan(p, c.caja))) continue;
    puestas.push(c.caja);
    visibles.add(c.clave);
  }
  return visibles;
}

/** Qué parte de la más chica de dos cajas queda tapada por la otra (0 = no se tocan, 1 = entera). */
export function parteTapada(a, b) {
  const an = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
  const al = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
  if (an <= 0 || al <= 0) return 0;
  return (an * al) / Math.min((a.x2 - a.x1) * (a.y2 - a.y1), (b.x2 - b.x1) * (b.y2 - b.y1));
}

// De cerca, una chapita se esconde cuando otra la tapa más que ESCONDER, y vuelve recién cuando la tapa menos que VOLVER:
// con un solo límite, dos que van juntas aparecían y desaparecían a cada paso
const ESCONDER = 0.3;
const VOLVER = 0.1;
/**
 * De [chapas] ({clave, caja, fija}, la más importante primero), las claves de las que se ven. Las fijas, siempre. Después
 * tienen prioridad las que ya se veían ([antes]).
 */
export function sinTaparse(chapas, antes = new Set()) {
  const puestas = [];
  const visibles = new Set();
  const poner = (c) => { puestas.push(c.caja); visibles.add(c.clave); };
  const entra = (c, limite) => puestas.every((p) => parteTapada(p, c.caja) <= limite);
  const sueltas = chapas.filter((c) => !c.fija);
  chapas.filter((c) => c.fija).forEach(poner);
  for (const c of sueltas) if (antes.has(c.clave) && entra(c, ESCONDER)) poner(c);
  for (const c of sueltas) if (!antes.has(c.clave) && entra(c, VOLVER)) poner(c);
  return visibles;
}

/**
 * [verBuses](ahora) da los ómnibus con su lugar de este momento, el más importante primero: {clave, punto, icono, lejos
 * (chica, y si dos se pisan una sola), fija (se ve siempre), conTexto, texto, tamano, alLado, correr, tapanTexto}.
 * [dibujo](icono) da {lienzo, d, margen} (d = píxeles del dibujo por píxel de pantalla; margen = lo que sobra de cada lado
 * de la chapita, para la punta). [tapado]() da las cajas de pantalla donde no se dibuja (los nombres de
 * las puntas de una línea van arriba de los ómnibus). [esOscuro]() es el tema.
 */
export function crearLamina(mapa, { verBuses, dibujo, tapado, esOscuro }) {
  const lienzo = document.createElement('canvas');
  lienzo.setAttribute('aria-hidden', 'true');
  lienzo.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none';
  mapa.getCanvas().after(lienzo);
  const c = lienzo.getContext('2d');
  let enPantalla = []; // lo último dibujado, de abajo hacia arriba (para saber cuál se tocó)
  let chapasVistas = new Set();
  let textosVistos = new Set();
  let textosRevisados = -Infinity;
  let zoomDeTextos = null;
  const textos = new Map();

  // Cada texto con su borde se dibuja una vez y después se copia
  function dibujoTexto(texto, px, d, oscuro) {
    const nombre = `${d}|${px}|${oscuro ? 1 : 0}|${texto}`;
    let t = textos.get(nombre);
    if (t) return t;
    if (textos.size > 800) textos.clear();
    const l = document.createElement('canvas');
    const k = l.getContext('2d');
    k.font = LETRA_TEXTO(px);
    const ancho = Math.ceil(k.measureText(texto).width) + 6;
    const alto = Math.ceil(px * 1.3) + 6;
    l.width = ancho * d; l.height = alto * d;
    k.scale(d, d);
    k.font = LETRA_TEXTO(px);
    k.textBaseline = 'middle'; k.lineJoin = 'round'; k.lineWidth = 4;
    k.strokeStyle = oscuro ? '#000000' : '#FFFFFF';
    k.fillStyle = oscuro ? '#FFFFFF' : '#263238';
    k.strokeText(texto, 3, alto / 2);
    k.fillText(texto, 3, alto / 2);
    t = { lienzo: l, ancho, alto };
    textos.set(nombre, t);
    return t;
  }

  function dibujar({ datosNuevos = false } = {}) {
    const ahora = performance.now();
    const dpr = window.devicePixelRatio || 1;
    const an = mapa.getCanvas().clientWidth;
    const al = mapa.getCanvas().clientHeight;
    if (lienzo.width !== Math.round(an * dpr) || lienzo.height !== Math.round(al * dpr)) {
      lienzo.width = Math.round(an * dpr); lienzo.height = Math.round(al * dpr);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, an, al);
    const zoom = mapa.getZoom();
    const oscuro = esOscuro();
    const d = Math.max(2, Math.ceil(dpr));
    const chica = Math.min(1, 0.72 + (Math.max(0, zoom - 12) / 2) * 0.28); // de lejos (hasta el zoom 14), más chicas

    let lista = verBuses(ahora).map((b) => {
      const p = mapa.project(b.punto);
      const dib = dibujo(b.icono);
      const escala = (b.lejos ? chica : 1) / dib.d;
      const w = dib.lienzo.width * escala;
      const h = dib.lienzo.height * escala;
      return { ...b, x: p.x, y: p.y, dib, w, h, caja: { x1: p.x - w / 2, y1: p.y - h / 2, x2: p.x + w / 2, y2: p.y + h / 2 } };
    });
    // Se decide con todos, también los de afuera de la pantalla: si no, al mover el mapa cambiaría cuál se ve
    if (lista.some((b) => b.lejos)) {
      const quedan = sinPisarse(lista.filter((b) => b.lejos));
      lista = lista.filter((b) => !b.lejos || quedan.has(b.clave));
    }
    // De cerca se pueden rozar, pero si una tapa bastante a otra se ve una sola (sin contar la punta)
    chapasVistas = sinTaparse(lista.map((b) => {
      const m = b.dib.margen * (b.w / b.dib.lienzo.width);
      return {
        clave: b.clave, fija: b.fija || b.lejos,
        caja: { x1: b.caja.x1 + m, y1: b.caja.y1 + m, x2: b.caja.x2 - m, y2: b.caja.y2 - m },
      };
    }), chapasVistas);
    lista = lista.filter((b) => chapasVistas.has(b.clave));

    // Los textos que entran sin pisarse. No en cada paso: si no, dos que se cruzan titilan
    const conTexto = lista.filter((b) => b.conTexto && b.texto);
    for (const b of conTexto) {
      const t = dibujoTexto(b.texto, b.tamano, d, oscuro);
      const x = b.alLado ? b.x + b.correr * b.tamano - 3 : b.x - t.ancho / 2;
      const y = b.alLado ? b.y - t.alto / 2 : b.y + b.correr * b.tamano - 3;
      b.dibTexto = { t, x, y };
    }
    if (datosNuevos || ahora - textosRevisados > REVISAR_TEXTOS_MS || Math.abs(zoom - zoomDeTextos) > 0.2) {
      const chapas = lista.filter((b) => b.tapanTexto)
        .map((b) => ({ clave: b.clave, caja: { x1: b.x - b.w / 2, y1: b.y - ALTO_CHAPA / 2, x2: b.x + b.w / 2, y2: b.y + ALTO_CHAPA / 2 } }));
      textosVistos = sinPisarse(conTexto.map((b) => ({
        clave: b.clave,
        caja: { x1: b.dibTexto.x + 1, y1: b.dibTexto.y + 4, x2: b.dibTexto.x + b.dibTexto.t.ancho - 1, y2: b.dibTexto.y + b.dibTexto.t.alto - 3 },
      })), chapas, textosVistos);
      textosRevisados = ahora;
      zoomDeTextos = zoom;
    }

    const adentro = (b) => b.x > -150 && b.y > -60 && b.x < an + 150 && b.y < al + 60;
    enPantalla = lista.filter(adentro).reverse(); // el más importante se dibuja último: queda arriba
    c.save();
    const cajas = tapado();
    if (cajas.length) {
      c.beginPath();
      c.rect(0, 0, an, al);
      for (const k of cajas) c.roundRect(k.x1, k.y1, k.x2 - k.x1, k.y2 - k.y1, (k.y2 - k.y1) / 2);
      c.clip('evenodd');
    }
    for (const b of enPantalla) {
      if (b.dibTexto && textosVistos.has(b.clave)) c.drawImage(b.dibTexto.t.lienzo, b.dibTexto.x, b.dibTexto.y, b.dibTexto.t.ancho, b.dibTexto.t.alto);
    }
    for (const b of enPantalla) c.drawImage(b.dib.lienzo, b.caja.x1, b.caja.y1, b.w, b.h);
    c.restore();
  }

  /** La clave del ómnibus (o su texto) que está en ese punto de la pantalla, con un margen para el dedo; o null. */
  function enPunto({ x, y }, margenX = 12, margenY = 10) {
    const toque = { x1: x - margenX, y1: y - margenY, x2: x + margenX, y2: y + margenY };
    for (let i = enPantalla.length - 1; i >= 0; i--) {
      const b = enPantalla[i];
      if (sePisan(b.caja, toque)) return b.clave;
      if (b.dibTexto && textosVistos.has(b.clave)) {
        const { t, x: tx, y: ty } = b.dibTexto;
        if (sePisan({ x1: tx, y1: ty, x2: tx + t.ancho, y2: ty + t.alto }, toque)) return b.clave;
      }
    }
    return null;
  }

  // Al mover o acercar el mapa, junto con él (en el mismo cuadro)
  mapa.on('render', () => dibujar());
  // Los textos se guardan dibujados: cuando termina de bajar la letra de la página, se hacen de nuevo
  document.fonts?.ready.then(() => { textos.clear(); dibujar(); });
  return { dibujar, enPunto };
}
