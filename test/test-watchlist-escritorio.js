// Arnés de la WATCHLIST DE ESCRITORIO (5/12/2026). Pedido de Guzmán con una
// captura de TradingView: en la PC, el gráfico grande a la izquierda y a la
// derecha la lista (watchlist + cartera) con la ficha del símbolo elegido.
//
// Lo que custodia:
//   - que las secciones salgan de las DOS fuentes (watchlist y posiciones),
//     sin lo que no cotiza y sin inventar números que no llegaron;
//   - que elegir una fila cambie el gráfico y la ficha, y que repintar la
//     lista con el MISMO símbolo no rehaga el iframe (se perdería el zoom);
//   - que el gráfico siga siendo un iframe sandboxeado de TradingView, dentro
//     de lo que la CSP permite;
//   - que el TELÉFONO muestre la misma lista a su manera (segundo pedido,
//     "muy tradingview"): secciones plegables, filas deslizables solo en la
//     watchlist, y las velas al tocar una fila;
//   - y que las reglas de la reja de dos paneles vivan dentro del @media.
// No mide geometría (no hay navegador): eso se miró a mano a 1440 y a 375 px.
var ruta = require('./_ruta');
var fs = require('fs');
var path = require('path');
var html = ruta.leerIndex();
var crudo = ruta.leerIndexCrudo();
var codigo = ruta.bloque(html,
  '// ---------- Watchlist (pestana de la barra) ----------',
  '// Ojito de privacidad');

var asserts = 0, fallos = 0;
function ok(cond, msg) {
  asserts++;
  if (!cond) { fallos++; console.log('  FALLA: ' + msg); }
  else console.log('  ok   ' + msg);
}

function montar(ancho) {
  var estado = { elems: {}, creados: [], fundamentales: [], guardado: {}, ancha: ancho !== false, relojes: [] };
  function nuevoElem(id) {
    return {
      id: id, style: {}, innerHTML: '', className: '', hijos: [], attrs: {},
      appendChild: function (h) { this.hijos.push(h); h.parentNode = this; return h; },
      insertBefore: function (h) { this.hijos.push(h); h.parentNode = this; return h; },
      removeChild: function () {}, addEventListener: function () {},
      setAttribute: function (k, v) { this.attrs[k] = v; },
      getAttribute: function (k) { return this.attrs[k]; },
      classList: { add: function () {}, remove: function () {}, toggle: function () {} },
      // Las filas del telefono buscan sus piezas (los dos botones, la capa
      // deslizable): a un elemento CREADO se le contesta una pieza; a los del
      // documento, nada (asi el foco de la lista ancha no encuentra a quien darselo).
      querySelector: function (sel) {
        if (!this.tag) return null;
        this._p = this._p || {};
        if (!this._p[sel]) this._p[sel] = { style: {}, addEventListener: function () {}, offsetWidth: 148 };
        return this._p[sel];
      },
      querySelectorAll: function () { return []; },
      contains: function () { return false; }
    };
  }
  function elem(id) {
    if (!estado.elems[id]) estado.elems[id] = nuevoElem(id);
    return estado.elems[id];
  }
  var run = {
    withSuccessHandler: function () { return run; }, withFailureHandler: function () { return run; },
    getWatchlist: function () {}, quitarWatchlist: function (a) { estado.quitado = a; }, alertaWatchlist: function () {},
    registrarPush: function () {}, probarPush: function () {}
  };
  var ctx = {
    document: {
      getElementById: elem, activeElement: null, visibilityState: 'visible', addEventListener: function () {},
      createElement: function (tag) { var e = nuevoElem('_' + tag); e.tag = tag; estado.creados.push(e); return e; }
    },
    window: {}, navigator: {},
    localStorage: {
      getItem: function (k) { return estado.guardado[k] === undefined ? null : estado.guardado[k]; },
      setItem: function (k, v) { estado.guardado[k] = String(v); }, removeItem: function (k) { delete estado.guardado[k]; }
    },
    atob: function () { return ''; }, Uint8Array: Uint8Array,
    cacheLeer: function () { return null; }, cacheGuardar: function () {}, errorEnVista: function () {},
    // esc DE VERDAD: acá se prueba que un símbolo raro no llegue crudo al HTML.
    esc: function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); },
    fmt: function (n) { return 'USD ' + n; },
    fmtNum: function (n) { return Number(n).toFixed(2); },
    fmtCant: function (n) { return String(n); },
    signoPct: function (v, d) { return (v >= 0 ? '+' : '') + v.toFixed(d) + '%'; },
    msgErr: function (e, s) { return s; },
    sparkSvg: function () { return '<svg></svg>'; },
    celdaInstrumentoHtml: function (h) { return '<span class="holdcell" data-identidad="' + h.symbol + '" data-tipo="' + (h.tipo || '') + '"></span>'; },
    engancharLogos: function () {},
    cargarFundamentales: function (sym) { estado.fundamentales.push(sym); },
    crearTvWidget: function () {},
    esTemaClaro: function () { return !!estado.claro; },
    mercadoAbierto: function () { return false; },
    esEscritorio: function () { return estado.ancha; },
    lastData: { posiciones: POSICIONES },
    google: { script: { run: run } },
    setTimeout: function (f) { estado.relojes.push(f); return estado.relojes.length; },
    clearTimeout: function () {},
    avisoFlotante: function () {}, cerrarAvisoFlotante: function () {}
  };
  var nombres = Object.keys(ctx);
  var fn = new Function(nombres.join(','), codigo +
    '\nreturn { renderWatchlist: renderWatchlist, wlSecciones: wlSecciones, wlCambioAbs: wlCambioAbs, wlTvSimbolo: wlTvSimbolo,' +
    ' wlVecina: wlVecina, wlFichaHtml: wlFichaHtml, wlGraficoCfg: wlGraficoCfg, wlAlLlegarPrecios: wlAlLlegarPrecios };');
  estado.api = fn.apply(null, nombres.map(function (n) { return ctx[n]; }));
  estado.elem = elem;
  estado.iframes = function () { return estado.creados.filter(function (e) { return e.tag === 'iframe'; }); };
  // Un clic en algo de la lista: el oyente es UNO, en wlBody, y busca la fila
  // con closest — acá el "target" contesta lo que el navegador contestaría.
  estado.clic = function (que, valor) {
    elem('wlBody').onclick({ target: { closest: function (sel) {
      if (sel === '.wld-' + que) return { getAttribute: function () { return valor; } };
      return null;
    } } });
  };
  return estado;
}

var ITEMS = [
  { symbol: 'AAPL', nombre: 'Apple', precio: 231.4, cambioPct: 1.2, enVivo: true,
    alerta: { precio: 250, direccion: 'sube', creada: 'x', disparada: null } },
  { symbol: 'PLTR', nombre: 'Palantir', precio: 185.93, cambioPct: 3.1, enVivo: false, precioDe: '2026-08-27', alerta: null },
  { symbol: 'NA9', nombre: 'Europea', precio: null, cambioPct: null, enVivo: false, alerta: null }
];
var POSICIONES = [
  { symbol: 'VOO', nombre: 'Vanguard S&P 500', tipo: 'etf', gfTicker: 'VOO', precioActual: 520, cambioDia: -0.4, qty: 10, valor: 5200, precioCompra: 400 },
  { symbol: 'NVDA', nombre: 'Nvidia', tipo: 'accion', gfTicker: 'NVDA', precioActual: 138.81, cambioDia: -7.81, qty: 5, valor: 694.05, precioCompra: null },
  { symbol: 'BTC', nombre: 'Bitcoin', tipo: 'cripto', cripto: true, gfTicker: 'CURRENCY:BTCUSD', precioActual: 90000, cambioDia: null, qty: 0.1, valor: 9000 },
  { symbol: 'USDT', nombre: 'Tether', tipo: 'cripto', cripto: true, precioActual: 1, qty: 50, valor: 50 },
  { symbol: 'LIQUIDEZ', nombre: 'Cash', tipo: 'cash', valor: 1000 },
  { symbol: 'ITAU', nombre: 'Fondo Itau', tipo: 'accion', gfTicker: null, precioActual: 10, valor: 500 },
  { symbol: 'NVDA', nombre: 'Nvidia (otra cuenta)', tipo: 'accion', precioActual: 138.81, qty: 1, valor: 138.81 }
];

console.log('\nA) las secciones: la watchlist y, debajo, la cartera por tipo');
var m = montar();
var secs = m.api.wlSecciones(ITEMS, POSICIONES);
ok(secs.map(function (s) { return s.id; }).join(',') === 'wl,etf,accion,cripto', 'orden: Watchlist, ETFs, Stocks, Crypto');
ok(secs[0].filas.length === 3 && secs[0].filas[0].symbol === 'AAPL', 'la watchlist entera, en su orden');
ok(secs[2].filas.length === 1 && secs[2].filas[0].symbol === 'NVDA', 'una posicion repetida va una sola vez');
ok(secs[3].filas.length === 1 && secs[3].filas[0].symbol === 'BTC', 'USDT no va a una lista de mercado');
var todos = [].concat.apply([], secs.map(function (s) { return s.filas.map(function (f) { return f.symbol; }); }));
ok(todos.indexOf('LIQUIDEZ') === -1 && todos.indexOf('ITAU') === -1, 'ni el cash ni el fondo de Itau');
// La forma REAL (leida de produccion el 5/12/2026): casi toda posicion trae
// gfTicker. La v268 filtraba por el y la cartera de Guzman quedaba sin ETFs ni
// acciones; la muestra de entonces no lo traia y los tests pasaban igual.
var reales = m.api.wlSecciones([], [
  { symbol: 'VOO', tipo: 'etf', gfTicker: 'VOO', cripto: false, precioActual: 1 },
  { symbol: 'ASML', tipo: 'accion', gfTicker: 'ASML', cripto: false, precioActual: 1 },
  { symbol: 'TEP', tipo: 'accion', gfTicker: 'EPA:TEP', cripto: false, precioActual: 1 },
  { symbol: 'ITAU', tipo: 'cash', gfTicker: null, cripto: false },
  { symbol: 'ETH', tipo: 'cripto', gfTicker: 'CURRENCY:ETHUSD', cripto: true, precioActual: 1 },
  { symbol: 'RUNE', tipo: 'cripto', gfTicker: null, cripto: true, precioActual: 1 }
]);
ok(reales.map(function (s) { return s.id + s.filas.length; }).join(',') === 'etf1,accion2,cripto2',
  'con gfTicker (la forma real) la cartera entra ENTERA: ' + reales.map(function (s) { return s.id + s.filas.length; }).join(','));
ok(m.api.wlTvSimbolo(reales[1].filas[1]) === 'EURONEXT:TEP', 'una accion de Paris (EPA:TEP) se le pide a TradingView como EURONEXT:TEP');
ok(m.api.wlTvSimbolo(reales[1].filas[0]) === 'ASML', 'y una de EEUU, tal cual');
var fTep = reales[1].filas[1], fAsml = reales[1].filas[0];
ok((m.api.wlFichaHtml(fTep, null, fTep.pos)).indexOf("<span>EUR</span>") !== -1 && (m.api.wlFichaHtml(fTep, null, fTep.pos)).indexOf("<span>USD</span>") === -1, 'la ficha de una accion de Paris dice EUR, no USD (su precio esta en euros)');
ok((m.api.wlFichaHtml(fAsml, null, fAsml.pos)).indexOf("<span>USD</span>") !== -1, 'y la de una de EEUU, USD');
ok(m.api.wlSecciones([], []).length === 0, 'sin nada, no hay secciones (ni titulos vacios)');
ok(m.api.wlSecciones(ITEMS, []).length === 1, 'una seccion sin filas no se pinta');
var pltr = secs[0].filas[1];
ok(pltr.viejo === 'close' && pltr.cambioPct === null, 'un precio de cierre NO muestra un % del dia como si fuera de hoy');
ok(secs[0].filas[2].precio === null, 'sin precio queda null (guion), no un cero');

console.log('\nB) el cambio en plata sale del precio y del %');
ok(Math.abs(m.api.wlCambioAbs(110, 10) - 10) < 1e-9, '110 con +10% = +10');
ok(Math.abs(m.api.wlCambioAbs(90, -10) + 10) < 1e-9, '90 con -10% = -10');
ok(m.api.wlCambioAbs(null, 5) === null && m.api.wlCambioAbs(100, null) === null && m.api.wlCambioAbs(100, '') === null,
  'sin precio o sin % no hay numero');

console.log('\nC) el simbolo que se le pide a TradingView');
ok(m.api.wlTvSimbolo({ symbol: 'AAPL', cripto: false }) === 'AAPL', 'una accion va tal cual');
ok(m.api.wlTvSimbolo({ symbol: 'BTC', cripto: true }) === 'BINANCE:BTCUSDT', 'una cripto, su par en Binance (como el detalle de posicion)');
var cfg = m.api.wlGraficoCfg('AAPL', false);
ok(cfg.style === '1' && cfg.withdateranges === true && cfg.allow_symbol_change === false && cfg.theme === 'dark',
  'velas, con los rangos de abajo, y el simbolo lo manda la lista');
ok(m.api.wlGraficoCfg('AAPL', true).theme === 'light', 'el tema claro llega al grafico');

console.log('\nD) en pantalla ancha: lista con encabezado, secciones y la primera elegida');
m = montar();
m.api.renderWatchlist({ ok: true, items: ITEMS });
var lista = m.elem('wlBody').innerHTML;
ok(/Symbol<\/span><span>Last<\/span><span>Chg<\/span><span>Chg%/.test(lista), 'las cuatro columnas de TradingView');
ok(/data-sec="wl"/.test(lista) && /data-sec="etf"/.test(lista) && /data-sec="accion"/.test(lista) && /data-sec="cripto"/.test(lista),
  'las cuatro secciones');
ok((lista.match(/class="wld-fila/g) || []).length === 6, '6 filas: 3 de watchlist + VOO + NVDA + BTC');
ok(/class="wld-fila sel" data-sym="AAPL"/.test(lista), 'arranca elegida la primera');
ok((lista.match(/wld-fila sel/g) || []).length === 1, 'y solo una');
ok(/data-identidad="VOO" data-tipo="etf"/.test(lista), 'la identidad sale de celdaInstrumentoHtml, con su tipo');
ok(/\+1\.20%/.test(lista) && /-7\.81%/.test(lista), 'el % del dia con su signo');
ok(/class="wld-n up">\+2\.74</.test(lista), 'el cambio en plata de AAPL (231.40 con +1.2%)');
ok(m.elem('wlBody').hijos.length === 0, 'no se pintan las filas deslizables del telefono');
var ifr = m.iframes();
ok(ifr.length === 1, 'un grafico');
ok(/^https:\/\/s\.tradingview\.com\/embed-widget\/advanced-chart\//.test(ifr[0].src), 'el grafico avanzado, del host que la CSP permite');
ok(decodeURIComponent(ifr[0].src.split('#')[1]).indexOf('"symbol":"AAPL"') !== -1, 'del simbolo elegido');
ok(ifr[0].attrs.sandbox === 'allow-scripts allow-same-origin allow-popups', 'sandboxeado igual que crearTvWidget');
ok(m.fundamentales.join(',') === 'AAPL', 'la ficha pide los indicadores del elegido');
var ficha = m.elem('wlFichaCab').innerHTML;
ok(/231\.40/.test(ficha) && /\+2\.74 \+1\.20%/.test(ficha), 'la ficha: precio grande y cambio del dia');
ok(/Market (open|closed)/.test(ficha), 'y el estado del mercado');
ok(/id="wlFichaAlerta"/.test(ficha) && /id="wlFichaQuitar"/.test(ficha) && /Alert &#8805; 250\.00/.test(ficha),
  'de la watchlist: su alerta y los botones Alert / Remove');
ok(!/Quantity/.test(ficha), 'sin datos de posicion: AAPL no esta en cartera');

console.log('\nE) elegir otra fila cambia el grafico y la ficha, sin salir de la pantalla');
m.clic('fila', 'VOO');
lista = m.elem('wlBody').innerHTML;
ok(/class="wld-fila sel" data-sym="VOO"/.test(lista) && !/wld-fila sel" data-sym="AAPL"/.test(lista), 'la elegida pasa a ser VOO');
ifr = m.iframes();
ok(ifr.length === 2 && decodeURIComponent(ifr[1].src).indexOf('"symbol":"VOO"') !== -1, 'el grafico se rehace para VOO');
ficha = m.elem('wlFichaCab').innerHTML;
ok(/520\.00/.test(ficha) && /Quantity/.test(ficha) && /USD 5200/.test(ficha), 'la ficha de una posicion dice cuanto hay');
ok(/\+30\.0%/.test(ficha), 'y el resultado contra el precio medio (520 / 400)');
ok(!/id="wlFichaQuitar"/.test(ficha), 'sin Remove: no esta en la watchlist');
ok(m.fundamentales.join(',') === 'AAPL,VOO', 'indicadores del nuevo');
ok(m.guardado.ga_wl_sel === 'VOO', 'la eleccion se recuerda');
// Llegan precios nuevos: la lista se repinta, el grafico NO se toca.
m.api.renderWatchlist({ ok: true, items: ITEMS });
m.elem('view-watchlist').style.display = '';
m.api.wlAlLlegarPrecios();
ok(m.iframes().length === 2, 'repintar con el mismo simbolo no rehace el iframe (se perderia el zoom)');
ok(m.fundamentales.length === 2, 'ni vuelve a pedir los indicadores');
m.elem('view-watchlist').style.display = 'none';
var antes = m.elem('wlBody').innerHTML;
m.elem('wlBody').innerHTML = 'X';
m.api.wlAlLlegarPrecios();
ok(m.elem('wlBody').innerHTML === 'X', 'con la pantalla oculta, los precios nuevos no repintan nada');
m.elem('wlBody').innerHTML = antes;
// Una cripto.
m.clic('fila', 'BTC');
ifr = m.iframes();
ok(decodeURIComponent(ifr[ifr.length - 1].src).indexOf('"symbol":"BINANCE:BTCUSDT"') !== -1, 'BTC se grafica como BINANCE:BTCUSDT');
ok(/Trades 24\/7/.test(m.elem('wlFichaCab').innerHTML), 'y su ficha no habla de mercado cerrado');
// Un elegido que ya no existe cae a la primera fila.
var m2 = montar();
m2.guardado.ga_wl_sel = 'ZZZZ';
m2.api.renderWatchlist({ ok: true, items: ITEMS });
ok(/wld-fila sel" data-sym="AAPL"/.test(m2.elem('wlBody').innerHTML), 'un elegido que ya no esta cae a la primera fila');

console.log('\nF) plegar una seccion y recorrer con las flechas');
m.clic('sec', 'wl');
lista = m.elem('wlBody').innerHTML;
ok(/data-sec="wl" aria-expanded="false"/.test(lista) && !/data-sym="AAPL"/.test(lista), 'plegada: el titulo queda, las filas no');
ok(/data-sym="VOO"/.test(lista), 'las otras siguen');
ok(JSON.parse(m.guardado.ga_wl_plegadas).join(',') === 'wl', 'y se recuerda');
ok(m.api.wlVecina(secs, 'VOO', 1) === 'NVDA' && m.api.wlVecina(secs, 'VOO', -1) === null,
  'las flechas saltean lo plegado: arriba de VOO ya no hay nada');
m.clic('sec', 'wl');
ok(/data-sym="AAPL"/.test(m.elem('wlBody').innerHTML), 'se vuelve a desplegar');
ok(m.api.wlVecina(secs, 'NA9', 1) === 'VOO' && m.api.wlVecina(secs, 'BTC', 1) === null, 'la flecha cruza de seccion y frena al final');
var tecla = { key: 'ArrowUp', preventDefault: function () { this.frenada = true; } };
m.elem('wlBody').onkeydown(tecla);
ok(/wld-fila sel" data-sym="NVDA"/.test(m.elem('wlBody').innerHTML) && tecla.frenada, 'flecha arriba desde BTC elige NVDA (y la pagina no se mueve)');

console.log('\nG) quitar desde la ficha');
m.clic('fila', 'AAPL');
m.elem('wlFichaQuitar').onclick();
lista = m.elem('wlBody').innerHTML;
ok(!/data-sym="AAPL"/.test(lista) && /data-sym="PLTR"/.test(lista), 'la fila se va de la lista al instante (con su Undo vivo)');
ok(m.quitado === undefined, 'al Worker todavia no se le pidio nada');
m.relojes.forEach(function (f) { f(); });
ok(m.quitado && m.quitado.symbol === 'AAPL', 'pasado el plazo del Undo, se quita de verdad');

console.log('\nH) un simbolo raro no llega crudo al HTML');
var m3 = montar();
m3.api.renderWatchlist({ ok: true, items: [{ symbol: 'A"><B', nombre: 'x', precio: 1, cambioPct: 1, enVivo: true, alerta: null }] });
ok(m3.elem('wlBody').innerHTML.indexOf('data-sym="A"><B"') === -1 && /data-sym="A&quot;&gt;&lt;B"/.test(m3.elem('wlBody').innerHTML),
  'el simbolo pasa por esc() antes del atributo');

console.log('\nI) el telefono: la misma lista, a su manera');
var t = montar(false);
t.api.renderWatchlist({ ok: true, items: ITEMS });
var hijos = t.elem('wlBody').hijos;
var titulos = hijos.filter(function (h) { return h.className === 'wl-sec'; });
var filasT = hijos.filter(function (h) { return h.className === 'wlrow'; });
ok(titulos.length === 4 && /Watchlist/.test(titulos[0].innerHTML) && /ETFs/.test(titulos[1].innerHTML), 'las cuatro secciones, con su titulo');
ok(filasT.length === 6, '6 filas: 3 de watchlist + VOO + NVDA + BTC (' + filasT.length + ')');
ok(hijos[0] === titulos[0] && hijos[1] === filasT[0] && hijos[4] === titulos[1], 'cada titulo arriba de sus filas');
ok(/class="wl-desliza"/.test(filasT[0].innerHTML) && /class="wl-acciones"/.test(filasT[0].innerHTML), 'las de la watchlist siguen deslizables (Alert / Remove)');
ok(/class="wl-desliza"/.test(filasT[3].innerHTML) && !/wl-acciones/.test(filasT[3].innerHTML), 'las de la cartera no tienen acciones que deslizar');
ok(/\+2\.74&ensp;\+1\.20%/.test(filasT[0].innerHTML), 'el cambio del dia en plata y en %, juntos');
ok(/668|520\.00/.test(filasT[3].innerHTML) && /-0\.40%/.test(filasT[3].innerHTML), 'una posicion: su precio y su % del dia');
ok(t.elem('wlBody').innerHTML === '', 'sin el encabezado de columnas de la PC');
ok(t.iframes().length === 0 && t.fundamentales.length === 0, 'sin grafico hasta que se toca una fila');
ok(t.elem('wlFichaCab').innerHTML === '', 'y sin la ficha de la PC');
// Tocar una posicion: las velas ahi mismo, con lo que hay en cartera.
filasT[3].parentNode = t.elem('wlBody');
filasT[3].querySelector('.wl-desliza').onclick();
var ifT = t.iframes();
ok(ifT.length === 1 && /embed-widget\/advanced-chart/.test(ifT[0].src), 'tocar una fila abre el grafico de velas');
var cfgT = JSON.parse(decodeURIComponent(ifT[0].src.split('#')[1]));
ok(cfgT.symbol === 'VOO' && cfgT.hide_side_toolbar === true && cfgT.withdateranges === true, 'de ese simbolo, sin la columna de dibujo (no entra en 375 px)');
var det = t.creados.filter(function (e) { return e.className === 'wl-detalle'; })[0];
ok(det && det.hijos[0].className === 'wl-velas' && /Quantity/.test(det.hijos[1].innerHTML) && det.hijos[2].className === 'detfund',
  'el detalle: velas, lo que hay en cartera, indicadores');
ok(t.fundamentales.join(',') === 'VOO', 'y pide los indicadores');
// Con el detalle abierto, los precios nuevos no repintan (se lo llevarian puesto).
t.elem('view-watchlist').style.display = '';
var nAntes = t.creados.length;
t.api.wlAlLlegarPrecios();
ok(t.creados.length === nAntes, 'con un detalle abierto, los precios nuevos esperan');
// Plegar una seccion.
titulos[1].onclick();
hijos = t.elem('wlBody').hijos;
var recientes = t.creados.slice(nAntes);
ok(recientes.filter(function (h) { return h.className === 'wlrow'; }).length === 5, 'plegar ETFs saca su fila (quedan 5)');
ok(recientes.filter(function (h) { return h.className === 'wl-sec'; })[1].attrs['aria-expanded'] === 'false', 'y el titulo lo dice');
ok(JSON.parse(t.guardado.ga_wl_plegadas).join(',') === 'etf', 'lo plegado se recuerda (la misma llave que la PC)');
var nPlegado = t.creados.length;
t.api.wlAlLlegarPrecios();
ok(t.creados.length > nPlegado, 'sin nada abierto, los precios nuevos de la cartera repintan la lista');
// Sin posiciones (o con una sola seccion) no hay titulos: repetirian el de la tarjeta.
var sinPos = montar(false);

var soloWl = sinPos.api.wlSecciones(ITEMS, []);
ok(soloWl.length === 1, 'solo la watchlist: una seccion');
ok(/secciones\.length > 1/.test(codigo), 'y con una sola seccion no se pinta el titulo');
// Sin paneles.js cargado (los otros arneses evalúan este bloque suelto) tampoco.
ok(/function wlEsEscritorio\(\) \{ return typeof esEscritorio === 'function' && esEscritorio\(\); \}/.test(codigo),
  'el modo ancho se decide con esEscritorio (paneles.js): un solo umbral');

console.log('\nJ) las reglas: todo lo nuevo vive dentro del @media de escritorio');
function bloqueMedia(css, condicion) {
  var i = css.indexOf('@media (' + condicion + ')');
  if (i === -1) return null;
  var j = css.indexOf('{', i), prof = 0;
  for (var k = j; k < css.length; k++) {
    if (css[k] === '{') prof++;
    else if (css[k] === '}') { prof--; if (prof === 0) return css.slice(i, k + 1); }
  }
  return null;
}
var css = fs.readFileSync(path.join(ruta.RUTA, 'css', 'estilos.css'), 'utf8');
var bloque = bloqueMedia(css, 'min-width: 1100px');
var fuera = css.replace(bloque, '');
ok(/\.wld-solo\s*\{\s*display:\s*none;?\s*\}/.test(fuera), 'fuera del @media, las cajas nuevas no se ven');
ok(/\.wld-solo\s*\{\s*display:\s*block;?\s*\}/.test(bloque), 'adentro, si');
ok(/\.wl-sec\s*\{[^}]*min-height:\s*40px/.test(fuera) && /\.wl-velas\s*\{[^}]*height:\s*380px/.test(fuera) && /\.wl-iframe\s*\{/.test(fuera),
  'lo del telefono (titulos de seccion, caja de las velas) vive FUERA del @media');
var sueltas = (fuera.match(/[^{}]*\.wld-[\w-]+[^{}]*\{/g) || []).filter(function (r) { return !/^\s*(\/\*[\s\S]*\*\/\s*)?\.wld-solo\s*\{$/.test(r); });
ok(sueltas.length === 0, 'ninguna otra regla .wld-* fuera del @media (' + sueltas.length + ')');
ok(!/#wlGrafico|#wlFicha|#wlLista/.test(fuera.replace(/\/\*[\s\S]*?\*\//g, '')), 'ni reglas para las cajas nuevas');
ok(/#view-watchlist\s*\{[^}]*display:\s*grid[^}]*height:\s*calc\(100vh/.test(bloque), 'la pantalla: una reja del alto de la ventana');
ok(/#wlGrafico\s*\{[^}]*grid-column:\s*1/.test(bloque) && /#wlLista\s*\{[^}]*grid-column:\s*2[^}]*overflow-y:\s*auto/.test(bloque),
  'grafico a la izquierda; a la derecha la lista, que es la que se desplaza');
// Desde la v270 hay una segunda regla #view-watchlist (la estetica TradingView,
// test-menu-lateral.js); la que no puede volver es otra REJA.
ok((bloque.match(/#view-watchlist\s*\{[^}]*display:\s*grid/g) || []).length === 1, 'una sola reja para la pantalla (la vieja de dos columnas se fue)');

console.log('\nK) el HTML y el enganche');
ok(/<div class="card wld-solo" id="wlGrafico"><\/div>/.test(crudo), 'la caja del grafico nace con .wld-solo');
ok(/<div class="card wld-solo" id="wlFicha">/.test(crudo) && /id="wlFichaCab"/.test(crudo) && /id="wlFichaFund"/.test(crudo), 'y la de la ficha');
ok(crudo.indexOf('id="wlGrafico"') < crudo.indexOf('id="wlBody"') && crudo.indexOf('id="wlBody"') < crudo.indexOf('id="wlFicha"'),
  'en orden: grafico, lista, ficha');
ok(/frame-src[^;]*https:\/\/s\.tradingview\.com/.test(crudo), 'la CSP sigue permitiendo el iframe de TradingView');
var arranque = fs.readFileSync(path.join(ruta.RUTA, 'js', 'arranque.js'), 'utf8');
ok(/typeof wlAlLlegarPrecios === 'function'\) wlAlLlegarPrecios\(\)/.test(arranque), 'render() avisa cuando llegan precios nuevos');

console.log('\n' + asserts + ' asserts, ' + fallos + ' fallas');
process.exit(fallos ? 1 : 0);
