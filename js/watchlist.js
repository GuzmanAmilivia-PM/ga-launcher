// Watchlist con alertas de precio (27/08/2026)
// ---------- Watchlist (pestana de la barra) ----------
// Acciones y ETFs que se siguen SIN tenerlos, agregados con el "+" del
// buscador. La campanita arma una alerta de precio: el Worker la revisa cada
// 20 minutos en horario de mercado y manda una notificacion push al telefono
// (aunque la app este cerrada). La alerta es UN disparo: al sonar queda en
// verde y hay que cargar un objetivo nuevo para volver a vigilar.
//
// Mismo patron de datos que los paneles lentos: se pinta el cache local al
// instante y el pedido real corre por atras (cacheLeer/cacheGuardar viven en
// paneles.js, que carga antes que este archivo).

// La clave PUBLICA del par VAPID del Worker (la privada es un secreto de
// alla). Es publica por definicion: el navegador se la da a Apple/Google al
// suscribirse. Si el par se regenerara, hay que pegar la nueva ACA y el
// telefono debe re-suscribirse (la app lo hace sola al guardar una alerta).
var VAPID_PUBLIC = 'BGjJZeqfHKPsNKP050JPlY6iKV-VHFp62Kygt151iviQXZvHbe7l_HfAFsLjD5iVbv-8iyYCg1H1VIEATAog6Zo';

var wlData = null;          // lo ultimo pintado (items del Worker)
var wlCargando = false;
var wlPedidoNum = 0;        // solo vale la respuesta del ultimo pedido
var wlPedidoMs = 0;         // cuando salio
var WL_REFRESCO_MS = 60000;
var wlSinRed = '';          // el aviso de "no se pudo actualizar" (vacio = anda)
var wlRepintarPend = false; // llegaron datos con algo abierto: se pinta al cerrarlo
var wlQuitando = {};        // simbolos cuyo borrado esta viajando al Worker
var wlFilasTel = {};        // simbolo -> su fila del telefono (las de la watchlist)
// UN solo panel desplegado por vez, sea el detalle del activo o el formulario
// de la alerta: los dos salen de la misma fila y verlos juntos era ruido.
var wlPanelEl = null;       // el panel vivo (se crea por fila, no vive en el HTML)
var wlPanelSym = null;      // de que simbolo es
var wlPanelTipo = null;     // 'detalle' | 'alerta'
var wlDetalleCaja = null;   // la caja del grafico del detalle abierto (telefono)

function wlTiene(sym) {
  var s = String(sym || '').toUpperCase();
  var items = (wlData && wlData.items) || [];
  for (var i = 0; i < items.length; i++) {
    if (items[i].symbol === s) return true;
  }
  return false;
}

function cargarWatchlist(forzar) {
  // El estado de las notificaciones es 100% local (permiso + registro): se
  // pinta al entrar, exista o no red — si no, un fallo de carga lo dejaba
  // clavado en "Checking...".
  pintarEstadoPush();
  // Lo forzado (Refresh, o despues de un cambio) no pinta antes el cache: ahi
  // puede estar todavia lo que se acaba de quitar. Salvo que no haya nada.
  if (!forzar || !wlData) {
    var c = cacheLeer('ga_cache_wl');
    if (c && c.data) wlMostrar(c.data);
  }
  if (wlCargando && !forzar) return;
  wlPedirLista();
}

// Hay algo abierto que un repintado se llevaria puesto: un panel (detalle o
// alerta), una fila corrida o un Undo vivo.
function wlOcupada() { return !!(wlPanelEl || wlFilaAbierta || wlPendiente); }

// Datos nuevos: se guardan siempre y se pintan si no hay nada abierto; si lo
// hay, al cerrarlo (wlRepintarAlCerrar).
function wlMostrar(d) {
  wlData = d;
  if (wlOcupada()) wlRepintarPend = true;
  else renderWatchlist(d);
}
// Espera un instante: cerrar suele ser el primer paso de abrir otra cosa (y la
// fila corrida tarda 220 ms en volver a su lugar).
function wlRepintarAlCerrar() {
  if (!wlRepintarPend) return;
  setTimeout(function () {
    if (wlRepintarPend && wlData && !wlOcupada()) renderWatchlist(wlData);
  }, 260);
}

// La lista quedo cambiada aca (una alerta, un simbolo quitado): se guarda, y la
// respuesta de un pedido que salio antes ya no vale (traeria lo viejo).
function wlCambioLocal() {
  cacheGuardar('ga_cache_wl', wlData);
  if (wlCargando) wlPedirLista();
}

function wlPedirLista() {
  var mio = ++wlPedidoNum;
  wlCargando = true;
  wlPedidoMs = Date.now();
  google.script.run.withSuccessHandler(function (d) {
    if (mio !== wlPedidoNum) return;
    wlCargando = false;
    wlSinRed = '';
    if (!d || d.ok === false) {
      errorTexto((d && d.mensajes || ['Could not load the watchlist.']).join(' '));
      return;
    }
    cacheGuardar('ga_cache_wl', d);
    document.getElementById('wlAviso').innerHTML = '';
    wlMostrar(d);
  }).withFailureHandler(function (err) {
    if (mio !== wlPedidoNum) return;
    wlCargando = false;
    // Con la lista pintada, un fallo no la borra, pero lo dice: si no, Refresh
    // parecia haber andado.
    if (!(wlData && wlData.items)) { sinCargando(); errorEnVista('wlAviso', err, 'the watchlist'); return; }
    var sinRed = /connection|offline|network/i.test(String((err && err.message) || err || ''));
    wlSinRed = '<p class="newsempty">' + (sinRed ? 'No connection' : 'Could not refresh') + ' &mdash; showing saved prices</p>';
    document.getElementById('wlAviso').innerHTML = wlSinRed;
  }).getWatchlist();
  function errorTexto(msj) {
    if (!(wlData && wlData.items)) sinCargando();
    document.getElementById('wlAviso').innerHTML = '<div class="tmsg err">' + esc(msj) + '</div>';
  }
  // Sin lista que mostrar, el "Loading..." de abajo se va y queda el error de
  // arriba (24/09/2026, auditoria A15): antes quedaban los dos.
  function sinCargando() {
    var body = document.getElementById('wlBody');
    if (body && /Loading/.test(body.textContent || '')) body.innerHTML = '';
  }
}
document.getElementById('wlRefreshBtn').onclick = function () { cargarWatchlist(true); };

// Los iconos de las dos acciones, que viven DEBAJO de la fila y aparecen al
// deslizarla (pedido de Guzman, 27/08/2026 noche: la fila se ve limpia, como
// una de Posiciones; las acciones salen con el dedo, como en Mail).
var WL_MAS_SVG = '<svg viewBox="0 0 24 24"><path d="M12 5.5v13M5.5 12h13"/></svg>';
var WL_X_SVG = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';

// Debajo del precio va el % del dia... o, cuando ese precio NO es el de ahora,
// una marca que lo dice (27/08/2026). Guzman reporto que "a veces no aparece
// el valor": el proveedor de precios frena por IP compartida y dejaba la fila
// con un guion. Ahora se muestra el ultimo precio conocido, pero presentarlo
// como si fuera el actual seria mentir — de ahi la etiqueta.
function wlChip(it) {
  var pct = it.cambioPct;
  if (it.enVivo === false && it.precio !== null && it.precio !== undefined) {
    // `precioDe` es la fecha del cierre ('2026-08-27') o 'ultimo'. Se muestra
    // corto: "at close" cuando es un cierre con fecha, "last" cuando es el
    // ultimo precio que llegamos a ver.
    var esFecha = /^\d{4}-\d{2}-\d{2}$/.test(String(it.precioDe || ''));
    return '<span class="wl-viejo">' + (esFecha ? 'at close' : 'last known') + '</span>';
  }
  if (pct === null || pct === undefined || !isFinite(Number(pct))) return '';
  return wlCambioHtml(it.precio, pct);
}
// El cambio del dia como lo escribe TradingView: en plata y en %, juntos y del
// mismo color (5/12/2026). Sin precio queda solo el %.
function wlCambioHtml(precio, pct) {
  var v = wlNum(pct);
  if (v === null) return '';
  var abs = wlCambioAbs(precio, v);
  return '<span class="' + (v >= 0 ? 'up' : 'down') + '">' +
    (abs === null ? '' : esc((abs >= 0 ? '+' : '−') + fmtNum(Math.abs(abs))) + '&ensp;') + esc(signoPct(v, 2)) + '</span>';
}

function renderWatchlist(data) {
  wlData = data;
  var body = document.getElementById('wlBody');
  document.getElementById('wlAviso').innerHTML = wlSinRed;
  wlRepintarPend = false;
  // Las filas se rehacen: la que estuviera deslizada ya no existe, y dejar la
  // referencia viva haria que la proxima apertura intente cerrar un huerfano.
  wlFilaAbierta = null;
  wlFilasTel = {};
  wlCerrarPanel();   // y con el panel, su grafico de velas
  // En pantalla ancha la pantalla es otra (5/12/2026): grafico grande a la
  // izquierda y la lista a la derecha.
  if (wlEsEscritorio()) { renderWatchlistEscritorio(data); pintarEstadoPush(); return; }
  body.onclick = null; body.onkeydown = null;
  body.innerHTML = '';
  // Lo que se esta quitando (con su Undo vivo) no vuelve a aparecer si la
  // lista se repinta mientras tanto (el cache, un sondeo).
  var items = wlVisibles(data);
  // El telefono, "muy TradingView" (segundo pedido de Guzman, 5/12/2026): la
  // misma lista de la PC —la watchlist y, debajo, la cartera por tipo— en
  // secciones plegables, con el cambio del dia en plata y en %, y al tocar una
  // fila el grafico de velas ahi mismo. Las filas de la watchlist conservan su
  // gesto de deslizar (Alert / Remove); las de la cartera no tienen acciones.
  var posiciones = (typeof lastData !== 'undefined' && lastData && lastData.posiciones) || [];
  var secciones = wlSecciones(items, posiciones);
  if (!secciones.length) {
    body.innerHTML = '<div class="vacio"><span class="vic">&#9734;</span><b>Nothing here yet</b>Search a ticker with the magnifier and tap +.</div>';
    pintarEstadoPush();
    return;
  }
  // Con una sola seccion el titulo repetiria el de la tarjeta: no se pinta.
  var conTitulos = secciones.length > 1;
  var plegadas = wlPlegadas();
  secciones.forEach(function (s) {
    var cerrada = conTitulos && plegadas.indexOf(s.id) !== -1;
    if (conTitulos) {
      var tit = document.createElement('button');
      tit.type = 'button';
      tit.className = 'wl-sec';
      tit.setAttribute('aria-expanded', cerrada ? 'false' : 'true');
      tit.innerHTML = '<span class="wl-chev"></span>' + esc(s.titulo) + '<span class="wl-cuenta">' + s.filas.length + '</span>';
      tit.onclick = function () { wlPlegar(s.id); };
      body.appendChild(tit);
    }
    if (cerrada) return;
    s.filas.forEach(function (f) {
      body.appendChild(f.origen === 'wl' ? wlFilaTel(f.it, f) : wlFilaPosTel(f));
    });
  });
  pintarEstadoPush();
}

function wlVisibles(data) {
  return (data.items || []).filter(function (it) {
    return !(wlPendiente && it.symbol === wlPendiente.symbol) && !wlQuitando[it.symbol];
  });
}

// Una posicion de la cartera como fila de la lista del telefono: la misma
// forma que una de la watchlist, sin el panel de acciones (no hay nada que
// quitar ni alerta que armar: no esta en la watchlist).
function wlFilaPosTel(f) {
  var fila = document.createElement('div');
  fila.className = 'wlrow';
  var p = f.pos;
  var identidad = (typeof celdaInstrumentoHtml === 'function')
    ? celdaInstrumentoHtml(p)
    : '<span class="holdcell"><span class="holdid"><span class="sym">' + esc(f.symbol) + '</span></span></span>';
  fila.innerHTML = '<div class="wl-desliza">' + identidad +
    '<div class="wl-spark">' + (typeof sparkDe === 'function' ? sparkDe(p) : '') + '</div>' +
    '<div class="wl-precio"><b>' + (f.precio !== null ? esc(fmtNum(f.precio)) : '&mdash;') + '</b>' +
    wlCambioHtml(f.precio, f.cambioPct) + '</div></div>';
  if (typeof engancharLogos === 'function') engancharLogos(fila);
  var cont = fila.querySelector('.wl-desliza');
  if (cont) cont.onclick = function () { wlCerrarFilas(); wlToggleDetalle(f, fila, f); };
  return fila;
}

// La columna del precio: el numero, el cambio del dia y el objetivo de la alerta.
function wlPrecioHtml(it) {
  var objetivo = '';
  if (it.alerta) {
    objetivo = '<span class="wl-objetivo">' + (it.alerta.disparada ? '&#10003; hit ' : 'alert ') +
      (it.alerta.direccion === 'sube' ? '&#8805; ' : '&#8804; ') + esc(fmtNum(it.alerta.precio)) + '</span>';
  }
  return '<b>' + (it.precio !== null && it.precio !== undefined ? esc(fmtNum(it.precio)) : '&mdash;') + '</b>' +
    wlChip(it) + objetivo;
}

function wlFilaTel(it, f) {
    var fila = document.createElement('div');
    fila.className = 'wlrow';
    wlFilasTel[String(it.symbol || '').toUpperCase()] = fila;
    // El mes de cierres se dibuja con sparkSvg (graficos.js, que carga antes
    // que este archivo): es EL MISMO dibujo de la tarjeta de Posiciones del
    // Inicio, para que las dos pantallas cuenten el mes igual. Sin serie
    // —lo que el proveedor no cubre— la celda queda vacia y no se inventa.
    var spark = (it.spark && it.spark.length > 1 && typeof sparkSvg === 'function')
      ? sparkSvg(it.spark, 64, 28) : '';
    // La identidad sale de celdaInstrumentoHtml (graficos.js): el MISMO logo,
    // simbolo y descripcion de la tarjeta del Inicio y de Posiciones. Se reusa
    // la pieza en vez de copiarla, para que las tres no puedan divergir.
    var identidad = (typeof celdaInstrumentoHtml === 'function')
      ? celdaInstrumentoHtml(it)
      : '<span class="holdcell"><span class="holdid"><span class="sym">' + esc(it.symbol) +
        '</span><span class="desc">' + esc(it.nombre || '') + '</span></span></span>';
    fila.innerHTML = '<div class="wl-desliza">' + identidad +
      '<div class="wl-spark">' + spark + '</div>' +
      '<div class="wl-precio">' + wlPrecioHtml(it) + '</div></div>' +
      '<div class="wl-acciones">' +
      '<button class="wl-accion alerta" aria-label="Price alert for ' + esc(it.symbol) + '">' + WL_MAS_SVG + 'Alert</button>' +
      '<button class="wl-accion quitar" aria-label="Remove ' + esc(it.symbol) + ' from the watchlist">' + WL_X_SVG + 'Remove</button>' +
      '</div>';
    if (typeof engancharLogos === 'function') engancharLogos(fila);
    var accAlerta = fila.querySelector('.wl-accion.alerta');
    var accQuitar = fila.querySelector('.wl-accion.quitar');
    accAlerta.onclick = function () { wlCerrarFilas(); wlToggleForm(wlItemDe(it.symbol) || it, fila); };
    accQuitar.onclick = function () { wlQuitar(it.symbol, accQuitar); };
    // Un toque en la fila abre el detalle del activo, como al tocar una
    // posicion. El gesto de deslizar tiene prioridad: si la fila esta
    // corrida, el toque la cierra y no abre nada (wlEngancharDeslizar).
    wlEngancharDeslizar(fila, function () { wlToggleDetalle(it, fila, f); });
    return fila;
}

// ---------- Watchlist de escritorio: grafico + lista (5/12/2026) ----------
// Pedido de Guzman, con una captura de TradingView: "en la version de pc
// tendria que verse asi la watchlist [...] y a la derecha mis acciones para
// poder ver todo desde ahi, y no tener que usar trading view". Dos paneles:
// a la izquierda el grafico grande del simbolo elegido; a la derecha la lista
// (Symbol / Last / Chg / Chg%) en secciones plegables —la watchlist y, debajo,
// lo que hay en cartera por tipo— y la ficha del elegido. Elegir una fila
// cambia grafico y ficha sin salir de la pantalla.
//
// SOLO en pantalla ancha: renderWatchlist entra aca si esEscritorio()
// (paneles.js, el mismo umbral de 1100px del @media) y las dos cajas nuevas
// (wlGrafico, wlFicha) nacen ocultas por CSS fuera de ese @media.
//
// El grafico es el widget "advanced chart" de TradingView, en el mismo iframe
// sandboxeado que ya usa el detalle de una posicion (crearTvWidget): velas,
// temporalidades, rangos y herramientas de dibujo ya vienen hechos y con datos
// de mercado que la app no tiene (el Worker solo guarda cierres diarios).
var WL_SECCIONES = [
  { id: 'wl', titulo: 'Watchlist' },
  { id: 'etf', titulo: 'ETFs' },
  { id: 'accion', titulo: 'Stocks' },
  { id: 'cripto', titulo: 'Crypto' }
];
var wlSelSym = null;      // el simbolo elegido
var wlGraficoDe = null;   // de que simbolo (y tema) es el iframe vivo
var wlFichaDe = null;     // de que simbolo son los indicadores pintados

function wlEsEscritorio() { return typeof esEscritorio === 'function' && esEscritorio(); }

function wlNum(v) {
  if (v === null || v === undefined || v === '') return null;
  var n = Number(v);
  return isFinite(n) ? n : null;
}
// El cambio del dia en plata sale del precio y del %: precio de ayer =
// precio / (1 + %/100). Sin alguno de los dos no hay numero (no se inventa).
function wlCambioAbs(precio, pct) {
  var p = wlNum(precio), c = wlNum(pct);
  if (p === null || c === null || c <= -100) return null;
  return p - p / (1 + c / 100);
}

// Las secciones con sus filas, ya en la forma comun de las dos fuentes. Pura
// (no toca el DOM): es lo que prueba test-watchlist-escritorio.js.
function wlSecciones(items, posiciones) {
  var porId = { wl: [], etf: [], accion: [], cripto: [] };
  (items || []).forEach(function (it) {
    var vivo = !(it.enVivo === false && wlNum(it.precio) !== null);
    porId.wl.push({
      origen: 'wl', symbol: String(it.symbol || '').toUpperCase(), nombre: it.nombre || '', logo: it.logo || null,
      tipo: it.tipo || null, cripto: !!it.cripto,
      precio: wlNum(it.precio), cambioPct: vivo ? wlNum(it.cambioPct) : null,
      viejo: vivo ? null : (/^\d{4}-\d{2}-\d{2}$/.test(String(it.precioDe || '')) ? 'close' : 'last'),
      precioDe: it.precioDe || null, alerta: it.alerta || null, it: it
    });
  });
  var vistos = {};
  (posiciones || []).forEach(function (p) {
    var sym = String(p.symbol || '').toUpperCase();
    var tipo = (p.tipo === 'etf' || p.tipo === 'cripto' || p.tipo === 'cash') ? p.tipo : (p.cripto ? 'cripto' : 'accion');
    // Lo que no cotiza no va a una lista de mercado: el cash, el dolar
    // digital y el fondo de Itau (que no tiene grafico). OJO: gfTicker NO sirve
    // para esto —lo trae casi toda la cartera (VOO: "VOO")—; filtrar por el
    // dejo la lista de la v268 sin ETFs ni acciones (5/12/2026).
    if (!sym || tipo === 'cash' || sym === 'USDT' || sym === 'LIQUIDEZ' || sym === 'ITAU' || vistos[sym]) return;
    vistos[sym] = true;
    porId[tipo].push({
      origen: 'pos', symbol: sym, nombre: p.nombre || '', logo: p.logo || null, tipo: tipo, cripto: tipo === 'cripto',
      precio: wlNum(p.precioActual), cambioPct: wlNum(p.cambioDia), viejo: null, precioDe: null, alerta: null, pos: p
    });
  });
  var out = [];
  WL_SECCIONES.forEach(function (s) {
    if (porId[s.id].length) out.push({ id: s.id, titulo: s.titulo, filas: porId[s.id] });
  });
  return out;
}

function wlBuscarFila(secciones, sym) {
  var primera = null, hallada = null;
  secciones.forEach(function (s) {
    s.filas.forEach(function (f) {
      if (!primera) primera = f;
      if (!hallada && f.symbol === sym) hallada = f;
    });
  });
  return hallada || primera;
}

// La moneda en que esta el PRECIO de la ficha. Una accion de Paris (gfTicker
// "EPA:TEP") cotiza en euros aunque su valor en cartera vaya en dolares: la
// ficha decia "66.02 USD" (5/12/2026).
function wlMoneda(pos) { return (pos && /^EPA:/.test(String(pos.gfTicker || ''))) ? 'EUR' : 'USD'; }

// El simbolo como lo entiende TradingView: una cripto es su par contra USDT
// en Binance (lo mismo que hace el detalle de una posicion).
// Una accion de Paris llega con gfTicker "EPA:TEP": TradingView la llama
// EURONEXT:TEP (con el simbolo pelado mostraria otra empresa o nada).
function wlTvSimbolo(f) {
  if (f.cripto) return 'BINANCE:' + f.symbol + 'USDT';
  if (f.pos && /^EPA:/.test(String(f.pos.gfTicker || ''))) return 'EURONEXT:' + f.symbol;
  return f.symbol;
}

function wlPlegadas() {
  try { return JSON.parse(localStorage.getItem('ga_wl_plegadas') || '[]') || []; } catch (e) { return []; }
}

function wlClaseSigno(v) { return v === null ? '' : (v >= 0 ? ' up' : ' down'); }

function wlFilaEscHtml(f, elegida) {
  var abs = wlCambioAbs(f.precio, f.cambioPct);
  var identidad = (typeof celdaInstrumentoHtml === 'function')
    ? celdaInstrumentoHtml({ symbol: f.symbol, nombre: f.nombre, logo: f.logo, tipo: f.tipo, cripto: f.cripto })
    : '<span class="holdcell"><span class="holdid"><span class="sym">' + esc(f.symbol) + '</span></span></span>';
  var pctTxt = f.viejo ? '<span class="wl-viejo">' + (f.viejo === 'close' ? 'close' : 'last') + '</span>'
    : (f.cambioPct === null ? '&mdash;' : esc(signoPct(f.cambioPct, 2)));
  return '<button type="button" class="wld-fila' + (elegida ? ' sel' : '') + '" data-sym="' + esc(f.symbol) + '"' +
    (elegida ? ' aria-current="true"' : '') + '>' + identidad +
    '<span class="wld-n">' + (f.precio === null ? '&mdash;' : esc(fmtNum(f.precio))) + '</span>' +
    '<span class="wld-n' + wlClaseSigno(abs) + '">' + (abs === null ? '&mdash;' : esc((abs >= 0 ? '+' : '−') + fmtNum(Math.abs(abs)))) + '</span>' +
    '<span class="wld-n' + (f.viejo ? '' : wlClaseSigno(f.cambioPct)) + '">' + pctTxt + '</span>' +
    (f.alerta ? '<span class="wld-campana" title="Price alert set"></span>' : '') +
    '</button>';
}

function wlListaEscHtml(secciones, sym) {
  var plegadas = wlPlegadas();
  var h = '<div class="wld-cab"><span>Symbol</span><span>Last</span><span>Chg</span><span>Chg%</span></div>';
  secciones.forEach(function (s) {
    var cerrada = plegadas.indexOf(s.id) !== -1;
    h += '<button type="button" class="wld-sec" data-sec="' + esc(s.id) + '" aria-expanded="' + (cerrada ? 'false' : 'true') + '">' +
      '<span class="wld-chev"></span>' + esc(s.titulo) + '<span class="wld-cuenta">' + s.filas.length + '</span></button>';
    if (cerrada) return;
    s.filas.forEach(function (f) { h += wlFilaEscHtml(f, f.symbol === sym); });
  });
  return h;
}

// La rueda de Nueva York: 9:30 a 16:00 de alla, de lunes a viernes (la zona
// horaria resuelve sola el verano y el invierno). No es mercadoAbierto
// (arranque.js): esa franja es mas ancha a proposito, para el sondeo. No sabe
// de feriados.
function wlBolsaAbierta(ahora) {
  var p = {};
  new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(ahora)).forEach(function (x) { p[x.type] = x.value; });
  if (p.weekday === 'Sat' || p.weekday === 'Sun') return false;
  var min = Number(p.hour) * 60 + Number(p.minute);
  return min >= 9 * 60 + 30 && min < 16 * 60;
}

// La ficha del elegido: nombre, precio grande, cambio del dia, de cuando es el
// dato y —si esta en cartera— cuanto hay. `enWl` es su fila de la watchlist
// (o null) y `pos` su posicion (o null): un simbolo puede estar en las dos.
function wlFichaHtml(f, enWl, pos) {
  var abs = wlCambioAbs(f.precio, f.cambioPct);
  var h = '<div class="wld-fid">' + ((typeof celdaInstrumentoHtml === 'function')
    ? celdaInstrumentoHtml({ symbol: f.symbol, nombre: f.nombre, logo: f.logo, tipo: f.tipo, cripto: f.cripto })
    : esc(f.symbol)) + '</div>';
  h += '<div class="wld-fprecio"><b>' + (f.precio === null ? '&mdash;' : esc(fmtNum(f.precio))) + '</b><span>' + wlMoneda(pos || f.pos) + '</span></div>';
  if (f.cambioPct !== null) {
    h += '<div class="wld-fchg' + wlClaseSigno(f.cambioPct) + '">' +
      (abs === null ? '' : esc((abs >= 0 ? '+' : '−') + fmtNum(Math.abs(abs))) + ' ') + esc(signoPct(f.cambioPct, 2)) + '</div>';
  }
  var nota;
  if (f.viejo === 'close') nota = 'Price at close &middot; ' + esc(String(f.precioDe));
  else if (f.viejo === 'last') nota = 'Last known price';
  else if (f.precio === null) nota = 'No price from the provider';
  else if (f.cripto) nota = 'Trades 24/7';
  else nota = wlBolsaAbierta(new Date()) ? 'Market open' : 'Market closed';
  h += '<p class="wld-fnota">' + nota + '</p>';
  if (pos) h += wlPosHtml(pos, f.precio);
  if (enWl) {
    if (enWl.alerta) {
      h += '<p class="wld-falerta">' + (enWl.alerta.disparada ? '&#10003; Alert hit ' : 'Alert ') +
        (enWl.alerta.direccion === 'sube' ? '&#8805; ' : '&#8804; ') + esc(fmtNum(enWl.alerta.precio)) + '</p>';
    }
    h += '<div class="wld-fbot"><button type="button" class="ghostbtn mini" id="wlFichaAlerta">' +
      (enWl.alerta ? 'Edit alert' : 'Price alert') + '</button>' +
      '<button type="button" class="ghostbtn mini" id="wlFichaQuitar">Remove</button>' +
      '<a class="ghostbtn mini" target="_blank" rel="noopener" href="https://www.tradingview.com/chart/?symbol=' +
      encodeURIComponent(wlTvSimbolo(f)) + '">TradingView &#8599;</a></div>';
  } else {
    h += '<div class="wld-fbot"><a class="ghostbtn mini" target="_blank" rel="noopener" href="https://www.tradingview.com/chart/?symbol=' +
      encodeURIComponent(wlTvSimbolo(f)) + '">TradingView &#8599;</a></div>';
  }
  h += '<div id="wlFichaAncla"></div>';
  return h;
}

// Lo que hay en cartera de un simbolo: la usan la ficha de la PC y el detalle
// del telefono.
function wlPosHtml(pos, precio) {
  var pm = wlNum(pos.precioCompra);
  var res = (pm !== null && pm > 0 && precio !== null) ? (precio / pm - 1) * 100 : null;
  return '<div class="detgrid wl-pos">' +
    '<span><span class="detlbl">Quantity</span><b>' + esc(typeof fmtCant === 'function' ? fmtCant(pos.qty) : String(pos.qty)) + '</b></span>' +
    '<span><span class="detlbl">Value</span><b>' + esc(typeof fmt === 'function' ? fmt(pos.valor) : String(pos.valor)) + '</b></span>' +
    '<span><span class="detlbl">Avg price</span><b>' + (pm !== null ? esc(fmtNum(pm)) : '&mdash;') + '</b></span>' +
    '<span><span class="detlbl">Result</span><b class="' + (res === null ? '' : (res >= 0 ? 'up' : 'down')) + '">' +
    (res === null ? '&mdash;' : esc(signoPct(res, 1))) + '</b></span></div>';
}

// `compacto` es el del telefono: sin la columna de herramientas de dibujo, que
// en 375 px se comeria el grafico.
function wlGraficoCfg(simbolo, claro, compacto) {
  return {
    autosize: true, symbol: simbolo, interval: 'D', timezone: 'America/Argentina/Buenos_Aires',
    theme: claro ? 'light' : 'dark', style: '1', locale: 'en',
    withdateranges: true, hide_side_toolbar: !!compacto, allow_symbol_change: false,
    save_image: false, calendar: false, details: false, hotlist: false,
    support_host: 'https://www.tradingview.com'
  };
}

// El grafico de velas, en una caja: la grande de la PC y el detalle del
// telefono. Mismo iframe sandboxeado que crearTvWidget (sin allow-forms,
// allow-modals ni allow-top-navigation), pero SIN el ancla que lo tapa: aca el
// grafico se usa (temporalidad, rango, zoom), no es un link a TradingView.
function wlCrearGraficoTv(caja, f, compacto) {
  var claro = (typeof esTemaClaro === 'function') && esTemaClaro();
  var fr = document.createElement('iframe');
  fr.src = 'https://s.tradingview.com/embed-widget/advanced-chart/?locale=en#' +
    encodeURIComponent(JSON.stringify(wlGraficoCfg(wlTvSimbolo(f), claro, compacto)));
  fr.setAttribute('frameborder', '0');
  fr.setAttribute('title', 'Chart for ' + f.symbol);
  fr.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups');
  fr.setAttribute('referrerpolicy', 'origin');
  fr.className = 'wl-iframe';
  caja.appendChild(fr);
  return fr;
}

// ---------- El grafico propio y el de TradingView (5/12/2026) ----------
// Pedido de Guzman: "que tenga marcada en la grafica la alerta y se pueda
// mover". El widget no deja (caja cerrada), asi que el grafico de fabrica pasa
// a ser el NUESTRO (velas.js): velas del servidor y la alerta como una linea
// que se arrastra. El de TradingView queda a un boton, para los indicadores y
// las herramientas de dibujo. La eleccion se recuerda. Sin velas.js (o si las
// velas no llegan) va el widget, como antes.
var WL_GRAFICO_KEY = 'ga_wl_grafico';
function wlModoGrafico() {
  if (typeof velasMontar !== 'function') return 'tv';
  try { return localStorage.getItem(WL_GRAFICO_KEY) === 'tv' ? 'tv' : 'propio'; } catch (e) { return 'propio'; }
}
function wlItemDe(sym) {
  sym = String(sym || '').toUpperCase();
  var items = (wlData && wlData.items) || [];
  for (var i = 0; i < items.length; i++) if (String(items[i].symbol || '').toUpperCase() === sym) return items[i];
  return null;
}
function wlAlertaDe(sym) {
  var it = wlItemDe(sym);
  return it && it.alerta && wlNum(it.alerta.precio) !== null ? { precio: wlNum(it.alerta.precio), disparada: !!it.alerta.disparada } : null;
}
// Una alerta que el servidor ya guardo (o borro: null), puesta en la lista, en
// el cache y en lo que se ve, sin cerrar lo que este abierto.
function wlAplicarAlerta(sym, alerta) {
  sym = String(sym || '').toUpperCase();
  var it = wlItemDe(sym);
  if (!it) return;
  it.alerta = alerta;
  wlCambioLocal();
  if (!wlOcupada()) { renderWatchlist(wlData); return; }
  wlRepintarPend = true;
  var fila = wlFilasTel[sym];
  var celda = fila && fila.querySelector('.wl-precio');
  if (celda) celda.innerHTML = wlPrecioHtml(it);
  var caja = wlEsEscritorio() ? (wlSelSym === sym ? document.getElementById('wlGrafico') : null)
    : (String(wlPanelSym || '').toUpperCase() === sym ? wlDetalleCaja : null);
  if (caja && caja.wlCtl) caja.wlCtl.ponerAlerta(wlAlertaDe(sym));
}

// La alerta, soltada en otro precio del grafico. `hecho(false)` le devuelve la
// linea a donde estaba. No recarga la lista (en el telefono cerraria el
// detalle que se esta mirando). El aviso ofrece Undo, salvo que la alerta ya
// hubiera sonado: volver a guardarla la re-armaria, que no es como estaba.
function wlMoverAlerta(sym, precio, hecho, sinUndo) {
  var it = wlItemDe(sym);
  if (!it) { hecho(false); return; }
  var antes = wlAlertaDe(sym);
  var falla = function (txt) {
    hecho(false);
    if (typeof avisoFlotante === 'function') avisoFlotante(esc(txt), false);
  };
  google.script.run.withSuccessHandler(function (res) {
    if (!res || res.ok === false) { falla((res && res.mensajes || ['Could not save the alert.']).join(' ')); return; }
    hecho(true);
    // La direccion la decide el servidor, contra el precio de ahora: el de la
    // pantalla puede estar atrasado.
    var ref = wlNum(it.precio);
    wlAplicarAlerta(sym, res.alerta || { precio: precio, direccion: (ref !== null && precio < ref) ? 'baja' : 'sube', disparada: null });
    if (typeof avisoFlotante === 'function') {
      var conUndo = !sinUndo && antes && !antes.disparada;
      avisoFlotante('Alert for ' + esc(sym) + ' moved to ' + esc(fmtNum(precio)) + '.' +
        (conUndo ? '<button type="button" class="avisoflot-accion" id="wlDeshacerAlerta">Undo</button>' : ''), true);
      var b = conUndo ? document.getElementById('wlDeshacerAlerta') : null;
      if (b) b.onclick = function () { b.disabled = true; wlMoverAlerta(sym, antes.precio, function () {}, true); };
    }
    if (typeof suscribirPush === 'function') suscribirPush();
  }).withFailureHandler(function (err) { falla(msgErr(err, 'The alert')); })
    .alertaWatchlist({ symbol: sym, precio: precio, referencia: it.precio });
}

// Monta en `caja` el grafico de `f` con su barra (rangos y el boton que
// alterna). El control de las velas propias queda en caja.wlCtl (null si lo
// que hay es el widget). `forzado` = 'tv' cuando las velas no llegaron: va el
// widget sin tocar la eleccion guardada.
function wlCrearGrafico(caja, f, compacto, forzado) {
  caja.wlCtl = null;
  if (typeof velasMontar !== 'function') return wlCrearGraficoTv(caja, f, compacto);
  var modo = forzado || wlModoGrafico();
  caja.innerHTML = '';
  var marco = document.createElement('div');
  marco.className = 'velas-caja';
  var barra = document.createElement('div');
  barra.className = 'velas-barra';
  var cuerpo = document.createElement('div');
  cuerpo.className = 'velas-cuerpo';
  marco.appendChild(barra);
  marco.appendChild(cuerpo);
  caja.appendChild(marco);
  if (modo === 'propio') {
    caja.wlCtl = velasMontar(cuerpo, f, {
      barra: barra,
      alerta: wlAlertaDe(f.symbol),
      alMoverAlerta: function (precio, hecho) { wlMoverAlerta(f.symbol, precio, hecho); },
      alFallar: function () {
        if (caja.wlCtl) caja.wlCtl.destruir();
        wlCrearGrafico(caja, f, compacto, 'tv');
      }
    });
  } else {
    wlCrearGraficoTv(cuerpo, f, compacto);
  }
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'velas-modo';
  // En el telefono la barra mide 280 px: con los seis rangos no entra la
  // palabra entera.
  b.textContent = modo === 'propio' ? (compacto ? 'TV' : 'TradingView') : 'Chart';
  b.setAttribute('aria-label', modo === 'propio' ? 'Switch to the TradingView chart' : 'Switch to the chart with your alert line');
  b.setAttribute('title', modo === 'propio' ? 'Indicators and drawing tools (TradingView)' : 'Back to the chart with your alert line');
  b.onclick = function () {
    try { localStorage.setItem(WL_GRAFICO_KEY, modo === 'propio' ? 'tv' : 'propio'); } catch (e) {}
    if (caja.wlCtl) caja.wlCtl.destruir();
    wlCrearGrafico(caja, f, compacto);
  };
  barra.appendChild(b);
}

// El grafico se rehace SOLO si cambio el simbolo o el tema: la lista se
// repinta con cada tanda de precios y rehacerlo ahi borraria el zoom y lo
// dibujado. Con el mismo simbolo solo se le pasa la alerta, por si cambio.
function wlPintarGrafico(f) {
  var caja = document.getElementById('wlGrafico');
  if (!caja) return;
  if (!f) {
    if (caja.wlCtl) { caja.wlCtl.destruir(); caja.wlCtl = null; }
    caja.innerHTML = ''; wlGraficoDe = null; return;
  }
  var claro = (typeof esTemaClaro === 'function') && esTemaClaro();
  var clave = wlTvSimbolo(f) + '|' + (claro ? 'l' : 'd');
  if (wlGraficoDe === clave) {
    if (caja.wlCtl) caja.wlCtl.ponerAlerta(wlAlertaDe(f.symbol));
    return;
  }
  if (caja.wlCtl) { caja.wlCtl.destruir(); caja.wlCtl = null; }
  wlGraficoDe = clave;
  caja.innerHTML = '';
  wlCrearGrafico(caja, f, false);
}

function wlPintarFicha(f, secciones) {
  var cab = document.getElementById('wlFichaCab');
  var fund = document.getElementById('wlFichaFund');
  if (!cab) return;
  if (!f) { cab.innerHTML = ''; if (fund) fund.innerHTML = ''; wlFichaDe = null; return; }
  var enWl = null, pos = null;
  secciones.forEach(function (s) {
    s.filas.forEach(function (x) {
      if (x.symbol !== f.symbol) return;
      if (x.origen === 'wl') enWl = x; else pos = x.pos;
    });
  });
  cab.innerHTML = wlFichaHtml(f, enWl, pos);
  if (typeof engancharLogos === 'function') engancharLogos(cab);
  var bAlerta = document.getElementById('wlFichaAlerta');
  var bQuitar = document.getElementById('wlFichaQuitar');
  if (enWl && bAlerta) bAlerta.onclick = function () { wlToggleForm(enWl.it, document.getElementById('wlFichaAncla')); };
  if (enWl && bQuitar) bQuitar.onclick = function () { wlQuitar(f.symbol, null); renderWatchlist(wlData); };
  // Los indicadores se piden una vez por simbolo, no en cada repintado.
  if (fund && wlFichaDe !== f.symbol) {
    wlFichaDe = f.symbol;
    fund.innerHTML = '';
    if (typeof cargarFundamentales === 'function') cargarFundamentales(f.symbol, fund);
  }
}

var wlLlevarALaVista = false;   // solo cuando se elige una fila, no en cada repintado
function wlElegir(sym) {
  wlSelSym = String(sym || '').toUpperCase();
  try { localStorage.setItem('ga_wl_sel', wlSelSym); } catch (e) {}
  wlCerrarPanel();
  wlLlevarALaVista = true;
  if (wlData) renderWatchlist(wlData);
  wlLlevarALaVista = false;
}

function renderWatchlistEscritorio(data) {
  var body = document.getElementById('wlBody');
  var items = wlVisibles(data);
  var posiciones = (typeof lastData !== 'undefined' && lastData && lastData.posiciones) || [];
  var secciones = wlSecciones(items, posiciones);
  if (!secciones.length) {
    body.innerHTML = '<div class="vacio"><span class="vic">&#9734;</span><b>Nothing here yet</b>Search a ticker with the magnifier and tap +.</div>';
    wlPintarGrafico(null); wlPintarFicha(null, secciones);
    return;
  }
  if (!wlSelSym) { try { wlSelSym = localStorage.getItem('ga_wl_sel') || null; } catch (e) {} }
  var f = wlBuscarFila(secciones, wlSelSym);
  wlSelSym = f.symbol;
  // El foco del teclado se conserva: la lista se rehace entera y, sin esto,
  // bajar con las flechas se cortaba en la primera fila.
  var conFoco = !!(document.activeElement && body.contains && body.contains(document.activeElement));
  body.innerHTML = wlListaEscHtml(secciones, f.symbol);
  if (typeof engancharLogos === 'function') engancharLogos(body);
  var sel = body.querySelector ? body.querySelector('.wld-fila.sel') : null;
  if (sel && conFoco && sel.focus) sel.focus({ preventScroll: true });
  // La recien elegida, a la vista (con las flechas se iba por debajo del borde).
  if (wlLlevarALaVista && sel && sel.scrollIntoView) { try { sel.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
  // UN oyente para toda la lista (las filas se rehacen en cada repintado).
  body.onclick = function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    var sec = t.closest('.wld-sec');
    if (sec) { wlPlegar(sec.getAttribute('data-sec')); return; }
    var fila = t.closest('.wld-fila');
    if (fila) wlElegir(fila.getAttribute('data-sym'));
  };
  // Flechas arriba/abajo recorren la lista, como en TradingView.
  body.onkeydown = function (e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    var sig = wlVecina(secciones, wlSelSym, e.key === 'ArrowDown' ? 1 : -1);
    if (!sig) return;
    if (e.preventDefault) e.preventDefault();
    wlElegir(sig);
  };
  wlPintarGrafico(f);
  wlPintarFicha(f, secciones);
}

// La fila de al lado entre las VISIBLES (las de una seccion plegada no cuentan).
function wlVecina(secciones, sym, paso) {
  var plegadas = wlPlegadas(), orden = [];
  secciones.forEach(function (s) {
    if (plegadas.indexOf(s.id) !== -1) return;
    s.filas.forEach(function (f) { if (orden.indexOf(f.symbol) === -1) orden.push(f.symbol); });
  });
  var i = orden.indexOf(sym);
  if (i === -1) return orden[0] || null;
  var j = i + paso;
  return (j < 0 || j >= orden.length) ? null : orden[j];
}

function wlPlegar(id) {
  var p = wlPlegadas(), i = p.indexOf(id);
  if (i === -1) p.push(id); else p.splice(i, 1);
  try { localStorage.setItem('ga_wl_plegadas', JSON.stringify(p)); } catch (e) {}
  if (wlData) renderWatchlist(wlData);
}

// Llegan precios nuevos de la cartera (render, arranque.js): la lista los
// muestra si la pantalla esta a la vista y no hay un formulario abierto. Y de
// paso se piden los de la watchlist, que no vienen con la cartera: como mucho
// uno por minuto y de a uno.
function wlAlLlegarPrecios() {
  if (!wlData) return;
  var v = document.getElementById('view-watchlist');
  if (!v || v.style.display === 'none') return;
  // Con un panel abierto (detalle, alerta) o una fila corrida no se repinta:
  // se llevaria puesto lo que se esta mirando. Se pinta al cerrarlo.
  if (wlOcupada()) { wlRepintarPend = true; return; }
  renderWatchlist(wlData);
  if (document.hidden || wlCargando || Date.now() - wlPedidoMs < WL_REFRESCO_MS) return;
  wlPedirLista();
}

// Achicar o agrandar la ventana cruzando el umbral repinta con la otra forma;
// al pasar a telefono se suelta el grafico (queda oculto, pero seguiria vivo).
(function () {
  try {
    if (typeof window === 'undefined' || !window.matchMedia || typeof ESCRITORIO_MIN_PX === 'undefined') return;
    var mq = window.matchMedia('(min-width: ' + ESCRITORIO_MIN_PX + 'px)');
    var alCambiar = function () {
      if (!wlEsEscritorio()) { wlPintarGrafico(null); wlPintarFicha(null, []); }
      if (wlData) renderWatchlist(wlData);
    };
    if (mq.addEventListener) mq.addEventListener('change', alCambiar);
    else if (mq.addListener) mq.addListener(alCambiar);
  } catch (e) {}
})();

// ---------- Deslizar una fila para ver sus acciones ----------
// El gesto de Mail (referencia de Guzman): la fila se ve limpia y las dos
// acciones estan debajo, a la derecha. Tres decisiones:
//
// 1. ABRE EN CUALQUIER DIRECCION. Guzman lo pidio como "deslizo a la derecha";
//    el patron de iOS revela las acciones deslizando a la IZQUIERDA. En vez de
//    adivinar cual quiso, con la fila cerrada cualquier arrastre horizontal la
//    abre — el panel siempre sale del mismo lado, asi que no hay ambiguedad de
//    que va a pasar. Ya abierta, arrastrar hacia la derecha la cierra.
// 2. LA DIRECCION SE DECIDE UNA VEZ, en los primeros pixeles: si el dedo va
//    mas vertical que horizontal, el gesto es de la pagina y no se toca. Sin
//    ese candado, bajar la lista con el pulgar abriria filas sin querer.
// 3. SOLO UNA ABIERTA. Abrir una cierra la otra, y un toque en el contenido
//    de una fila abierta la cierra en vez de disparar nada.
var wlFilaAbierta = null;

function wlCerrarFilas(salvo) {
  if (wlFilaAbierta && wlFilaAbierta !== salvo && wlFilaAbierta._cerrar) wlFilaAbierta._cerrar();
}

function wlEngancharDeslizar(fila, alTocar) {
  var contenido = fila.querySelector('.wl-desliza');
  var acciones = fila.querySelector('.wl-acciones');
  if (!contenido || !acciones) return;
  var abierto = false, ancho = 0, x0 = 0, y0 = 0, dx = 0, arrastrando = false, decidido = false;

  function poner(px) { contenido.style.transform = 'translateX(' + px + 'px)'; }
  function abrir() {
    wlCerrarFilas(fila);
    abierto = true; wlFilaAbierta = fila;
    poner(-anchoAcciones());
  }
  function cerrar() {
    abierto = false;
    if (wlFilaAbierta === fila) wlFilaAbierta = null;
    poner(0);
    wlRepintarAlCerrar();
  }
  function anchoAcciones() {
    // Se mide en el momento: depende del ancho real del panel, que a su vez
    // depende del tamano de letra del sistema.
    ancho = acciones.offsetWidth || 148;
    return ancho;
  }
  fila._cerrar = cerrar;

  fila.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    x0 = e.clientX; y0 = e.clientY; dx = 0;
    arrastrando = false; decidido = false;
    // Pegado al borde izquierdo el dedo es del menu (vistas.js, 24/09/2026):
    // la fila no se corre. 'decidido' sin 'arrastrando' hace que ni el
    // movimiento ni el toque la toquen.
    if (e.pointerType !== 'mouse' && typeof MENU_BORDE_PX !== 'undefined' && e.clientX <= MENU_BORDE_PX) { decidido = true; return; }
    anchoAcciones();
  });

  fila.addEventListener('pointermove', function (e) {
    if (decidido && !arrastrando) return;
    dx = e.clientX - x0;
    var dy = e.clientY - y0;
    if (!decidido) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      decidido = true;
      arrastrando = Math.abs(dx) > Math.abs(dy);
      if (!arrastrando) return;                 // el gesto es de la pagina
      fila.classList.add('arrastrando');
      try { fila.setPointerCapture(e.pointerId); } catch (err) {}
    }
    // Cerrada: cualquier direccion la va abriendo. Abierta: solo se cierra
    // arrastrando hacia la derecha.
    var px = abierto ? Math.min(0, -ancho + Math.max(0, dx)) : -Math.min(Math.abs(dx), ancho);
    poner(px);
  });

  function soltar() {
    if (!arrastrando) {
      // Un toque limpio sobre una fila abierta la cierra (y no dispara nada).
      if (abierto && decidido === false) cerrar();
      return;
    }
    fila.classList.remove('arrastrando');
    arrastrando = false;
    var mitad = ancho / 2;
    if (abierto) { if (dx > mitad) cerrar(); else abrir(); }
    else if (Math.abs(dx) > mitad) abrir();
    else cerrar();
  }
  fila.addEventListener('pointerup', soltar);
  fila.addEventListener('pointercancel', function () {
    fila.classList.remove('arrastrando');
    arrastrando = false;
    if (abierto) abrir(); else cerrar();
  });
  // Un toque en el contenido: si la fila esta corrida, la cierra (y nada mas
  // — el toque que "guarda" el gesto no puede disparar tambien una pantalla).
  // Si esta en su lugar, abre el detalle del activo.
  contenido.addEventListener('click', function () {
    if (arrastrando || decidido) return;      // veniamos de un gesto, no de un toque
    if (abierto) { cerrar(); return; }
    if (alTocar) alTocar();
  });
}

// Quitar se puede deshacer (24/09/2026, auditoria general A7). Antes el toque
// borraba en el acto, y con la alerta armada adentro: un roce de mas al
// deslizar la fila y habia que volver a buscar el simbolo y cargar el
// objetivo de nuevo. Ahora la fila se va de la vista al instante, el aviso
// flotante ofrece "Undo" durante WL_DESHACER_MS, y recien ahi se le pide al
// Worker. Deshacer no le pide nada a nadie: la fila vuelve tal cual, con su
// lugar y su alerta (volver a agregarla la mandaba al final y sin alerta).
// Si la app se va al fondo antes, se borra en el momento: el gesto ya fue.
var WL_DESHACER_MS = 6000;
var wlPendiente = null;   // { symbol, fila, reloj }
function wlQuitar(symbol, btn) {
  wlConfirmarQuitar();   // uno por vez: el anterior se borra ya
  var fila = btn && btn.closest ? btn.closest('.wlrow') : null;
  if (fila) fila.style.display = 'none';
  wlPendiente = { symbol: symbol, fila: fila, reloj: setTimeout(wlConfirmarQuitar, WL_DESHACER_MS) };
  if (typeof avisoFlotante === 'function') {
    avisoFlotante('Removed <b>' + esc(symbol) + '</b> from the watchlist.' +
      '<button type="button" class="avisoflot-accion" id="wlDeshacer">Undo</button>', true);
    var b = document.getElementById('wlDeshacer');
    if (b) b.onclick = function () { wlDeshacerQuitar(); };
  }
}
function wlDeshacerQuitar() {
  var p = wlPendiente;
  if (!p) return;
  wlPendiente = null;
  clearTimeout(p.reloj);
  wlVolverFila(p);
  if (typeof cerrarAvisoFlotante === 'function') cerrarAvisoFlotante();
}
// La fila vuelve: si sigue en la pagina, se muestra; si la lista se repinto
// en el medio (la fila vieja ya no esta), se repinta de nuevo, ahora con ella.
function wlVolverFila(p) {
  if (p.fila && p.fila.parentNode) p.fila.style.display = '';
  else if (wlData) wlMostrar(wlData);
  wlRepintarAlCerrar();
}
function wlConfirmarQuitar() {
  var p = wlPendiente;
  if (!p) return;
  wlPendiente = null;
  clearTimeout(p.reloj);
  // Mientras el borrado viaja, un repintado no la trae de vuelta.
  wlQuitando[p.symbol] = true;
  google.script.run.withSuccessHandler(function (res) {
    delete wlQuitando[p.symbol];
    if (wlData && !(res && res.ok === false)) {
      wlData.items = (wlData.items || []).filter(function (it) { return it.symbol !== p.symbol; });
      cacheGuardar('ga_cache_wl', wlData);
    }
    cargarWatchlist(true);
  }).withFailureHandler(function (err) {
    delete wlQuitando[p.symbol];
    wlVolverFila(p);
    errorEnVista('wlAviso', err, 'removing ' + p.symbol);
  }).quitarWatchlist({ symbol: p.symbol });
}
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'hidden') wlConfirmarQuitar();
});

// Cierra el panel que hubiera (detalle o alerta) y dice cual era. Los paneles
// se crean y se borran POR REFERENCIA, no buscandolos por id: la lista se
// repinta entera cada vez que llegan datos nuevos.
function wlCerrarPanel() {
  var era = wlPanelTipo && (wlPanelTipo + ':' + wlPanelSym);
  // El grafico propio del detalle se desmonta (si no, queda vivo sin caja).
  if (wlDetalleCaja && wlDetalleCaja.wlCtl) { wlDetalleCaja.wlCtl.destruir(); wlDetalleCaja.wlCtl = null; }
  wlDetalleCaja = null;
  if (wlPanelEl && wlPanelEl.parentNode) wlPanelEl.parentNode.removeChild(wlPanelEl);
  wlPanelEl = null; wlPanelSym = null; wlPanelTipo = null;
  wlRepintarAlCerrar();
  return era;
}

// El detalle del activo, al tocar la fila (27/08/2026). Es lo MISMO que se ve
// al tocar una posicion —los indicadores que le corresponden a su tipo de
// activo y el grafico— reusando las dos piezas de graficos.js:
// cargarFundamentales y crearTvWidget. Lo que NO se muestra son los numeros de
// una posicion (precio medio, costo, resultado): en la watchlist no tenes el
// activo, y esas tres celdas vacias serian una promesa incumplida.
function wlToggleDetalle(it, fila, f) {
  if (wlCerrarPanel() === 'detalle:' + it.symbol) return;   // segundo toque: cierra
  var sym = String(it.symbol || '').toUpperCase();
  // `f` es la fila en la forma comun (wlSecciones): trae si es cripto y, si
  // esta en cartera, la posicion. Sin ella alcanza con el simbolo.
  f = f || { symbol: sym, cripto: !!it.cripto, precio: wlNum(it.precio), pos: null };
  var d = document.createElement('div');
  d.className = 'wl-detalle';
  // Orden: el grafico primero (las velas, 5/12/2026), despues lo que hay en
  // cartera y al final los indicadores.
  var g = document.createElement('div');
  g.className = 'wl-velas';
  d.appendChild(g);
  if (f.pos) {
    var p = document.createElement('div');
    p.innerHTML = wlPosHtml(f.pos, f.precio);
    d.appendChild(p);
  }
  var fund = document.createElement('div');
  fund.className = 'detfund';
  d.appendChild(fund);
  fila.parentNode.insertBefore(d, fila.nextSibling);
  wlPanelEl = d; wlPanelSym = it.symbol; wlPanelTipo = 'detalle';
  wlDetalleCaja = g;
  wlCrearGrafico(g, f, true);
  if (typeof cargarFundamentales === 'function') cargarFundamentales(sym, fund);
}

// El formulario de alerta, en el mismo lugar y con la misma regla: uno por vez.
function wlToggleForm(it, fila) {
  if (wlCerrarPanel() === 'alerta:' + it.symbol) return;
  var f = document.createElement('div');
  f.className = 'wl-alertform tradeform';
  var actual = (it.precio !== null && it.precio !== undefined) ? fmtNum(it.precio) : null;
  f.innerHTML = '<label for="wlObjetivo">Alert price for ' + esc(it.symbol) +
    (actual ? ' (now ' + esc(actual) + ')' : '') + '</label>' +
    '<input id="wlObjetivo" type="number" inputmode="decimal" step="any" min="0" placeholder="' + (actual ? esc(actual) : '0.00') + '"' +
    (it.alerta ? ' value="' + esc(String(it.alerta.precio)) + '"' : '') + '>' +
    '<button class="bigbtn" id="wlAlertGuardar">Save alert</button>' +
    (it.alerta ? '<button class="ghostbtn" id="wlAlertBorrar">Remove alert</button>' : '') +
    '<div id="wlAlertMsg"></div>';
  fila.parentNode.insertBefore(f, fila.nextSibling);
  wlPanelEl = f; wlPanelSym = it.symbol; wlPanelTipo = 'alerta';
  document.getElementById('wlAlertGuardar').onclick = function () { wlGuardarAlerta(it, this); };
  var borrar = document.getElementById('wlAlertBorrar');
  if (borrar) borrar.onclick = function () { wlMandarAlerta(it.symbol, 0, null, this); };
}

function wlGuardarAlerta(it, btn) {
  var objetivo = parseFloat(document.getElementById('wlObjetivo').value);
  var msg = document.getElementById('wlAlertMsg');
  if (!isFinite(objetivo) || objetivo <= 0) {
    msg.innerHTML = '<div class="tmsg err">Invalid price.</div>';
    return;
  }
  // El permiso de notificaciones se pide ACA, dentro del toque (iOS solo lo
  // acepta en un gesto del usuario, igual que WebAuthn). La suscripcion en
  // si puede seguir despues, ya sin gesto.
  if (window.Notification && Notification.permission === 'default') {
    try { Notification.requestPermission().then(function () { pintarEstadoPush(); suscribirPush(); }); } catch (e) {}
  }
  wlMandarAlerta(it.symbol, objetivo, it.precio, btn);
}

function wlMandarAlerta(symbol, objetivo, referencia, btn) {
  var msg = document.getElementById('wlAlertMsg');
  btn.disabled = true;
  google.script.run.withSuccessHandler(function (res) {
    btn.disabled = false;
    if (!res || res.ok === false) {
      msg.innerHTML = '<div class="tmsg err">' + esc((res && res.mensajes || ['Could not save the alert.']).join(' ')) + '</div>';
      return;
    }
    wlCerrarPanel();
    suscribirPush();
    // Lo guardado (o borrado) se ve ya; la recarga lo confirma.
    if (res.alerta !== undefined) wlAplicarAlerta(symbol, res.alerta);
    cargarWatchlist(true);
  }).withFailureHandler(function (err) {
    btn.disabled = false;
    msg.innerHTML = '<div class="tmsg err">' + esc(msgErr(err, 'The alert')) + '</div>';
  }).alertaWatchlist({ symbol: symbol, precio: objetivo, referencia: referencia });
}

// ---------- Notificaciones push ----------
// La suscripcion se registra en el Worker (tabla push_suscripciones); el
// barrido del cron le empuja las alertas. Re-suscribirse pisa, no duplica,
// asi que llamarlo en cada guardado de alerta es inocuo y repara solo una
// suscripcion vencida.
function wlB64aBytes(s) {
  var b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  var bin = atob(b64);
  var out = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function pushSoportado() {
  return 'serviceWorker' in navigator && 'PushManager' in window && window.Notification;
}

// La suscripcion REAL (9/10/2026, auditoria). Hasta hoy el telefono se
// suscribia solo al guardar una alerta de precio, y la tarjeta decia "Alerts
// will notify this phone" por un dato guardado (ga_push_ok) que nunca se
// borraba: si iOS cambiaba la suscripcion, o se reinstalaba la app, el Worker
// la borraba al primer 404/410 y la pantalla seguia diciendo que andaba.
// Desde v243 ese push es el UNICO recordatorio del corte de BTG del dia 7.
// Ahora, al abrir o desbloquear, se le pregunta al navegador (getSubscription):
// si no hay, se suscribe solo; si hay, se re-registra en el Worker como mucho
// una vez por dia (alla es un upsert: pisa, no duplica). Si suscribir sin un
// toque falla, la tarjeta ofrece "Enable notifications".
var PUSH_REGISTRO_MS = 24 * 60 * 60 * 1000;
// sub: true/false cuando se sabe, null mientras no se pregunto.
var pushEstado = { sub: null, necesitaToque: false };
try { localStorage.removeItem('ga_push_ok'); } catch (e) {}   // la marca vieja ya no dice nada

function registrarSub(sub, forzar) {
  var ultimo = 0;
  try { ultimo = parseInt(localStorage.getItem('ga_push_reg') || '0', 10) || 0; } catch (e) {}
  if (!forzar && ultimo && Date.now() - ultimo >= 0 && Date.now() - ultimo < PUSH_REGISTRO_MS) return;
  google.script.run.withSuccessHandler(function (res) {
    if (res && res.ok) { try { localStorage.setItem('ga_push_reg', String(Date.now())); } catch (e) {} }
  }).withFailureHandler(function () { /* el proximo arranque reintenta */ })
    .registrarPush({ sub: sub.toJSON() });
}
function pushQuedo(sub) {
  pushEstado.sub = !!sub;
  pushEstado.necesitaToque = !sub;
  pintarEstadoPush();
}
// `conToque`: viene de un boton (iOS solo deja pedir permiso dentro de un
// toque). Sin toque, si el permiso no esta dado, solo pinta el estado.
function suscribirPush(conToque) {
  if (!pushSoportado() || Notification.permission !== 'granted') { pintarEstadoPush(); return Promise.resolve(false); }
  return navigator.serviceWorker.ready.then(function (reg) {
    return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wlB64aBytes(VAPID_PUBLIC) });
  }).then(function (sub) {
    registrarSub(sub, true);
    pushQuedo(sub);
    return true;
  }).catch(function () {
    // En iOS suscribir puede fallar sin un toque, o si la PWA no esta
    // instalada en la pantalla de inicio: el estado ofrece el boton.
    pushQuedo(null);
    return false;
  });
}
// Al abrir (arranque.js) y al desbloquear (seguridad.js).
function revisarPush() {
  if (!pushSoportado() || Notification.permission !== 'granted' || (typeof getApiToken === 'function' && !getApiToken())) {
    pintarEstadoPush();
    return Promise.resolve(null);
  }
  return navigator.serviceWorker.ready.then(function (reg) {
    return reg.pushManager.getSubscription();
  }).then(function (sub) {
    if (!sub) return suscribirPush(false);
    registrarSub(sub, false);
    pushQuedo(sub);
    return true;
  }).catch(function () { pushQuedo(null); return false; });
}

// Lo que avisa este telefono, nombrado entero: desde el 30/09 y el 2/10 no
// son solo las alertas de precio.
var PUSH_QUE = 'price alerts, sharp moves in your positions, and the BTG reminder on the 7th';
// Dos lugares (bucle de mejora, vuelta 2, 22/11/2026): la tarjeta de la
// Watchlist (wlPushCard) aparece SOLO cuando hay algo que hacer o avisar; el
// "todo anda" y el boton de prueba viven en Settings (cfgPushEstado +
// wlPushProbar). Se pintan los dos a la vez, en cada llamada: asi Settings
// queda al dia sin tocar vistas.js (revisarPush corre al abrir, al desbloquear
// y al volver a la app, que es cuando el permiso pudo cambiar en iOS).
// "Checking" tambien oculta la tarjeta: es pasajero (revisarPush tarda 2,5 s
// al abrir) y mostrarlo hacia parpadear la tarjeta en cada arranque.
// Donde se desbloquean: en el iPhone (y el iPad, que se presenta como una Mac
// con pantalla tactil) en los ajustes de iOS; en el resto, en el navegador.
function wlEsIOS() {
  var ua = String(navigator.userAgent || '');
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}
function pintarEstadoPush() {
  var el = document.getElementById('wlPushEstado');
  var card = document.getElementById('wlPushCard');
  var cfg = document.getElementById('cfgPushEstado');
  var btn = document.getElementById('wlPushProbar');
  var act = document.getElementById('wlPushActivar');
  if (!el) return;
  if (btn) btn.style.display = 'none';
  if (act) act.style.display = 'none';
  var visible = true;
  var corto = 'Off on this phone. Turn them on from the Watchlist tab.';
  if (!pushSoportado()) {
    el.innerHTML = 'This browser cannot receive push notifications. On iPhone, the app must be added to the Home Screen.';
  } else if (Notification.permission === 'denied') {
    var donde = wlEsIOS() ? 'iOS Settings &rarr; Notifications' : 'your browser&rsquo;s site settings';
    el.innerHTML = 'Notifications are blocked. Enable them for this app in ' + donde + '.';
    // Bloqueadas no se arreglan desde la Watchlist (ahi no hay boton que valga:
    // iOS ya no vuelve a preguntar), sino en los ajustes de iOS. Settings
    // mandaba a la pestaña equivocada (bucle de mejora, vuelta 3, 22/11/2026).
    corto = 'Blocked: allow them in ' + donde + '.';
  } else if (Notification.permission === 'granted' && pushEstado.sub === true) {
    el.innerHTML = 'This phone gets ' + PUSH_QUE + ', even with the app closed.';
    corto = 'On: this phone gets alerts even with the app closed.';
    visible = false;
    if (btn) btn.style.display = '';
  } else if (Notification.permission === 'granted' && pushEstado.sub === null) {
    el.innerHTML = 'Checking notifications on this phone&hellip;';
    corto = 'Checking&hellip;';
    visible = false;
  } else if (Notification.permission === 'granted') {
    el.innerHTML = 'Notifications are not reaching this phone right now. Tap to turn them back on: ' + PUSH_QUE + '.';
    if (act) act.style.display = '';
  } else {
    el.innerHTML = 'Turn on notifications to get ' + PUSH_QUE + '.';
    if (act) act.style.display = '';
  }
  if (card) card.style.display = visible ? '' : 'none';
  if (cfg) cfg.innerHTML = corto;
}

// El boton: pedir permiso (si falta) y suscribir, DENTRO del toque.
(function () {
  var act = document.getElementById('wlPushActivar');
  if (!act) return;
  act.onclick = function () {
    if (!pushSoportado()) { pintarEstadoPush(); return; }
    act.disabled = true;
    var listo = function () { act.disabled = false; };
    if (Notification.permission === 'default') {
      try {
        Notification.requestPermission().then(function () { return suscribirPush(true); }).then(listo, listo);
      } catch (e) { listo(); }
      return;
    }
    suscribirPush(true).then(listo, listo);
  };
})();

document.getElementById('wlPushProbar').onclick = function () {
  var btn = this;
  var msg = document.getElementById('wlPushMsg');
  btn.disabled = true;
  google.script.run.withSuccessHandler(function (res) {
    btn.disabled = false;
    msg.innerHTML = (res && res.ok)
      ? '<div class="tmsg ok">&#10003; Sent to ' + res.dispositivos + ' device(s). It can take a few seconds.</div>'
      : '<div class="tmsg err">' + esc((res && res.mensajes || ['It did not go out.']).join(' ')) + '</div>';
  }).withFailureHandler(function (err) {
    btn.disabled = false;
    msg.innerHTML = '<div class="tmsg err">' + esc(msgErr(err, 'The test')) + '</div>';
  }).probarPush();
};
