// Trae de las páginas de líneas (/lineas/) lo que usa la portada: el número y el color de cada línea para el buscador y
// los horarios de la 100. Lo escribe en js/lineas-datos.js. Correrlo cuando cambien las líneas o los horarios:
//   node herramientas/traer-lineas.mjs && node herramientas/armar-html.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITIO = 'https://www.tearrimo.app/lineas/';
const leer = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' contestó ' + r.status);
  return r.text();
};
const [lista, cien, estilos] = await Promise.all([leer(SITIO), leer(SITIO + '100/'), leer(SITIO + 'lineas.css')]);

const colores = {};
for (const [, empresa, estilo] of estilos.matchAll(/\.e-([a-z0-9-]+)\s*\{([^}]*)\}/g)) {
  const fondo = /background(?:-color)?:\s*(#[0-9a-f]{3,8})/i.exec(estilo), letra = /(?:^|[;\s])color:\s*(#[0-9a-f]{3,8})/i.exec(estilo);
  if (fondo) colores[empresa] = [fondo[1], letra ? letra[1] : '#fff'];
}
const lineas = [...lista.matchAll(/<a class="chapa e-([a-z0-9-]+)" href="\/lineas\/([a-z0-9-]+)\/">([^<]+)<\/a>/g)]
  .map(([, empresa, direccion, nombre]) => [nombre, direccion, empresa]);
const vistas = new Map(lineas.map((l) => [l[1], l]));

// El primer gráfico de la 100: lunes a viernes, hacia Villa Farré
const dia = cien.slice(cien.indexOf('class="dia"'));
const porHora = [...dia.slice(0, dia.indexOf('</div>', dia.indexOf('class="barras"'))).matchAll(/title="(\d+):00 · (\d+) ómnibus"/g)]
  .map(([, h, n]) => [Number(h), Number(n)]).filter(([, n]) => n);
const cada = /De día, cada <b>(\d+) min/.exec(dia);

const mal = [...vistas.values()].filter((l) => !colores[l[2]]);
if (vistas.size < 150 || porHora.length < 12 || !cada || mal.length) {
  throw new Error(`Algo cambió en las páginas de líneas: ${vistas.size} líneas, ${porHora.length} horas, sin color: ${mal.map((l) => l[0])}`);
}
const datos = { colores, lineas: [...vistas.values()], cien: { cada: Number(cada[1]), porHora } };
const salida = join(dirname(fileURLToPath(import.meta.url)), '..', 'js', 'lineas-datos.js');
writeFileSync(salida, '/* Lo escribe herramientas/traer-lineas.mjs con las páginas de /lineas/ (no tocar a mano). */\n' +
  'window.TEARRIMO_LINEAS = ' + JSON.stringify(datos).replace(/\],\[/g, '],\n[') + ';\n');
console.log(`${vistas.size} líneas y los horarios de la 100 en js/lineas-datos.js`);
