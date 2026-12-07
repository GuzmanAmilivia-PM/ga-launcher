// Menu, badges, navegacion, detalle de cuenta, portafolio
// ---------- Panel de menú (se abre con el logo) ----------
// Los dos badges estaban escritos a mano en el HTML: decian "v60" y
// "Sincronizado" siempre, aun cuando la ultima carga habia fallado. Ahora
// dicen la verdad, que es lo unico que sirve cuando algo anda mal.
// La version NO se escribe aca: se lee del nombre del cache que el service
// worker esta sirviendo de verdad. Tenerla escrita a mano en index.html Y en
// sw.js era una fuente doble de verdad, y la que manda es la del sw (si subis
// solo la del index, el sw sigue sirviendo el index viejo y no se publica
// nada). Asi el badge no puede mentir: muestra el shell que estas corriendo.
// La version del shell, leida del nombre del cache que el SW sirve. La misma
// consulta estaba copiada en pintarSaludApp (config.js); ambos usan esta.
// cb recibe 'v67' o null (sin soporte de caches, o sin cache ga-pwa-).
// La version es GENERACION.FUNCION.PUBLICACION (pedido de Guzman,
// 24/08/2026: la nomenclatura de tres numeros que usan las apps). Cada uno dice
// una cosa distinta y se mueve por un motivo distinto:
//
//   1  GENERACION. A mano, cambia solo en un hito. El 1 marca la primera
//      version del MVP: la app hace sola el trabajo de punta a punta
//      —sincroniza los brokers, guarda el patrimonio de cada dia, compara
//      contra el S&P 500 y manda el informe de los lunes—. El 2 seria salir de
//      la planilla de Google.
//   6  FUNCION. A mano, sube cuando entra algo NUEVO de verdad (una pantalla,
//      una capacidad), no cuando se arregla algo. Arrancó en 0; el 1 fue la
//      pantalla de Posiciones, el 2 las paletas de acento, el 3 la página
//      Configuración con las tonalidades de fondo (todo el 25/08/2026), el
//      4 la interfaz entera pasada a inglés, el 5 el análisis por perfil de
//      inversor con su pantalla Analysis, y el 6 los indicadores del detalle
//      de cada posición (los tres el 26/08/2026).
// 107  PUBLICACION. NO se escribe aca: se LEE del nombre del cache (`CACHE` en
//      sw.js), que ya sube en cada publicacion porque es lo que evita que el
//      telefono siga sirviendo archivos viejos.
//
// Que la ultima se lea y no se escriba es a proposito: el ritual de publicar
// sigue siendo UN solo numero para tocar, y las partes no pueden quedar
// desincronizadas. Un numero escrito a mano en dos lugares es exactamente la
// clase de cosa que queda vieja sin que nadie se entere.
// El 2, decidido por Guzmán el 1/09/2026: la app salió de la planilla de
// Google (corte a D1 del 29/08/2026). El comentario de la era-1 decía "el 2
// sería salir de la planilla" — salió, y este número lo cuenta.
var VERSION_GENERACION = '2';
// El 22: dos lecturas nuevas (21/11/2026, pedido de Guzman). Exposure «By
// theme»: la misma cuenta del top 10 agrupada por tema (semis, fintech...),
// mirando adentro de los fondos, y aparte el corte por PAISES emergentes. Y Performance «Brokers
// combined»: los brokers sumados año por año desde 2022, aproximado, para
// tener un balance de los años anteriores a la app.
// El 21: la pagina Tax book en el menu del costado (24/09/2026, A27): el libro
// fiscal de cada año (dividendos, retenciones y ventas que informaron los
// brokers, guardados para siempre por el Worker) con su CSV para el contador.
// El 20: la pagina Exposure en el menu del costado (24/09/2026, A28): las 10
// empresas con mas exposicion, lo directo mas lo que hay dentro de cada fondo
// (sus 25 mayores tenencias, con la fecha de cada lista).
// El 19: la pagina Performance en el menu del costado (22/09/2026): la
// cartera entera año por año contra el S&P 500 (de cierres_anuales, que suma
// un año solo cada 1 de enero) y el año por año de cada broker.
// El 18: la vista en % del grafico de Evolucion (22/09/2026). El selector $ / %:
// en dolares el patrimonio solo (la linea del S&P que puso el 11 se saco, porque
// contra una curva con depositos el indice nunca es comparable); en % el
// rendimiento SIN depositos de la cartera contra el del S&P 500, las dos desde
// 0 %, y la distancia entre las puntas es el "pp vs S&P" del Inicio.
// El 17: el rendimiento historico de cada cuenta contra el SPY (15/09/2026,
// V17): en la pagina de IBKR y de Schwab, MWR ("con mi plata, en mis fechas"),
// la misma plata puesta en SPY, TWR ("sin depositos") contra el indice, los
// flujos y el grafico, en YTD / 1 ano / 3 anos / desde el origen. Y el indice
// de TODA la app paso a ser SPY con dividendos reinvertidos, que es contra lo
// que compara IBKR.
// El 16: la pantalla de BTG (13/09/2026), con los saldos cortados a FIN DE
// MES. Es la cuenta del sueldo: mirarla el dia 5 es mirar el sueldo recien
// caido, no el patrimonio. Muestra liquido y plazo fijo, en pesos y dolares
// convertidos, y parte el cambio del mes entre lo que pusiste o sacaste y lo
// que hizo el peso.
// El 15: el desglose del fondo de Itaú en su pantalla (13/09/2026): cuánto
// aportaste, cuánto vale, y la ganancia partida entre lo que rindió el fondo
// en pesos y lo que hizo el tipo de cambio. Antes esa fila mostraba un guion
// porque el costo está en pesos y el valor en dólares.
// El 14: actualizar Itaú desde su propia pantalla (13/09/2026). Es capacidad
// nueva, no un arreglo: el botón deja un pedido que atiende la PC de Guzmán
// —la clave del banco vive cifrada allá y un banco no habilita CORS—, y el
// fondo de Itaú Assets dejó de escribirse a mano.
// El 13: las dos lecturas de cartera que faltaban (31/08/2026) — la
// asignacion con look-through dentro de los ETFs en el tablero de
// escritorio, y el ingreso por dividendos de los proximos doce meses al pie
// del panel de Dividends. La asignacion salio con el 12 sin subir este
// numero, que estuvo mal: es funcion nueva, no un arreglo.
// El 12: el desglose del periodo — cuanto aportaste y cuanto rindio, y el
// benchmark comparando el rendimiento LIMPIO (31/08/2026).
// El 11: la linea del S&P sobre el grafico de Evolucion, con el delta en
// puntos porcentuales y el aviso cuando hubo aportes (31/08/2026).
// El 10: el modo escritorio — barra lateral, carrusel desplegado y tira de
// indicadores, solo a partir de 1100px (31/08/2026).
// El 9: el podcast diario de noticias en espanol, en la pantalla News
// (30/08/2026) — guion con Claude + voz con Google Cloud Text-to-Speech.
// El 8 fue editar a mano los precios del fondo de Itau desde su pagina
// (29/08/2026, V16); el 7, la Watchlist con alertas y push; el 6, los
// indicadores del detalle.
var VERSION_FUNCION = '22';
// El armado vive aparte y es PURO —entra el nombre del cache, sale el texto—
// justamente para que se pueda probar ejecutandolo. Cuando esto vivia adentro
// de versionShell, lo unico que lo custodiaba eran expresiones regulares sobre
// el codigo fuente, y con eso se podia romper el formato (mostrar `1.107`, o
// dejar el numero clavado) sin que ninguna prueba se pusiera en rojo.
// Auditoria del 24/08/2026.
function versionTexto(nombreCache) {
var base = VERSION_GENERACION + '.' + VERSION_FUNCION;
var pub = String(nombreCache || '').replace('ga-pwa-v', '').replace('ga-pwa-', '');
return pub ? (base + '.' + pub) : base;
}
// De todos los caches `ga-pwa-*` vivos se elige el de numero MAS ALTO, no el
// primero que devuelve caches.keys(): ese orden es de CREACION, asi que entre
// que el service worker nuevo instala su cache y borra el viejo, el primero es
// el VIEJO. Si ese borrado quedara a medias, la app mostraria para siempre un
// numero anterior al que de verdad esta corriendo, justo cuando mirar la
// version es lo que sirve para entender que pasa. Auditoria del 25/08/2026.
// El numero se lee igual que en versionTexto, a proposito: si algun dia cambia
// el prefijo del cache, las dos se rompen juntas y de forma visible, en vez de
// que una siga eligiendo bien y la otra pinte cualquier cosa.
function numeroDeCache(k) {
var n = parseInt(String(k || '').replace('ga-pwa-v', '').replace('ga-pwa-', ''), 10);
return isNaN(n) ? -1 : n;
}
function versionShell(cb) {
if (!window.caches || !caches.keys) { cb(versionTexto(null)); return; }
caches.keys().then(function (claves) {
var mios = claves.filter(function (k) { return k.indexOf('ga-pwa-') === 0; })
.sort(function (a, b) { return numeroDeCache(b) - numeroDeCache(a); });
cb(versionTexto(mios[0]));
}).catch(function () { cb(versionTexto(null)); });
}
function pintarVersion() {
var v = document.getElementById('mbVersion');
if (!v) return;
// NO se cachea el resultado. Antes se pintaba UNA sola vez por sesion con la
// premisa de que "una actualizacion del SW pide recargar"; esa premisa es
// FALSA: sw.js usa skipWaiting() + clients.claim(), asi que el cache puede
// cambiar de nombre con la pagina abierta. Cacheando pasaban dos cosas: si el
// badge se pintaba antes de que el cache existiera quedaba clavado en `1.0`
// —que no parece un error, parece una version— por el resto de la sesion, y el
// menu podia decir una version distinta de la de Diagnostico, que nunca cacheo.
// Volver a consultar es leer un Map en memoria, no pedir red. Auditoria del
// 25/08/2026.
versionShell(function (ver) {
v.textContent = ver || '—';
});
}
function pintarBadges(estado) {
pintarVersion();
var e = document.getElementById('mbEstado');
if (!e) return;
if (estado === 'ok') {
e.className = 'mbadge green';
e.innerHTML = '&#10003; Synced';
} else if (estado === 'cache') {
e.className = 'mbadge gold';
e.innerHTML = 'Cached data';
} else {
e.className = 'mbadge gold';
e.innerHTML = '&#9888; No connection';
}
}
function toggleMenu(open) {
document.getElementById('menuPanel').classList.toggle('open', open);
// El velo de atras (24/09/2026, auditoria A11): en una pantalla ancha el menu
// es un cajon de 380 px y no la pantalla entera; tocar afuera lo cierra. En
// el telefono el velo no se ve (el panel lo tapa todo, estilos.css).
var velo = document.getElementById('menuVelo');
if (velo) { velo.hidden = !open; velo.onclick = function () { toggleMenu(false); }; }
// El menu abierto es un paso del historial (24/09/2026): el gesto de volver
// lo cierra. Ver "El historial" mas abajo.
if (open) navAbrioMenu();
else navCerroMenu();
}
document.getElementById('logoBtn').onclick = function () { toggleMenu(true); };

// ---------- El menu con el dedo (24/09/2026) ----------
// Pedido de Guzman: "que la ventana desplegable de inicio se pueda acceder y
// cerrar desplazando el dedo". Se ABRE deslizando desde el borde izquierdo
// —solo en una pestaña: en una pantalla secundaria ese mismo gesto es el de
// volver de iOS (ver "El historial": las pestañas no tienen atras, asi que
// ahi el sistema no lo usa)— y se CIERRA deslizandolo hacia la izquierda.
// El panel sigue al dedo; al soltar termina de abrirse o cerrarse si paso
// MENU_UMBRAL del ancho o fue un golpe rapido, y si no vuelve a su lugar.
// El carrusel del Inicio y las filas de la Watchlist ignoran un toque que
// arranca pegado al borde (paneles.js, watchlist.js), asi no se mueven los
// dos a la vez. Un dedo que va mas vertical que horizontal es scroll: el menu
// no lo toca.
var MENU_BORDE_PX = 24;     // de donde tiene que arrancar el dedo para abrir
var MENU_DECIDE_PX = 10;    // cuanto moverse antes de decidir si es horizontal
var MENU_UMBRAL = 0.35;     // fraccion del ancho que hay que recorrer
var MENU_RAPIDO = 0.5;      // px por ms: un golpe rapido alcanza aunque sea corto
var menuGesto = null;       // { modo: 'abrir'|'cerrar', x0, y0, t0, decidido, w }
function menuGestoEmpieza(x, y, ahora) {
  menuGesto = null;
  var panel = document.getElementById('menuPanel');
  if (!panel || appBloqueada) return;
  if (panel.classList.contains('open')) menuGesto = { modo: 'cerrar', x0: x, y0: y, t0: ahora, decidido: false };
  else if (x <= MENU_BORDE_PX && navProf() === 0) menuGesto = { modo: 'abrir', x0: x, y0: y, t0: ahora, decidido: false };
}
function menuGestoMueve(x, y) {
  var g = menuGesto;
  if (!g) return;
  var panel = document.getElementById('menuPanel');
  var dx = x - g.x0, dy = y - g.y0;
  if (!g.decidido) {
    if (Math.abs(dx) < MENU_DECIDE_PX && Math.abs(dy) < MENU_DECIDE_PX) return;
    if (Math.abs(dy) > Math.abs(dx)) { menuGesto = null; return; }   // vertical: scroll
    g.decidido = true;
    g.w = panel.offsetWidth || window.innerWidth || 375;
    panel.style.transition = 'none';
  }
  var px = g.modo === 'abrir' ? Math.min(0, -g.w + dx) : Math.min(0, dx);
  panel.style.transform = 'translateX(' + px + 'px)';
}
function menuGestoSuelta(x, ahora) {
  var g = menuGesto;
  menuGesto = null;
  if (!g || !g.decidido) return;
  var panel = document.getElementById('menuPanel');
  var dx = x - g.x0;
  var rapido = Math.abs(dx) / Math.max(1, ahora - g.t0) > MENU_RAPIDO && Math.abs(dx) > 30;
  // Se devuelve el panel a su CSS y en el mismo turno se decide la clase: la
  // transicion arranca desde donde lo dejo el dedo.
  panel.style.transition = '';
  panel.style.transform = '';
  if (g.modo === 'abrir' && (dx > g.w * MENU_UMBRAL || (rapido && dx > 0))) toggleMenu(true);
  if (g.modo === 'cerrar' && (-dx > g.w * MENU_UMBRAL || (rapido && dx < 0))) toggleMenu(false);
}
(function () {
  if (typeof document.addEventListener !== 'function') return;
  function t0(e) { return (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]); }
  document.addEventListener('touchstart', function (e) {
    var t = t0(e);
    if (!t || e.touches.length > 1) { menuGesto = null; return; }
    menuGestoEmpieza(t.clientX, t.clientY, Date.now());
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    var t = t0(e);
    if (t) menuGestoMueve(t.clientX, t.clientY);
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    var t = t0(e);
    menuGestoSuelta(t ? t.clientX : 0, Date.now());
  }, { passive: true });
  document.addEventListener('touchcancel', function () {
    var panel = document.getElementById('menuPanel');
    if (menuGesto && panel) { panel.style.transition = ''; panel.style.transform = ''; }
    menuGesto = null;
  }, { passive: true });
})();
document.getElementById('menuBack').onclick = function () { toggleMenu(false); };
document.getElementById('mIA').onclick = function () { toggleMenu(false); setView('ia'); };
// Ojo con los nombres desde el 25/08/2026: el tile "Keys" abre view-config
// (APIs y claves, la ex Configuración) y el tile "Configuración" abre
// view-diseno (tema, acento y tonalidad).
document.getElementById('mConfig').onclick = function () { toggleMenu(false); setView('config'); };
document.getElementById('mDiseno').onclick = function () { toggleMenu(false); setView('diseno'); };
// El banner "GA platforms ›" del pie del menu prometia ir a algun lado con
// su flecha y no hacia nada (A7, 23/09/2026). Desde el 19/10/2026 abre las
// apps GA (Guzmana y MANGO); las plataformas siguen en Connections.
document.getElementById('mPlataformas').onclick = function () { toggleMenu(false); setView('ga'); };
document.getElementById('gaBack').onclick = function () { volver('inicio'); };
// Settings era la unica pagina del menu sin volver (auditoria del 23/09/2026).
document.getElementById('disBack').onclick = function () { volver('inicio'); };
document.getElementById('mSeguridad').onclick = function () { toggleMenu(false); setView('seguridad'); };
document.getElementById('mTrans').onclick = function () { toggleMenu(false); setView('trade'); };
// Banking vive en el menu desde el 27/08/2026: su lugar en la barra de abajo
// lo ocupa la Watchlist (segunda desde el 9/09/2026; el central es Portfolio). La vista es la misma de siempre (view-cash).
document.getElementById('mCash').onclick = function () { toggleMenu(false); setView('cash'); };
document.getElementById('mRefrescar').onclick = function () { sincronizarTodo(); };
// Performance (22/09/2026): la cartera y cada broker, año por año.
document.getElementById('mPerf').onclick = function () { toggleMenu(false); setView('rendanual'); };
// Exposure (24/09/2026, A28): las 10 empresas, fondos incluidos.
document.getElementById('mExpo').onclick = function () { toggleMenu(false); setView('exposicion'); };
// Tax book (24/09/2026, A27): el libro fiscal del año.
document.getElementById('mLibro').onclick = function () { toggleMenu(false); setView('libro'); };

// ---------- Navegación (barra inferior) ----------
var VIEWS = ['inicio', 'portafolio', 'cash', 'watchlist', 'trade', 'noticias', 'account', 'posiciones', 'analisis', 'config', 'ga', 'diseno', 'ia', 'seguridad', 'buscar', 'ibkr', 'bnb', 'cs', 'rendanual', 'exposicion', 'libro'];
// La barra no cambia nunca: se consulta el DOM una sola vez, no en cada setView.
var NAVTABS = document.querySelectorAll('.navtab');
var currentView = 'inicio';
var CONFIG_REFRESCO_MS = 5 * 60 * 1000;
var configUltimaCarga = 0;
// El estado de IBKR y de Schwab, a lo sumo una vez por minuto al ENTRAR
// (7/12/2026): el de Schwab es una llamada a SnapTrade. Solo si ya se ve
// "Connected to": sin conectar, con error o cargando se pregunta siempre (el
// portal de Schwab se autoriza en otra pestana y dice "reopen this screen").
// Guardar y sincronizar llaman a cargarEstado* directo, y toda accion que
// termina en loadData() vence la ventana (arranque.js).
var BROKER_ESTADO_MS = 60000;
var brokerEstadoEn = {};
function vencerEstadoBrokers() { brokerEstadoEn = {}; }
function brokerPideEstado(v) {
var t = document.getElementById(v + 'EstadoTxt');
var edad = Date.now() - (brokerEstadoEn[v] || 0);
if (t && /Connected to/.test(t.innerHTML) && edad >= 0 && edad < BROKER_ESTADO_MS) return false;
brokerEstadoEn[v] = Date.now();
return true;
}
function setView(name) {
var vistaAnterior = currentView;
// Cuanto habias bajado, ANTES de que el scrollTo(0, 0) de abajo lo borre: es
// lo que el historial guarda para devolverte ahi al volver.
var scrollAnterior = window.scrollY || 0;
currentView = name;
// Salir de una cuenta corta el seguimiento de Itau (bancos.js), que si no
// seguia preguntando cada 3 s desde el Inicio (auditoria A15).
if (vistaAnterior === 'account' && name !== 'account' && typeof itauParar === 'function') itauParar();
VIEWS.forEach(function (v) {
var el = document.getElementById('view-' + v);
if (!el) return;
if (v === name) {
el.style.display = '';
// Reiniciar la animacion: sacar la clase, forzar reflow, ponerla.
el.classList.remove('view-entra');
void el.offsetWidth;
el.classList.add('view-entra');
} else {
el.style.display = 'none';
}
});
// Posiciones se abre desde el título del Inicio, así que en la barra sigue
// encendida la pestaña Inicio — mismo criterio que account con su vista origen.
// Analysis se abre desde la tarjeta de Portfolio: misma regla, queda Portfolio.
var navName = (name === 'account') ? accountReturnView
: (name === 'posiciones' ? 'inicio' : (name === 'analisis' ? 'portafolio' : name));
NAVTABS.forEach(function (b) {
b.classList.toggle('active', b.getAttribute('data-view') === navName);
});
if (name === 'portafolio') { renderPortafolio(); if (!anaCargado) cargarAnalisis(false); }
if (name === 'posiciones') renderPosiciones();
if (name === 'analisis') cargarAnalisisDetalle(false);
// Refresca qué está marcado (tema/acento/tonalidad) por si algo cambió.
if (name === 'diseno') pintarDiseno();
// Configuracion dispara 3 llamadas al backend (~1,5 s cada una): dentro de la
// sesion se refrescan como mucho cada 5 min. Guardar algo sigue llamando
// cargarPlataformas()/cargarEstadoIA() directo, asi lo editado se ve al toque.
// pintarSaludApp es 100% local y se repinta siempre (muestra edades de cache).
if (name === 'config') {
pintarSaludApp();
if (Date.now() - configUltimaCarga > CONFIG_REFRESCO_MS) {
configUltimaCarga = Date.now();
cargarPlataformas(); cargarEstadoIA(); cargarEstadoFinnhub(); cargarBackups();
}
}
if (name === 'watchlist') cargarWatchlist(false);
if (name === 'inicio' && typeof cargarIndices === 'function') cargarIndices();
if (name === 'ibkr' && brokerPideEstado('ibkr')) cargarEstadoIBKR();
if (name === 'bnb') prepararBNB();
if (name === 'cs' && brokerPideEstado('cs')) cargarEstadoCS();
if (name === 'rendanual') cargarRendAnual(false);
if (name === 'exposicion') cargarExposicion(false);
if (name === 'libro') cargarLibro(null, false);
if (name === 'ia') prepararIA();
if (name === 'seguridad') prepararSeguridad();
if (name === 'noticias') cargarResultados();
// pedirNoticias decide solo si hace falta (en vuelo, o fresco de menos de
// media hora: no pide).
if (name === 'noticias') pedirNoticias();
if (name === 'trade' && !opsCargadas) cargarOperaciones(false);
// Banking muestra BTG con la fecha de su corte: si no se sabe, se pregunta
// una vez (bancos.js, 9/10/2026). Portfolio lo hace desde renderPortafolio.
if (name === 'cash' && typeof btgPedirCorteSiFalta === 'function') btgPedirCorteSiFalta(function () { if (lastData) render(lastData); });
window.scrollTo(0, 0);
navRegistrar(name, vistaAnterior, scrollAnterior);
}
NAVTABS.forEach(function (b) {
b.addEventListener('click', function () { setView(b.getAttribute('data-view')); });
});

// ---------- El historial: volver deslizando (24/09/2026, A7) ----------
// Pedido de Guzman ("Si Hacelo"): el gesto de iOS de deslizar desde el borde
// izquierdo —lo mas comodo para el pulgar de un zurdo— no hacia nada, porque
// cambiar de pantalla no dejaba nada en el historial. Las apps web instaladas
// en la pantalla de inicio soportan ese gesto desde iOS 12.2 si hay a donde
// volver. Ahora cada pantalla SECUNDARIA (una cuenta, Posiciones, Analysis,
// Settings, Keys...) deja su paso, y el gesto, el boton "Back" y el atras del
// navegador en la computadora hacen lo mismo.
//
// Tres decisiones, cada una por algo:
// 1. Las cinco pestañas de la barra son RAICES, sin atras, como en una app
//    nativa: tocar una desde una pantalla secundaria vuelve el historial al
//    principio. Ademas evita el choque con los gestos de costado que ya
//    tienen dos raices (el carrusel del Inicio y las filas de la Watchlist):
//    en una raiz el sistema no tiene a donde volver y no se mete.
// 2. El menu abierto es un paso: el gesto lo cierra. Un tile del menu que
//    abre otra pantalla OCUPA ese paso (volver desde ahi vuelve a donde
//    estabas, no al menu).
// 3. Cada paso guarda cuanto habias bajado en la pantalla que dejas, y al
//    volver se restaura: volver de Analysis a Portfolio te deja donde estabas.
//
// Cada entrada: {ga, v: vista, p: profundidad, acc/ret: la cuenta abierta y
// a donde vuelve, menu, y: scroll}. `p` es cuantos pasos hay encima de la
// raiz: 0 = una pestaña.
var NAV_RAICES = ['inicio', 'portafolio', 'watchlist', 'trade', 'noticias'];
var navDesdeHistorial = false;   // el cambio lo pidio el historial: no se anota de nuevo
var navMenuEntrada = false;      // la entrada de arriba es la del menu abierto
var navTabPendiente = null;      // una pestaña esperando que el historial vuelva a la raiz
var navCuentaAbierta = null;     // la cuenta que showAccount esta abriendo
function navOk() {
  try { return !!(window.history && history.pushState && history.replaceState); } catch (e) { return false; }
}
function navEstado() {
  try { return (history.state && history.state.ga) ? history.state : null; } catch (e) { return null; }
}
function navProf() { var s = navEstado(); return s ? (s.p || 0) : 0; }
function navEntrada(v, p, extra) {
  var e = { ga: 1, v: v, p: p };
  if (v === 'account') { e.acc = navCuentaAbierta; e.ret = accountReturnView; }
  if (extra) Object.keys(extra).forEach(function (k) { e[k] = extra[k]; });
  return e;
}
// Anota en la entrada ACTUAL cuanto habias bajado, antes de dejarla.
function navGuardarScroll(y) {
  var s = navEstado();
  if (!s) return;
  try {
    var c = {};
    Object.keys(s).forEach(function (k) { c[k] = s[k]; });
    c.y = (y !== undefined) ? y : (window.scrollY || 0);
    history.replaceState(c, '');
  } catch (e) {}
}
// La llama setView al final de cada cambio de pantalla.
function navRegistrar(name, anterior, scrollAnterior) {
  if (navDesdeHistorial || !navOk()) return;
  try {
    if (NAV_RAICES.indexOf(name) !== -1) {
      navMenuEntrada = false;
      var p = navProf();
      // La pantalla ya esta pintada; el historial vuelve a la raiz y ahi se
      // reescribe con esta pestaña (el popstate de abajo lo termina).
      if (p > 0) { navTabPendiente = name; history.go(-p); }
      else history.replaceState(navEntrada(name, 0), '');
      return;
    }
    if (navMenuEntrada) {
      navMenuEntrada = false;
      history.replaceState(navEntrada(name, navProf()), '');
      return;
    }
    var s = navEstado();
    // Repintar la misma pantalla (una cuenta que se refresca) no es navegar.
    if (name === anterior && !(name === 'account' && s && s.acc !== navCuentaAbierta)) return;
    navGuardarScroll(scrollAnterior);
    history.pushState(navEntrada(name, navProf() + 1), '');
  } catch (e) {}
}
function navAbrioMenu() {
  if (navDesdeHistorial || navMenuEntrada || !navOk()) return;
  try {
    navGuardarScroll();
    history.pushState(navEntrada(currentView, navProf() + 1, { menu: 1 }), '');
    navMenuEntrada = true;
  } catch (e) {}
}
// Cerrado con su flecha o al terminar algo (el Sync): si en este mismo turno
// nadie ocupo su paso —un tile que abre otra pantalla lo reemplaza—, se saca
// con un atras, asi el proximo gesto no queda "muerto" sobre un menu cerrado.
function navCerroMenu() {
  if (navDesdeHistorial || !navMenuEntrada) return;
  setTimeout(function () {
    if (!navMenuEntrada) return;
    navMenuEntrada = false;
    try { history.back(); } catch (e) {}
  }, 0);
}
// El boton "Back" de cada pagina: si la pantalla la abrio la app, volver es
// ir atras en el historial (lo mismo que el gesto, y la pila no crece). Si
// no hay a donde (se llego sin historial), va a su destino de siempre.
function volver(destino) {
  if (navOk() && navProf() > 0) {
    try { history.back(); return; } catch (e) {}
  }
  setView(destino);
}
function navCerrarModales() {
  var cm = document.getElementById('chartModal');
  if (cm && cm.style.display !== 'none' && typeof closeChartModal === 'function') closeChartModal();
  var dm = document.getElementById('divModal');
  if (dm && dm.style.display !== 'none' && typeof cerrarDivModal === 'function') cerrarDivModal();
}
function navAlVolver(ev) {
  if (navTabPendiente) {
    var t = navTabPendiente;
    navTabPendiente = null;
    try { history.replaceState(navEntrada(t, 0), ''); } catch (e) {}
    return;
  }
  var s = (ev && ev.state && ev.state.ga) ? ev.state : null;
  if (!s) return;
  navDesdeHistorial = true;
  try {
    navMenuEntrada = !!s.menu;
    document.getElementById('menuPanel').classList.toggle('open', !!s.menu);
    navCerrarModales();
    var otraCuenta = s.v === 'account' && s.acc && !(lastAcc && lastAcc.key === s.acc);
    if (s.v !== currentView || otraCuenta) {
      var acc = (s.v === 'account' && s.acc) ? ACCOUNTS.filter(function (a) { return a.key === s.acc; })[0] : null;
      if (acc) showAccount(acc, s.ret || accountReturnView);
      else if (VIEWS.indexOf(s.v) !== -1 && s.v !== 'account') setView(s.v);
      else setView('inicio');
      window.scrollTo(0, s.y || 0);
    }
  } finally {
    navDesdeHistorial = false;
  }
}
(function () {
  if (!navOk()) return;
  try { history.scrollRestoration = 'manual'; } catch (e) {}
  try { history.replaceState(navEntrada(currentView, 0), ''); } catch (e) {}
  if (typeof window.addEventListener === 'function') window.addEventListener('popstate', navAlVolver);
})();

// ---------- Detalle de cuenta ----------
var lastAcc = null, lastAccData = null;
// La cuenta cuyo pedido esta EN VUELO: una respuesta tardia de otra cuenta
// (editar Itau, volver, abrir IBKR antes de que conteste) pintaba las
// posiciones de una bajo el titulo de la otra (auditoria 31/08/2026).
var accPedida = null;
// UNA sola peticion de noticias alimenta las DOS pantallas (02/09/2026): la
// pestana News y la tarjeta del mundo que quedo al pie del Inicio. Pedirlas
// dos veces seria pagar dos veces por el mismo dato — y este pedido es de los
// caros: lee los feeds de seis medios.
//
// La bandera de vuelo se marca ANTES de pedir, no en el handler de exito: si
// no, cada toque en la pestana mientras el pedido esta en vuelo disparaba OTRA
// llamada. Si falla se revierte, para poder reintentar.
//
// Lo ultimo visto se guarda en el telefono y se pinta AL ABRIR (23/09/2026,
// "la carga de news esta un poco lenta cuando abro la app"): era la unica
// pantalla principal sin cache local, asi que la tarjeta del Inicio aparecia
// recien con la respuesta — 1,2 s de espera a proposito mas el pedido, y
// varios segundos cuando el cache del servidor esta frio (noches y fines de
// semana: el cron que lo calienta corre solo en horario de mercado).
//
// Y el pedido se REPITE cada media hora (NOTICIAS_VIGENCIA_MS, la misma vida
// que el cache del servidor: antes traeria lo mismo). La bandera valia por
// toda la sesion, e iOS mantiene la PWA viva horas en segundo plano: a la
// manana seguian los titulares de la noche anterior. El render del Inicio la
// vuelve a llamar en cada poll de 60 s; esto filtra.
var NOTICIAS_VIGENCIA_MS = 30 * 60 * 1000;
var noticiasEnVuelo = false;
var noticiasT = 0;   // cuando llego la ultima respuesta buena
// Con los feeds de los medios caidos el servidor contesta sin titulares de
// mercado ni macro. Eso no pisa lo guardado: seria cambiar noticias de hace
// unas horas por una pantalla vacia.
function noticiasConTitulares(d) {
  return !!(d && ((d.mercado && d.mercado.length) || (d.macro && d.macro.length)));
}
function pintarNoticiasCache() {
  var c = cacheLeer('ga_cache_news');
  if (!c || !noticiasConTitulares(c.data)) return false;
  renderNoticias(c.data);
  if (typeof renderMacroInicio === 'function') renderMacroInicio(c.data);
  // Los movimientos bruscos y los titulares pueden ser de ayer: la pestana
  // lo dice hasta que llegue la respuesta (cada titular ya dice su edad).
  marcaActualizando('newsCacheAviso', c.t);
  return true;
}
function pedirNoticias() {
  if (noticiasEnVuelo) return;
  if (noticiasCargadas && Date.now() - noticiasT < NOTICIAS_VIGENCIA_MS) return;
  noticiasEnVuelo = true;
  google.script.run.withSuccessHandler(function (d) {
    noticiasEnVuelo = false;
    var guardado = cacheLeer('ga_cache_news');
    if (!noticiasConTitulares(d) && guardado) {
      marcaActualizando('newsCacheAviso', guardado.t, 'could not update');
      return;
    }
    noticiasCargadas = true;
    noticiasT = Date.now();
    if (noticiasConTitulares(d)) cacheGuardar('ga_cache_news', d);
    limpiarMarca('newsCacheAviso');
    renderNoticias(d);
    // trade.js se carga DESPUES que este archivo, asi que la funcion existe
    // recien en tiempo de ejecucion. Se consulta en vez de suponerla.
    if (typeof renderMacroInicio === 'function') renderMacroInicio(d);
  }).withFailureHandler(function (err) {
    noticiasEnVuelo = false;
    // Con titulares ya pintados, un fallo de red no borra la pantalla.
    var guardado = cacheLeer('ga_cache_news');
    if (guardado && noticiasConTitulares(guardado.data)) {
      marcaActualizando('newsCacheAviso', guardado.t, 'could not update');
      return;
    }
    errorEnVista('noticiasBody', err, 'the news');
  }).getNoticias();
}
function showAccount(acc, fromView) {
accountReturnView = fromView || 'portafolio';
navCuentaAbierta = acc.key;   // viaja en la entrada del historial (volver a ESTA cuenta)
setView('account');
document.getElementById('accTitle').textContent = nombrePlataforma(acc.nombre);
var accErr = document.getElementById('accError'); if (accErr) accErr.innerHTML = '';
// El bloque de Itau solo en Itau, y al abrirlo se mira como quedo la ultima
// vez: si hay una actualizacion en curso (la pediste y cerraste la app), se
// retoma el seguimiento en vez de arrancar mudo.
var itauBox = document.getElementById('accItau');
if (itauBox) {
  itauParar();
  itauBox.hidden = !itauEsCuenta(acc);
  var fondoBox = document.getElementById('accFondo');
  if (fondoBox && itauBox.hidden) fondoBox.hidden = true;
  if (!itauBox.hidden) {
    var im = document.getElementById('accItauMsg'); if (im) im.innerHTML = '';
    // Con la lectura automatica apagada (bancos.js, 28/10/2026) no hay
    // pedido que seguir: se dice como cargarlo a mano.
    if (ITAU_AUTOMATICO) itauSeguir(); else itauManual();
  }
}
// Si es la misma cuenta de la ultima visita, se pinta lo ultimo visto al
// instante y el pedido corre por atras (mismo criterio que cargarConCache).
// Antes: "Cargando..." 1,5 s aunque hubieras salido hace 10 segundos.
var enCache = !!(lastAcc && lastAcc.key === acc.key && lastAccData);
// Y si no es la de la ultima visita (app recien abierta, u otra cuenta en el
// medio), lo ultimo SANO que contesto el backend para ESTA cuenta, guardado
// en el telefono (bucle de mejora del 21/11/2026): cada cuenta mostraba
// "Loading..." ~0,4 s en cada apertura. Lo fresco se pide igual, mas abajo, y
// reemplaza la pantalla y lo guardado. BTG no: tiene su propio cache (bancos.js).
var guardadoAcc = (enCache || esBtg(acc)) ? null : accCacheLeer(acc.key);
if (enCache) {
renderAccount(acc, lastAccData);
} else if (guardadoAcc) {
renderAccount(acc, guardadoAcc.data);
enCache = true;
} else {
document.getElementById('accTotal').textContent = 'Loading...';
document.getElementById('accLiq').textContent = '';
document.getElementById('accBody').innerHTML = '';
}
accPedida = acc.key;
// BTG no tiene hoja de posiciones: su detalle son los saldos cortados a fin
// de mes, que trae otra fn. Se atiende aparte y se sale; el resto de las
// cuentas primero recupera la tabla, que BTG deja escondida.
// Se anota cuál está abierta ANTES de salir (14/09/2026). `lastAcc` solo lo
// escribía renderAccount, por donde BTG no pasa, y eso rompía tres cosas: al
// guardar un corte, el `showAccount(lastAcc)` del final te llevaba a la cuenta
// ANTERIOR (o, si BTG era la primera de la sesión, no hacía nada y te dejaba
// mirando el corte viejo que acababas de cambiar); y cambiar el tema o la
// paleta repintaba otra cuenta bajo el título de BTG. `lastAccData` va en null
// a propósito: los tres repintados de config.js y arranque.js lo exigen para
// dibujar, así que con BTG a la vista se abstienen en vez de pintar cualquier
// cosa. Lo encontró una auditoría por agentes.
// El rendimiento historico contra el SPY (V17): la tarjeta se muestra solo en
// IBKR y Schwab y se pide aparte (su cuenta es cara y viaja cacheada una hora
// en el Worker). Va ANTES de la salida de BTG para que en BTG se esconda.
if (typeof mostrarRendimiento === 'function') mostrarRendimiento(acc);
if (esBtg(acc)) { lastAcc = acc; lastAccData = null; mostrarBtg(); return; }
restaurarVistaCuenta();
google.script.run.withSuccessHandler(function (data) {
if (accPedida !== acc.key) return;   // respuesta tardia de una cuenta que ya no esta abierta
// Un {ok:false} (o una respuesta sin total) no pisa lo que ya se ve ni lo
// guardado: la regla del 9/10/2026 para todo lo que queda en el telefono.
var sana = accDataSana(data);
if (!sana && enCache) return;
if (sana) accCacheGuardar(acc.key, data);
renderAccount(acc, data);
})
.withFailureHandler(function (err) {
if (accPedida !== acc.key) return;
// Con datos ya pintados, un fallo de red no borra la pantalla.
if (enCache) return;
document.getElementById('accTotal').textContent = '--';
errorEnVista('accError', err, 'the account detail');
}).getAccountData(acc.key);
}
// El cache del detalle de cuenta (bucle de mejora del 21/11/2026). UNA sola
// clave con un mapa por cuenta adentro —{ IB: { t, data }, CS: ... }— y no una
// clave por cuenta: las plataformas son dinamicas y GA_CACHES (paneles.js) es
// una lista fija que recorre el borrado de emergencia; una clave armada con el
// nombre de la cuenta quedaria viva despues de "Olvide mi clave".
// cacheLeer/cacheGuardar viven en paneles.js, que carga DESPUES: se llaman
// solo en tiempo de ejecucion, nunca al cargar este archivo.
var ACC_CACHE = 'ga_cache_acc';
function accDataSana(data) {
  return !!(data && typeof data === 'object' && data.ok !== false && !data.error &&
    data.total != null && isFinite(Number(data.total)));
}
function accCacheLeer(key) {
  var g = cacheLeer(ACC_CACHE);
  var e = g && g.data && g.data[key];
  return (e && accDataSana(e.data)) ? e : null;
}
function accCacheGuardar(key, data) {
  var g = cacheLeer(ACC_CACHE);
  var mapa = (g && g.data && typeof g.data === 'object') ? g.data : {};
  mapa[key] = { t: Date.now(), data: data };
  cacheGuardar(ACC_CACHE, mapa);
}
document.getElementById('accBack').onclick = function () { volver(accountReturnView); };
// La variacion intradia por simbolo ya viaja en el payload del Inicio
// (lastData.posiciones): se reusa aca en vez de pedirla de nuevo (regla R1).
// Sin datos del Inicio devuelve null y el porcentaje simplemente no se muestra.
function cambioDiaDe(symbol) {
var s = String(symbol || '').toUpperCase();
var lista = (lastData && lastData.posiciones) || [];
for (var i = 0; i < lista.length; i++) {
if (String(lista[i].symbol).toUpperCase() === s) return lista[i].cambioDia;
}
return null;
}
// El tipo de activo, buscado en el payload del Inicio. Es un RESPALDO: desde
// el 14/09/2026 el propio payload de la cuenta trae `tipo`, pero una respuesta
// guardada de antes no, y sin esto la pantalla volveria a verse como una lista
// sola hasta que venza ese cache. Mismo camino que cambioDiaDe.
function tipoDeSymbol(symbol) {
var s = String(symbol || '').toUpperCase();
var lista = (lastData && lastData.posiciones) || [];
for (var i = 0; i < lista.length; i++) {
if (String(lista[i].symbol).toUpperCase() === s) return lista[i].tipo || null;
}
return null;
}
function renderAccount(acc, data) {
lastAcc = acc; lastAccData = data;
document.getElementById('accTotal').textContent = fmt(data.total);
document.getElementById('accLiq').textContent = 'Cash in account: ' + fmt(data.liquidez);
// El desglose del fondo, solo en Itau. OJO CON LA FORMA: dentro de esta
// funcion NO puede haber una llave de cierre al principio de una linea, porque
// test-cuenta-detalle extrae renderAccount con una expresion regular que corta
// en la primera, y se quedaba con media funcion. Por eso van en UNA sola
// linea, sin llaves, y quien decide que dibujar es cada render.
if (typeof renderFondoItau === 'function') renderFondoItau(acc, data);
var body = document.getElementById('accBody');
body.innerHTML = '';
// El mismo diseno que el Inicio y la lista de posiciones (pedido de Guzman,
// 8/09/2026: la de Binance "se veia desactualizada sin las graficas ni la
// compra promedio"): logo con las iniciales de respaldo, el mini-grafico del
// mes (los mismos cierres que el Inicio, sparkDe), el % del dia arriba del
// precio y el precio medio de compra debajo en chico, y el valor con la
// ganancia total arriba. Mismos helpers que filaHoldingHtml y
// renderPosiciones; la cantidad y el resto viven en el detalle desplegable.
// Las TRES columnas del Inicio (8/09/2026, segunda vuelta: con cuatro, el
// nombre se montaba sobre el mini-grafico en el telefono): instrumento,
// mes, precio. El valor en dolares y la ganancia acumulada van en el renglon
// de abajo del simbolo. Las filas que son cash (USDT en Binance) no van: ya
// estan en "Cash in account".
// Los filtros van ANTES de ordenar y de marcar el corte: si se saltara una
// fila despues, la doble linea podria caer donde no se ve nada.
// Las compras del fondo de Itau NO van en esta tabla (13/09/2026): son dos
// filas de la MISMA cuotaparte y su precio esta en PESOS, que esta tabla
// escribiria como si fueran dolares. Viven arriba, en el bloque del fondo,
// con su fecha y su retorno. Si el bloque no se pudo dibujar (sin la funcion
// cargada) se dejan: mejor una fila confusa que una cuenta vacia.
var pintables = (data.posiciones || []).filter(function (h) {
  if (esFilaCash(h)) return false;
  if (itauEsCuenta(acc) && String(h.symbol || '').trim().toUpperCase() === 'ITAU' &&
      typeof comprasItauHtml === 'function') return false;
  return true;
});
// El MISMO orden y el MISMO corte que el Inicio (14/09/2026, pedido de
// Guzman: "en los portfolios de Charles Schwab ahi si pone etfs y acciones
// separados tambien, en IBKR no hay etfs pero si hubiera tambien"). IBKR hoy
// no tiene ETFs: no hay cambio de tipo, no hay doble linea, y el dia que
// compre uno aparece sola.
// `ordenarPorTipo` y `tipoDe` viven en tablero.js, que carga DESPUES que este
// archivo: por eso se piden ACA ADENTRO, en tiempo de ejecucion, y con guarda
// — una referencia a ellas al cargar mataria vistas.js entero.
pintables.forEach(function (h) { if (!h.tipo) h.tipo = tipoDeSymbol(h.symbol); });
if (typeof ordenarPorTipo === 'function') pintables = ordenarPorTipo(pintables);
var tipoPrevio = null;
pintables.forEach(function (h) {
var tipoAca = (typeof tipoDe === 'function') ? tipoDe(h) : '';
var corte = tipoPrevio !== null && tipoAca !== tipoPrevio;
tipoPrevio = tipoAca;
h.cambioDia = cambioDiaDe(h.symbol);
if (!h.nombre) h.nombre = h.descripcion || '';
if (acc.key === 'BNB' && h.cripto === undefined) h.cripto = true;
var compra = Number(h.precioCompra) > 0 ? '<span class="pcmini">avg ' + esc(fmtNum(h.precioCompra)) + '</span>' : '';
var tr = document.createElement('tr');
// El valor va SIN el "USD " adelante (bucle de mejora del 21/11/2026): este
// renglon vive en .desc, que corta con puntos suspensivos, y a 375 px se leia
// "USD 62,000 +2…" — el prefijo se comia el % de ganancia. valorPelado sale de
// fmt(), asi que el ojito de ocultar montos ('****') se sigue respetando.
// El ESPACIO entre el valor y el % es a proposito (segunda vuelta): con el
// mini-grafico en la fila el renglon tiene 78 px y no entran los dos; .accval
// ya no corta con puntos suspensivos y ese espacio es por donde el % baja
// ENTERO al renglon de abajo (pegados, un numero y un signo no se separan).
tr.innerHTML = '<td>' + celdaInstrumentoHtml(h, esc(valorPelado(h.valor)) + ' ' + gananciaHtml(h)) + '</td>' +
'<td class="col-spark">' + sparkDe(h) + '</td>' +
'<td class="col-precio">' + daychgHtml(h) + esc(fmtNum(h.precioActual)) + compra + '</td>';
tr.className = corte ? 'corte-grupo asset-row' : 'asset-row';
engancharLogos(tr);
// `valor` viaja desde el 23/09/2026: el detalle muestra la ganancia en
// dolares y la saca del valor de la fila (ver toggleDetalle, tablero.js).
if (typeof hacerTocable === 'function') hacerTocable(tr);
tr.onclick = function () { toggleDetalle(tr, { symbol: h.symbol, precioCompra: h.precioCompra, precioActual: h.precioActual, qty: h.qty, valor: h.valor, cripto: acc.key === 'BNB', cuenta: acc.key, gfTicker: h.gfTicker }); };
body.appendChild(tr);
});
}

// ---------- Posiciones (la lista completa, desde el Inicio) ----------
// Pedido de Guzmán (25/08/2026): el título de la tarjeta del Inicio dice
// "Posiciones" y al tocarlo se abre esta pantalla con TODAS las posiciones,
// mismas columnas que el detalle de cuenta (P. compra / Precio / Valor).
// Sin cash: la fila de un banco no es una posición, y USDT ES cash ("que usdt
// es cash") — el Worker ya los marca `tipo: 'cash'`, acá solo se filtra.
// La cripto SÍ entra: desde hoy esta es la pantalla que lista la cartera
// entera (antes, la única lista una-por-una era el detalle de cada cuenta).
// Los datos son los del payload del Inicio (lastData.posiciones), que ya trae
// precio medio, precio actual, valor y cambio del día: no se pide nada nuevo.
//
// El aspecto es el de la tarjeta del Inicio — la lista de mercado de
// TradingView que Guzmán puso de referencia dos veces (18/08 y 25/08/2026:
// "me gustaría que se vea así de bien... ves todo más rápido") —: logo,
// símbolo grande con la descripción cortada en una línea, y números que no
// se parten. Por eso las filas usan celdaInstrumentoHtml + engancharLogos
// (graficos.js), las MISMAS piezas de esa tarjeta.
// El valor va sin el "USD " adelante (la lista de TradingView tampoco lo
// pone): con el prefijo, "USD 12.345" se partía en dos renglones en el ancho
// del teléfono — captura de Guzmán del 25/08/2026. Sale de fmt() para
// conservar el ojito de ocultar montos ('****').
// Refresca la cuenta abierta con datos frescos del backend. La usa el
// detalle desplegable despues de editar un precio manual (V16): sin esto, la
// fila seguiria mostrando el valor viejo hasta salir y volver a entrar.
function recargarCuentaAbierta() {
if (!lastAcc) return;
// La cuenta se resuelve al momento del PEDIDO, no de la respuesta: si
// mientras tanto se abrio otra cuenta, esta respuesta se descarta.
var pedida = lastAcc;
accPedida = pedida.key;
google.script.run.withSuccessHandler(function (data) {
if (accPedida !== pedida.key) return;
// Lo fresco tambien renueva lo guardado en el telefono (21/11/2026): si no,
// la proxima apertura pintaria un instante el precio manual de ANTES de editarlo.
if (accDataSana(data)) accCacheGuardar(pedida.key, data);
renderAccount(pedida, data);
})
.withFailureHandler(function () {})
.getAccountData(pedida.key);
}

function valorPelado(v) {
  var s = fmt(v);
  return s.indexOf('USD ') === 0 ? s.slice(4) : s;
}
// Las filas pintadas ({clave, tr, html}): con los mismos simbolos en el mismo
// orden se reescriben solo las que cambiaron (7/12/2026). El HTML es el
// GENERADO, no el del DOM, que engancharLogos muta.
var posFilas = [];
function filaPosicionHtml(h) {
  return '<td>' + celdaInstrumentoHtml(h) + '</td>' +
    '<td class="col-pc">' + (Number(h.precioCompra) > 0 ? esc(fmtNum(h.precioCompra)) : '&mdash;') + '</td>' +
    '<td class="col-precio">' + daychgHtml(h) + esc(fmtNum(h.precioActual)) + '</td>' +
    '<td class="col-valor">' + gananciaHtml(h) + valorPelado(h.valor) + '</td>';
}
function renderPosiciones() {
  var body = document.getElementById('posBody');
  if (!body) return;
  var lista = ((lastData && lastData.posiciones) || []).filter(function (p) { return tipoDe(p) !== 'cash'; });
  if (!lista.length) { posFilas = []; body.innerHTML = '<tr><td colspan="4" class="newsempty">No positions.</td></tr>'; return; }
  // Mismo orden que la tarjeta del Inicio: secciones ETFs → Acciones → Cripto,
  // y adentro de cada una por valor descendente (así ya viene del Worker).
  lista = ordenarPorTipo(lista);
  // Con un detalle abierto adentro se rehace todo, como siempre: volver a
  // entrar a la pantalla lo cierra (el sondeo, en cambio, ni llega aca).
  var hayDetalle = (typeof detalleAbierto !== 'undefined') && detalleAbierto && detalleAbierto.det &&
    detalleAbierto.det.parentNode === body;
  var enLugar = !hayDetalle && posFilas.length === lista.length && posFilas.every(function (f, i) {
    return f.clave === tipoDe(lista[i]) + '|' + lista[i].symbol && f.tr.parentNode === body;
  });
  if (enLugar) {
    lista.forEach(function (h, i) {
      var f = posFilas[i], nuevo = filaPosicionHtml(h);
      if (f.html !== nuevo) { f.tr.innerHTML = nuevo; engancharLogos(f.tr); f.html = nuevo; }
      f.tr.onclick = function () { toggleDetalle(f.tr, h); };
    });
    return;
  }
  body.innerHTML = '';
  posFilas = [];
  var tipoPrev = null;
  lista.forEach(function (h) {
    var t = tipoDe(h);
    if (t !== tipoPrev) {
      var sec = document.createElement('tr');
      sec.className = 'holdsec';
      sec.innerHTML = '<td colspan="4">' + esc((typeof TIPO_LABELS !== 'undefined' && TIPO_LABELS[t]) || t) + '</td>';
      body.appendChild(sec);
      tipoPrev = t;
    }
    var tr = document.createElement('tr');
    var filaHtml = filaPosicionHtml(h);
    tr.innerHTML = filaHtml;
    tr.className = 'asset-row';
    engancharLogos(tr);
    tr.onclick = function () { toggleDetalle(tr, h); };
    if (typeof hacerTocable === 'function') hacerTocable(tr);
    body.appendChild(tr);
    posFilas.push({ clave: t + '|' + h.symbol, tr: tr, html: filaHtml });
  });
}
document.getElementById('posBack').onclick = function () { volver('inicio'); };
// El título es un h2 con role="button" (la política de contenido no permite
// onclick inline): click y teclado, como cualquier control de verdad.
(function () {
  var t = document.getElementById('posTitulo');
  if (!t) return;
  // Desde el 5/12/2026 el titulo es tambien una pestana (Indices / Positions):
  // con Indices a la vista, el primer toque trae las posiciones; con ellas ya
  // a la vista, abre la pantalla completa, como siempre.
  function abrir() {
    if (typeof homeModo === 'function' && homeModo() !== 'posiciones') { setHomeModo('posiciones'); return; }
    setView('posiciones');
  }
  t.addEventListener('click', abrir);
  t.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
})();

// El titulo de la tarjeta del mundo lleva a News, donde vive el bloque
// completo (02/09/2026). Mismo patron que Positions, teclado incluido: la
// politica de contenido no permite onclick inline.
(function () {
  var t = document.getElementById('macroTitulo');
  if (!t) return;
  function abrir() { setView('noticias'); }
  t.addEventListener('click', abrir);
  t.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
})();
// El titulo de la tarjeta de asignacion del tablero lleva al analisis
// completo (31/08/2026): la tarjeta es un resumen, el detalle vive en
// Analysis. Mismo patron que Positions, teclado incluido.
(function () {
  var t = document.getElementById('asigTitulo');
  if (!t) return;
  function abrir() { setView('analisis'); }
  t.addEventListener('click', abrir);
  t.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
})();

// ---------- Portafolio (torta + desglose) ----------
var pieChartInstance = null;
function accountByName(nombre) {
var n = String(nombre || '').trim().toLowerCase();
for (var i = 0; i < ACCOUNTS.length; i++) {
if (ACCOUNTS[i].nombre.toLowerCase() === n) return ACCOUNTS[i];
// Los alias declarados (ver ACCOUNTS en nucleo.js): la misma cuenta se llama
// distinto en el resumen y en su hoja de posiciones. Sin esto, la fila de
// Itau en la torta de Portafolio no era clicable.
var al = ACCOUNTS[i].alias || [];
for (var j = 0; j < al.length; j++) {
if (String(al[j]).toLowerCase() === n) return ACCOUNTS[i];
}
}
return null;
}
var pieModo = 'cuenta';
var TIPO_LABELS = { accion: 'Stocks', etf: 'ETFs', cripto: 'Crypto', cash: 'Cash' };
// Items de la torta según el modo: por cuenta (con click al detalle) o por
// tipo de activo (agrupando las posiciones; el resto no posicionado va a Cash).
function itemsPie() {
var total = lastData.total || 0;
if (pieModo === 'cuenta') {
return (lastData.cuentas || []).map(function (c) {
return { label: nombrePlataforma(c.nombre), valor: c.valor, acc: accountByName(c.nombre) };
});
}
var grupos = { accion: 0, etf: 0, cripto: 0, cash: 0 };
var sumaPos = 0;
(lastData.posiciones || []).forEach(function (p) {
var t = TIPO_LABELS[p.tipo] ? p.tipo : (p.cripto ? 'cripto' : 'accion');
grupos[t] += (Number(p.valor) || 0);
sumaPos += (Number(p.valor) || 0);
});
// La segunda rama faltaba y el backend SI la tiene (_repartoPorTipo en
// Analisis.js): cuando las posiciones suman casi el total —o sea, no queda
// resto sin asignar— pero hay liquidez, esta torta no mostraba la porcion Cash
// mientras la tarjeta de Analisis, en la MISMA pantalla, decia "tenes X% en
// cash". Dos numeros contradiciendose. Auditoria del 22/08/2026.
var cash = Number(lastData.liquidez) || 0;
if (total - sumaPos > 1) grupos.cash += (total - sumaPos);
else if (grupos.cash === 0 && cash > 0) grupos.cash = cash;
return ['accion', 'etf', 'cripto', 'cash'].filter(function (t) { return grupos[t] > 0.5; })
.map(function (t) { return { label: TIPO_LABELS[t], valor: Math.round(grupos[t] * 100) / 100, acc: null }; });
}
function renderPortafolio() {
if (!lastData) return;
var total = lastData.total || 0;
var items = itemsPie();
// Las burbujas Custodian / Class del pie de la tarjeta (21/11/2026): la
// elegida se marca ACA, a partir de pieModo, con .active (la de .ranpill, que
// pinta con el acento vivo). Los onclick de paneles.js solo cambian pieModo y
// llaman aca: la unica verdad de cual esta encendida es esta. NUNCA
// active-compra (esa es solo de Trades).
var pieBtnC = document.getElementById('pieCuentaBtn'), pieBtnT = document.getElementById('pieTipoBtn');
if (pieBtnC && pieBtnC.classList) pieBtnC.classList.toggle('active', pieModo === 'cuenta');
if (pieBtnT && pieBtnT.classList) pieBtnT.classList.toggle('active', pieModo === 'tipo');
// Torta
if (pieChartInstance) pieChartInstance.destroy();
pieChartInstance = new Chart(document.getElementById('pieChart'), {
type: 'doughnut',
data: {
labels: items.map(function (c) { return c.label; }),
// coloresPie() y no PIE_COLORS: el primer color sigue a la paleta de Diseño.
datasets: [{ data: items.map(function (c) { return c.valor; }), backgroundColor: coloresPie().slice(0, items.length), borderColor: temaChart().pieBorder, borderWidth: 3 }]
},
options: { cutout: '62%', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
});
// Leyenda al costado: nombre, % y monto. El monto entro el 02/09/2026, al
// sacar la tarjeta "Account detail" del Inicio: era el UNICO lugar donde se
// veia cuanto vale cada cuenta, y esta leyenda ya era el otro camino para
// abrirlas. Sin esto, el dato se perdia. El orden es % primero y el monto
// despues de un separador tenue (pedido de Guzman, 7/09/2026): el % es lo que
// la torta cuenta; el monto es el detalle.
var leg = document.getElementById('pieLegend');
leg.innerHTML = '';
items.forEach(function (c, i) {
var row = document.createElement('div');
row.className = 'pierow' + (c.acc ? ' clickable' : '');
// BTG lleva la fecha de su corte de fin de mes (9/10/2026, bancos.js): su
// monto no es de hoy.
var asOf = (c.acc && c.acc.key === 'BTG' && typeof btgAsOfHtml === 'function') ? btgAsOfHtml() : '';
row.innerHTML = '<span class="lname"><span class="dot" style="background:' + coloresPie()[i % PIE_COLORS.length] + '"></span>' + esc(c.label) + asOf + '</span>' +
'<span class="lpct">' + (total ? '<b>' + ((c.valor / total) * 100).toFixed(1) + '%</b><span class="lsep"></span>' : '') + esc(fmt(c.valor)) + (c.acc ? '<span class="chev">&rsaquo;</span>' : '') + '</span>';
if (c.acc) { row.onclick = function () { showAccount(c.acc, 'portafolio'); }; if (typeof hacerTocable === 'function') hacerTocable(row); }
leg.appendChild(row);
});
if (typeof btgPedirCorteSiFalta === 'function' && items.some(function (c) { return c.acc && c.acc.key === 'BTG'; })) {
  btgPedirCorteSiFalta(function () { if (currentView === 'portafolio') renderPortafolio(); });
}
// La tabla con TODAS las posiciones salio de esta vista el 17/08/2026 (pedido
// de Guzman); su rol lo cumple el detalle de cada cuenta (V8).
// El mapa de calor mensual (V5) se calcula sobre fullSerie, ya en memoria.
renderAnual();
renderMapaCalor();
}
