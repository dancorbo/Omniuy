/* =====================================================================
   TEARRIMO · PLANTILLAS DE LAS LISTAS
   Cómo se dibuja cada lista de la portada con los datos de config.js. Las usa herramientas/armar-html.mjs, que las
   escribe adentro de index.html para que Google (y quien entre sin JavaScript) lea el texto de entrada.
   Después de cambiar config.js, correr:
       node herramientas/armar-html.mjs
   ===================================================================== */
(function (raiz) {
  'use strict';

  var CORREO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 6.5L12 13l8.5-6.5"/>' + '</svg>';

  function esc(texto) {
    return String(texto == null ? '' : texto).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Texto escapado con las direcciones web (https://…) y los correos convertidos en enlaces (para las respuestas de las
  // preguntas frecuentes). Se escapa ANTES: no se puede meter HTML
  function conEnlaces(texto) {
    return esc(texto)
      .replace(/https:\/\/[^\s<]+[^\s<.,;:!?)]/g, function (url) {
        return '<a href="' + url + '" target="_blank" rel="noopener">' + url.replace(/^https:\/\//, '') + '</a>';
      })
      .replace(/[\w.+-]+@[\w-]+\.[\w.]+[\w]/g, function (correo) {
        return '<a href="mailto:' + correo + '">' + correo + '</a>';
      })
      // Un salto de línea en el texto (\n) es un renglón nuevo
      .replace(/\n/g, '<br>');
  }

  function punto(f) {
    return '<li><h3>' + esc(f.titulo) + '</h3><p>' + esc(f.texto) + '</p></li>';
  }

  /* Cada lista: el id de su contenedor en index.html, de dónde salen los datos y cómo se dibuja cada uno */
  var LISTAS = [
    {
      // La primera queda a la vista aunque no haya JavaScript
      id: 'lista-fondos', datos: function (C) { return C.textos.vidriera; },
      plantilla: function (v, i) { return '<div class="fondo fondo-' + esc(v.fondo) + (i ? '' : ' es-actual') + '"></div>'; }
    },
    {
      // La palabra gigante de atrás del celular (adorno: la lista va con aria-hidden). Va en dos mitades, una asomando a
      // cada lado: entera, el celular le tapaba las letras del medio
      id: 'lista-palabras', datos: function (C) { return C.textos.vidriera; },
      plantilla: function (v, i) {
        var p = String(v.palabra || ''), mitad = Math.ceil(p.length / 2);
        return '<div class="palabra' + (i ? '' : ' es-actual') + '" data-mitad="' + mitad + '"><span>' + esc(p.slice(0, mitad)) +
          '</span><span>' + esc(p.slice(mitad)) + '</span></div>';
      }
    },
    {
      id: 'lista-celulares', datos: function (C) { return C.textos.vidriera; },
      plantilla: function (v, i) {
        return '<div class="muestra ' + (['es-actual', 'es-proxima'][i] || 'es-lejana') + '"><div class="celular">' +
          '<img src="' + esc(v.imagen) + '" alt="" width="680" height="1324" decoding="async"' +
          (i ? ' fetchpriority="low"' : ' fetchpriority="high"') + '></div></div>';
      }
    },
    {
      id: 'lista-leyendas', datos: function (C) { return C.textos.vidriera; },
      plantilla: function (v, i) {
        return '<div class="leyenda' + (i ? '' : ' es-actual') + '" data-fondo="' + esc(v.fondo) + '"><strong>' + esc(v.titulo) +
          '</strong><span>' + esc(v.texto) + '</span></div>';
      }
    },
    { id: 'lista-funciones', datos: function (C) { return C.textos.funciones.items; }, plantilla: punto },
    { id: 'lista-premium', datos: function (C) { return C.textos.premium.items; }, plantilla: punto },
    {
      id: 'lista-precios', datos: function (C) { return C.textos.premium.precios; },
      plantilla: function (p) {
        return '<div class="precio" data-nombre="' + esc(p.nombre) + '"><strong>' + esc(p.precio) + '</strong> <span>' +
          esc(p.cada) + (p.etiqueta ? '. ' + esc(p.etiqueta) : '') + '</span></div>';
      }
    },
    { id: 'lista-se-viene', datos: function (C) { return C.textos.seViene && C.textos.seViene.items; }, plantilla: punto },
    { id: 'lista-novedades', datos: function (C) { return C.textos.novedades.items; }, plantilla: punto },
    {
      id: 'lista-faq', datos: function (C) { return C.textos.faq.preguntas; },
      plantilla: function (p) {
        return '<details><summary>' + esc(p.pregunta) + '</summary><p>' + conEnlaces(p.respuesta) + '</p></details>';
      }
    }
  ];

  /* El HTML de una lista entera (vacío si no hay datos) */
  function htmlDeLista(lista, C) {
    var items = lista.datos(C);
    return Array.isArray(items) ? items.map(lista.plantilla).join('') : '';
  }

  /* Los correos del pie */
  function htmlDeEmails(C) {
    var emails = (C.contacto && C.contacto.emails) || [];
    return emails.map(function (e) {
      return '<li><span class="pie__para">' + esc(e.para) + '</span>' +
        '<a class="pie__email" href="mailto:' + esc(e.email) + '">' +
        CORREO + '<span>' + esc(e.email) + '</span></a></li>';
    }).join('');
  }

  /* Los créditos del pie, separados por « · » */


  raiz.TEARRIMO_PLANTILLAS = {
    esc: esc,
    LISTAS: LISTAS,
    htmlDeLista: htmlDeLista,
    htmlDeEmails: htmlDeEmails
  };
})(typeof window !== 'undefined' ? window : globalThis);
