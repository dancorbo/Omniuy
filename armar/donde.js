// Dónde están el motor compilado, los datos y el estilo del mapa. Probando en la compu: armar/motor/ (lo arma
// `:motor:prepararWeb`). Publicado: en el servidor de TeArrimo, porque NO van al repositorio público de la página.
// La VERSION la escribe servidor/vps/subir-armar.sh (repo de la app) cada vez que sube una versión nueva.
const VERSION = 'cd40b755c51e';
const EN_LA_COMPU = ['localhost', '127.0.0.1'].includes(self.location.hostname);
export const BASE_MOTOR = EN_LA_COMPU
  ? new URL('./motor/', import.meta.url).href
  : `https://api.tearrimo.app/web/armar/${VERSION}/`;
