/* =====================================================================
   CONFIGURACIÓN DE LA WEB DE OMNIUY
   ---------------------------------------------------------------------
   Este es el ÚNICO archivo que necesitás tocar para cambiar textos,
   versión, fecha, links o contacto.

   Reglas para no romper nada:
   • Cambiá solo lo que está ENTRE COMILLAS "así".
   • No borres las comas del final de cada línea.
   • Si un texto lleva comillas adentro, usá estas: « »
   • Después de cambiar algo, correr (desde la carpeta de la web):
       node herramientas/armar-html.mjs
     Así index.html trae los textos nuevos escritos para Google.
   ===================================================================== */

window.OMNIUY = {

  /* ---------- VERSIÓN DE LA APP ---------- */
  version: {
    numero: "0.6.5",              // Número de versión
    etiqueta: "Versión",          // Aparece antes del número: «Versión 0.6.4»
    fecha: "2026-12-05",         // Fecha de la versión (AAAA-MM-DD, o escribila como quieras)
  },

  /* ---------- GOOGLE PLAY ---------- */
  googlePlay: {
    disponible: true,             // true = la app está publicada en Google Play (si está en false, la web no muestra el badge)
    enlace: "https://play.google.com/store/apps/details?id=app.omniuy", // Link de la ficha en Play Store
  },

  /* ---------- CONTACTO ---------- */
  contacto: {
    // Correos que aparecen en el pie. «para» es el texto que va arriba de cada uno.
    emails: [
      { para: "Consultas generales", email: "contacto@tearrimo.app" },
      { para: "Ayuda y errores de la app", email: "soporte@tearrimo.app" },
      { para: "Propuestas, prensa y alianzas", email: "propuestas@tearrimo.app" },
    ],
    // Redes de TeArrimo: Google las une con la web (ficha del <head>). Los íconos del pie están en index.html.
    redes: [
      "https://www.instagram.com/tearrimo.app/",
      "https://www.facebook.com/profile.php?id=61596699879920",
    ],
  },

  /* ---------- TEXTOS DE LA PÁGINA ---------- */
  textos: {

    /* La vidriera: lo primero que se ve */
    hero: {
      titulo: "Tu ómnibus en Montevideo,",
      tituloDestacado: "en vivo",
      subtitulo: "Salís a tiempo, viajás tranquilo y te bajás en la parada justa.",
      boton: "Bajar gratis en Google Play",
      nota: "Gratis, sin anuncios. Solo Android.",
      // Lo que se ve en la compu, el iPhone y el iPad en lugar del botón de Google Play y de la nota (js/sin-app.js). Lleva a /armar/
      botonWeb: "Armá tu viaje desde la web",
      notaWeb: "Gratis y sin instalar nada. La app, por ahora, es solo para Android.",
    },

    /* Los celulares de la vidriera. «fondo» es uno de los colores de css/portada.css (.fondo-…).
       Las imágenes van en img/app/ (680×1324). Cuidá que no aparezcan datos personales.
       «palabra» es la que va gigante atrás del celular: corta, de 6 letras como mucho. */
    vidriera: [
      { imagen: "img/app/claro-comollegar.webp", fondo: "jade", palabra: "ELEGÍ", titulo: "Elegís a dónde vas", texto: "Te dice qué ómnibus tomar y a qué hora llegás." },
      { imagen: "img/app/oscuro-viaje-espera.webp", fondo: "menta", palabra: "VIENE", titulo: "Lo ves venir", texto: "Sabés cuántos minutos faltan y cuándo salir." },
      { imagen: "img/app/claro-viajando.webp", fondo: "bosque", palabra: "SUBÍ", titulo: "Viajás tranquilo", texto: "La app va contando las paradas." },
      { imagen: "img/app/oscuro-bajate.webp", fondo: "agua", palabra: "BAJATE", titulo: "Te avisa una parada antes", texto: "Suena y vibra para que no te pases." },
      { imagen: "img/app/claro-mapa.webp", fondo: "noche", palabra: "CIUDAD", titulo: "Y tenés toda la ciudad", texto: "Todas las líneas y paradas, en vivo." },
    ],

    /* El 62 que se arrastra (las paradas están en js/paradas-62.js) */
    aviso: {
      titulo: "Nosotros contamos las paradas",
      intro: "Son las paradas reales del 62 a Pocitos. Arrastrá el ómnibus por la línea.",
    },

    funciones: {
      titulo: "Y todo lo demás que necesitás",
      items: [
        { titulo: "Siempre a la vista", texto: "Seguí el viaje desde la notificación, aunque estés usando otra app o con el celular bloqueado." },
        { titulo: "También sin internet", texto: "El mapa, las paradas, los horarios y cómo llegar funcionan aunque te quedes sin datos." },
        { titulo: "Montevideo y área metropolitana", texto: "Las líneas urbanas y las suburbanas: Ciudad de la Costa, Costa de Oro, Pando, Las Piedras y más." },
        { titulo: "Tus lugares a un toque", texto: "Casa, trabajo y tus paradas favoritas. Y buscás por nombre: «Antel Arena», «Tres Cruces»…" },
      ],
    },

    web: {
      armarTitulo: "Armá tu viaje desde la web",
      armarTexto: "Sin bajar nada: decís a dónde vas y te muestra qué ómnibus tomar.",
      lineasTitulo: "Mirá todas las líneas",
      lineasTexto: "El recorrido y los horarios de cada una.",
    },

    premium: {
      titulo: "Gratis para viajar. Premium para tu tarjeta.",
      intro: "TeArrimo Premium es una suscripción opcional para quienes viajan todos los días. Todo lo de arriba sigue siendo gratis.",
      items: [
        { titulo: "Tu tarjeta STM", texto: "El saldo y los últimos movimientos de tus tarjetas, sin entrar cada vez a STM en línea." },
        { titulo: "Tu boleto y cuál pedir", texto: "El precio de todos tus viajes según tu boleto (común, jubilado, estudiante…) y qué boleto te conviene pedir." },
        { titulo: "Widgets", texto: "Los próximos ómnibus de tus paradas, tu próximo viaje frecuente y el saldo STM en la pantalla de inicio." },
        { titulo: "Viajes a futuro", texto: "«Salir a las» o «Llegar antes de», con aviso para salir a tiempo." },
        { titulo: "Viajes frecuentes", texto: "Tus viajes de todos los días, con hasta 3 trayectos y un aviso antes de salir (y pausa en los feriados)." },
        { titulo: "Parada intermedia", texto: "Pasá por un lugar en el camino y quedate el tiempo que quieras." },
        { titulo: "Favoritos sin límite", texto: "Todos los lugares y paradas que quieras (gratis: 2 lugares y 2 paradas)." },
      ],
      // Tarifas (en dólares: en Uruguay Google Play cobra en dólares). Se muestran abajo de los beneficios.
      precios: [
        { nombre: "Por mes", precio: "US$ 1,23", cada: "por mes" },
        { nombre: "Por año", precio: "US$ 7,39", cada: "por año", etiqueta: "Ahorrás 50 %" },
      ],
      notaPrecios: "Probalo un mes gratis si nunca tuviste Premium. Se paga con Google Play y cancelás cuando quieras.",
    },

    /* ---------- SE VIENE (la próxima versión) ----------
       Para sacarlo: dejá «aviso» vacío ("") y «items» vacío ([]): el aviso y la sección desaparecen solos.  */
    seViene: {
      aviso: "",
      titulo: "",
      intro: "",
      items: [],
    },

    novedades: {
      titulo: "Novedades de la versión 0.6.5",
            items: [
        { titulo: "Suburbanas en vivo", texto: "Las líneas suburbanas a Canelones y San José (COPSA, CITA, Casanova y más) ahora también en vivo: en el mapa, en tu parada y en el recorrido de la línea." },
        { titulo: "Conocé cada ómnibus", texto: "Tocá un ómnibus en el mapa y mirá a dónde va, su número de coche y empresa, y si tiene piso bajo o elevador, aire acondicionado o es eléctrico." },
        { titulo: "Ómnibus en vivo más completos", texto: "Si tu parada está cerca de la terminal, ahora también ves el ómnibus que llega, da la vuelta y pasa por ella." },
        { titulo: "¿Preferís ir en auto?", texto: "En «Cómo llegar» pedí un taxi, un Uber o un Cabify a un toque." },
        { titulo: "Recargá tu tarjeta STM", texto: "Debajo de Actualizar saldo tenés un botón que te lleva directo a la recarga oficial de la Intendencia." },
        { titulo: "Un mapa más claro de leer", texto: "Las calles ahora tienen tonos gris azulados, tanto en modo oscuro como en claro, y sus nombres se leen mejor." },
        { titulo: "Widgets y notificaciones renovados", texto: "Los widgets y las notificaciones tienen el estilo nuevo de la app. Mientras viajás, la notificación muestra la línea con su color y cuántas paradas faltan." },
        { titulo: "Más fácil para todos", texto: "La app funciona mejor con TalkBack y con letra grande: botones más cómodos de tocar y textos que no se cortan." },
      ],
    },

    faq: {
      titulo: "¿Dudas?",
      preguntas: [
        { pregunta: "¿TeArrimo es gratis?", respuesta: "Sí: el mapa, los horarios, el tiempo real, cómo llegar y el aviso para bajarte son gratis, siempre. Premium es opcional y suma el saldo de tu tarjeta STM, widgets y más." },
        { pregunta: "¿Tiene anuncios?", respuesta: "No, y no va a tener. TeArrimo no muestra anuncios en ninguna versión, ni en la gratis ni en Premium." },
        { pregunta: "¿Qué hacen con mis datos?", respuesta: "Nada: TeArrimo no tiene cuentas, anuncios ni rastreo. Lo que guardás queda en tu celular y tu ubicación no se manda a nuestros servidores. El detalle está en la Política de privacidad, al pie de esta página." },
        { pregunta: "¿Funciona fuera de Montevideo?", respuesta: "En el área metropolitana, sí: además de las líneas urbanas de Montevideo, tiene las líneas suburbanas, con sus horarios y sus ómnibus en vivo. Las líneas locales dentro de Canelones (por ejemplo A1 o T1) y el resto del país, por ahora no." },
        { pregunta: "¿Puedo ver el saldo de mi tarjeta STM?", respuesta: "Sí, con Premium, en la app y en un widget. Y con un toque vas directo a la recarga oficial de la Intendencia." },
        { pregunta: "¿Cómo cancelo Premium?", respuesta: "Cuando quieras, desde Google Play (tu foto › Pagos y suscripciones › Suscripciones › TeArrimo) o desde la app, en la pantalla de Premium › «Administrar o cancelar la suscripción». Si estás en el mes gratis y cancelás antes de que termine, no se te cobra nada. Ojo: desinstalar la app no cancela la suscripción." },
        { pregunta: "¿Hay versión para iPhone?", respuesta: "Por ahora la app es solo para Android. En iPhone podés usar «Armá tu viaje» desde el navegador: te dice qué ómnibus tomar y te muestra los que vienen en vivo. El aviso para bajarte está solo en la app." },
      ],
    },

    pie: {
      frase: "Hecho en Montevideo, para moverse por Montevideo.",
      aviso: "TeArrimo es un proyecto independiente. No está afiliado a la Intendencia de Montevideo ni al STM.",
    },
  },
};
