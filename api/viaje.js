// /viaje en Vercel (vercel.json la manda acá). La página se arma en comun/viaje.js, la misma que usa Cloudflare.
const { paginaDeViaje, CACHE_VIAJE } = require('../comun/viaje.js');

module.exports = function (req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', CACHE_VIAJE);
  res.status(200).send(paginaDeViaje(req.query));
};
