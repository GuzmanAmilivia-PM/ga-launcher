// Arnés del GRÁFICO PROPIO de la Watchlist (5/12/2026). Pedido de Guzmán: "que
// tenga marcada en la grafica la alerta y se pueda mover". El widget de
// TradingView es una caja cerrada; este gráfico es nuestro (velas.js) y dibuja
// la alerta como una línea que se arrastra.
//
// Lo que custodia:
//   - las cuentas chicas: datos para la librería, redondeo, agarre de la línea;
//   - el montaje: pide las velas, dibuja, marca la alerta donde está;
//   - el arrastre: al soltar se guarda UNA vez, con el precio redondeado, y si
//     el servidor no la acepta la línea vuelve;
//   - que un fallo (sin velas, sin librería) avise para caer al widget;
//   - el enchufe con la Watchlist, el service worker y la CSP.
// La librería real no corre acá (necesita canvas): se usa un doble que anota
// lo que se le pide. Que DIBUJA bien se miró a mano en el navegador.
var ruta = require('./_ruta');
var fs = require('fs');
var path = require('path');
var html = ruta.leerIndex();
var crudo = fs.readFileSync(path.join(ruta.RUTA, 'index.html'), 'utf8');
var sw = fs.readFileSync(path.join(ruta.RUTA, 'sw.js'), 'utf8');
var css = fs.readFileSync(path.join(ruta.RUTA, 'css', 'estilos.css'), 'utf8');
var codigo = ruta.bloque(html,
  '// ---------- Velas propias (grafico de la Watchlist) ----------',
  '// ---------- fin de las velas propias ----------');
var wl = ruta.bloque(html,
  '// ---------- El grafico propio y el de TradingView (5/12/2026) ----------',
  'function wlPintarFicha(');

var asserts = 0, fallos = 0;
function ok(cond, msg) {
  asserts++;
  if (!cond) { fallos++; console.log('  FALLA: ' + msg); }
  else console.log('  ok   ' + msg);
}

// Un doble de Lightweight Charts: anota lo que se le pide y convierte precio
// <-> pixel con una regla fija (100 px = precio 100; 1 px = 1 de precio, al
// reves: arriba es mas caro).
function libFalsa(reg) {
  return {
    createChart: function (el, opciones) {
      reg.charts.push(opciones);
      var chart = {
        opciones: [],
        applyOptions: function (o) { chart.opciones.push(o); },
        addCandlestickSeries: function (o) {
          reg.serieOp = o;
          var serie = {
            setData: function (d) { reg.cuerpo = d; },
            priceScale: function () { return { applyOptions: function () {} }; },
            createPriceLine: function (o2) { var l = { op: o2, applyOptions: function (x) { l.op = Object.assign({}, l.op, x); reg.movidas++; } }; reg.lineas.push(l); return l; },
            removePriceLine: function (l) { reg.quitadas.push(l); },
            priceToCoordinate: function (p) { return 200 - p; },
            coordinateToPrice: function (y) { return 200 - y; }
          };
          return serie;
        },
        addHistogramSeries: function () { return { setData: function (d) { reg.vol = d; }, priceScale: function () { return { applyOptions: function () {} }; } }; },
        timeScale: function () { return { fitContent: function () { reg.ajustes++; } }; },
        subscribeCrosshairMove: function (fn) { reg.cruz = fn; },
        remove: function () { reg.removidos++; }
      };
      reg.chart = chart;
      return chart;
    }
  };
}

function montar(op) {
  op = op || {};
  var reg = { charts: [], lineas: [], quitadas: [], movidas: 0, ajustes: 0, removidos: 0, pedidos: [], guardado: op.guardado || {}, scripts: [] };
  function elem(tag) {
    return {
      tag: tag, style: {}, className: '', innerHTML: '', textContent: '', hijos: [], attrs: {}, oyentes: {},
      appendChild: function (h) { this.hijos.push(h); return h; },
      setAttribute: function (k, v) { this.attrs[k] = v; },
      addEventListener: function (t, fn) { this.oyentes[t] = fn; },
      getBoundingClientRect: function () { return { top: 10, left: 0, width: 600, height: 400 }; },
      setPointerCapture: function () {}
    };
  }
  var document = {
    createElement: function (tag) { var e = elem(tag); if (tag === 'script') reg.scripts.push(e); return e; },
    head: { appendChild: function (s) { reg.scriptPuesto = s; } }
  };
  var window = op.conLib === false ? {} : { LightweightCharts: libFalsa(reg) };
  var localStorage = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(reg.guardado, k) ? reg.guardado[k] : null; },
    setItem: function (k, v) { reg.guardado[k] = String(v); }
  };
  var google = { script: { run: {
    withSuccessHandler: function (bien) {
      return { withFailureHandler: function (mal) {
        return { getVelas: function (a) { reg.pedidos.push(a); reg.bien = bien; reg.mal = mal; } };
      } };
    }
  } } };
  var api = new Function('document', 'window', 'localStorage', 'google', 'esTemaClaro', 'esc', 'fmtNum',
    codigo + '\nreturn { velasMontar: velasMontar, velasADatos: velasADatos, velasRedondear: velasRedondear, velasCercaDeLinea: velasCercaDeLinea,' +
    ' velasRangoConAlerta: velasRangoConAlerta, velasTipo: velasTipo, velasRango: velasRango, velasPaleta: velasPaleta, velasCargarLib: velasCargarLib,' +
    ' VELAS_RANGOS: VELAS_RANGOS, VELAS_LIB: VELAS_LIB };')(
    document, window, localStorage, google, function () { return !!op.claro; },
    function (s) { return String(s).replace(/</g, '&lt;'); }, function (n) { return String(n); });
  return { api: api, reg: reg, elem: elem, window: window };
}
function espera() { return new Promise(function (r) { setTimeout(r, 0); }); }
var VELAS = [[1000, 100, 110, 95, 105, 500], [2000, 105, 108, 99, 101, 0], [3000, 101, 120, 100, 119, 900]];

(async function () {
  console.log('\nA) las cuentas chicas');
  var m = montar();
  var pal = m.api.velasPaleta(false);
  var d = m.api.velasADatos(VELAS, false, pal, 180);
  ok(d.cuerpo.length === 3 && d.cuerpo[0].time === 1000 && d.cuerpo[0].open === 100 && d.cuerpo[0].high === 110 && d.cuerpo[0].low === 95 && d.cuerpo[0].close === 105,
    'cada vela: tiempo, apertura, maximo, minimo, cierre');
  ok(d.vol[0].color === pal.volSube && d.vol[1].color === pal.volBaja, 'el volumen, del color de su vela');
  ok(m.api.velasADatos(VELAS, true, pal, 180).cuerpo[0].time === 1000 - 180 * 60, 'en lo intradiario, la hora de este dispositivo (UTC-3: 180 min atras)');
  ok(d.cuerpo[0].time === 1000, 'en lo diario el tiempo no se corre (cambiaria el dia de la vela)');
  ok(m.api.velasRedondear(124.7961) === 124.8 && m.api.velasRedondear(0.012345) === 0.01235, 'el precio arrastrado: centavos, o cuatro cifras si vale menos de 1');
  ok(m.api.velasRedondear(-3) === null && m.api.velasRedondear(NaN) === null, 'un precio imposible no se guarda');
  ok(m.api.velasCercaDeLinea(100, 105, false) && !m.api.velasCercaDeLinea(100, 110, false), 'con el mouse, 7 px de margen');
  ok(m.api.velasCercaDeLinea(100, 116, true) && !m.api.velasCercaDeLinea(100, 120, true), 'con el dedo, 18');
  ok(!m.api.velasCercaDeLinea(100, null, false), 'sin linea no hay que agarrar');
  var r1 = m.api.velasRangoConAlerta(120, 180, 110);
  ok(r1.min === 110 && r1.max === 180, 'la escala se estira para que la alerta se vea');
  var r2 = m.api.velasRangoConAlerta(120, 180, 40);
  ok(r2.min === 120 && r2.max === 180, 'pero no si queda lejisimo (aplastaria las velas)');
  ok(m.api.velasTipo({ cripto: true }) === 'cripto' && m.api.velasTipo({ pos: { gfTicker: 'EPA:TEP' } }) === 'paris' && m.api.velasTipo({ pos: { gfTicker: 'VOO' } }) === '',
    'lo que el servidor necesita para nombrarle el simbolo a Yahoo');
  ok(m.api.velasRango() === '6M', 'de fabrica, seis meses');
  ok(montar({ guardado: { ga_velas_rango: '1Y' } }).api.velasRango() === '1Y' && montar({ guardado: { ga_velas_rango: 'xx' } }).api.velasRango() === '6M',
    'el rango elegido se recuerda; uno desconocido no');

  console.log('\nB) montar: pide, dibuja y marca la alerta');
  var caja = m.elem('div'), barra = m.elem('div');
  var movidas = [], fallas = [];
  var ctl = m.api.velasMontar(caja, { symbol: 'SPCX', cripto: false }, {
    barra: barra, alerta: { precio: 110, disparada: false },
    alMoverAlerta: function (p, hecho) { movidas.push({ p: p, hecho: hecho }); },
    alFallar: function (mot) { fallas.push(mot); }
  });
  ok(m.reg.pedidos.length === 1 && m.reg.pedidos[0].symbol === 'SPCX' && m.reg.pedidos[0].rango === '6M' && m.reg.pedidos[0].tipo === '', 'pide las velas de ese simbolo y rango');
  ok(barra.hijos.length === 6 && barra.hijos[3].className === 'velas-rango sel' && barra.hijos[3].textContent === '6M', 'seis rangos en la barra, con el actual marcado');
  ok(m.reg.charts.length === 0, 'sin respuesta todavia no hay grafico');
  m.reg.bien({ ok: true, velas: VELAS, intradia: false });
  await espera();
  ok(m.reg.charts.length === 1 && m.reg.cuerpo.length === 3 && m.reg.vol.length === 3, 'con las velas, dibuja cuerpo y volumen');
  ok(m.reg.charts[0].layout.background.color === '#0f0f0f' && m.reg.serieOp.upColor === '#089981' && m.reg.serieOp.downColor === '#f23645', 'con los colores del widget de TradingView');
  ok(m.reg.charts[0].localization.locale === 'en-US', 'y las fechas en ingles, como el resto de la app');
  ok(m.reg.lineas.length === 1 && m.reg.lineas[0].op.price === 110 && m.reg.lineas[0].op.title === 'Alert' && m.reg.lineas[0].op.axisLabelVisible === true,
    'la alerta, una linea en su precio, con su etiqueta');
  var lienzo = caja.hijos[0], leyenda = caja.hijos[1], estado = caja.hijos[2];
  ok(estado.style.display === 'none' && /SPCX/.test(leyenda.innerHTML) && /C 119/.test(leyenda.innerHTML), 'se va el "Loading" y la leyenda muestra la ultima vela');
  var esc2 = montar();
  var cajaX = esc2.elem('div');
  esc2.api.velasMontar(cajaX, { symbol: '<b>X', cripto: false }, {});
  esc2.reg.bien({ ok: true, velas: VELAS });
  await espera();
  ok(cajaX.hijos[1].innerHTML.indexOf('<b>X') === -1 && cajaX.hijos[1].innerHTML.indexOf('&lt;b>X') !== -1, 'el simbolo pasa por esc()');
  // La escala incluye la alerta.
  var info = m.reg.serieOp.autoscaleInfoProvider(function () { return { priceRange: { minValue: 120, maxValue: 180 } }; });
  ok(info.priceRange.minValue === 110, 'la escala de precios baja hasta la alerta');

  console.log('\nC) arrastrar la linea');
  var ev = function (y, tipo) { return { clientY: y + 10, pointerType: tipo || 'mouse', pointerId: 1, preventDefault: function () { this.prev = true; }, stopPropagation: function () {} }; };
  lienzo.oyentes.pointerdown(ev(30));                     // lejos de la linea (y=90)
  lienzo.oyentes.pointermove(ev(60));
  lienzo.oyentes.pointerup(ev(60));
  ok(movidas.length === 0 && m.reg.movidas === 0, 'agarrar lejos de la linea no mueve nada (se desplaza el grafico, como siempre)');
  lienzo.oyentes.pointermove(ev(92));
  ok(lienzo.style.cursor === 'ns-resize', 'sobre la linea, el cursor avisa que se puede arrastrar');
  var abajo = ev(92);
  lienzo.oyentes.pointerdown(abajo);
  ok(abajo.prev === true && m.reg.chart.opciones[0].handleScroll === false, 'al agarrarla, el grafico deja de desplazarse');
  lienzo.oyentes.pointermove(ev(75.2039));
  ok(m.reg.lineas[m.reg.lineas.length - 1].op.price === 124.8, 'la linea sigue al puntero, ya redondeada (124.80)');
  var congelada = m.reg.serieOp.autoscaleInfoProvider(function () { return { priceRange: { minValue: 1, maxValue: 999 } }; });
  ok(congelada.priceRange.minValue === 110 && congelada.priceRange.maxValue === 180, 'mientras se arrastra, la escala queda quieta');
  lienzo.oyentes.pointerup(ev(75.2039));
  ok(movidas.length === 1 && movidas[0].p === 124.8, 'al soltar se guarda UNA vez, con ese precio');
  ok(m.reg.chart.opciones[m.reg.chart.opciones.length - 1].handleScroll === true, 'y el grafico vuelve a desplazarse');
  ok(m.reg.lineas[m.reg.lineas.length - 1].op.price === 124.8, 'la linea queda donde se solto');
  movidas[0].hecho(false);
  ok(m.reg.lineas[m.reg.lineas.length - 1].op.price === 110, 'si el servidor no la guarda, la linea vuelve a donde estaba');
  // Soltar en el mismo lugar no guarda.
  lienzo.oyentes.pointerdown(ev(90));
  lienzo.oyentes.pointerup(ev(90));
  ok(movidas.length === 1, 'agarrar y soltar sin mover no guarda nada');
  // Cancelado (una llamada entrante en el telefono): vuelve.
  lienzo.oyentes.pointerdown(ev(90, 'touch'));
  lienzo.oyentes.pointermove(ev(50, 'touch'));
  lienzo.oyentes.pointercancel(ev(50, 'touch'));
  ok(movidas.length === 1 && m.reg.lineas[m.reg.lineas.length - 1].op.price === 110, 'un arrastre cancelado no guarda y la linea vuelve');
  var tm = { preventDefault: function () { this.prev = true; } };
  lienzo.oyentes.touchmove(tm);
  ok(!tm.prev, 'sin arrastrar, el dedo sobre el grafico no bloquea el desplazamiento de la pagina');

  console.log('\nD) la alerta cambia, el rango cambia, se desmonta');
  var antes = m.reg.lineas.length;
  ctl.ponerAlerta({ precio: 110, disparada: false });
  ok(m.reg.lineas.length === antes, 'la misma alerta no redibuja nada');
  ctl.ponerAlerta({ precio: 95, disparada: false });
  ok(m.reg.lineas.length === antes + 1 && m.reg.lineas[antes].op.price === 95, 'una alerta nueva mueve la linea');
  ctl.ponerAlerta({ precio: 95, disparada: true });
  ok(m.reg.lineas[m.reg.lineas.length - 1].op.title === 'Alert hit', 'una alerta que ya sono lo dice');
  ctl.ponerAlerta(null);
  ok(m.reg.quitadas.length >= 1 && m.reg.lineas.length === antes + 2, 'sin alerta, sin linea');
  barra.hijos[4].onclick();
  ok(m.reg.pedidos.length === 2 && m.reg.pedidos[1].rango === '1Y' && m.reg.guardado.ga_velas_rango === '1Y', 'tocar otro rango lo pide y lo recuerda');
  ok(barra.hijos[4].className === 'velas-rango sel' && barra.hijos[3].className === 'velas-rango', 'y lo marca');
  barra.hijos[4].onclick();
  ok(m.reg.pedidos.length === 2, 'tocar el rango que ya esta no pide de nuevo');
  ctl.destruir();
  ok(m.reg.removidos >= 1, 'desmontar libera el grafico');
  m.reg.bien({ ok: true, velas: VELAS });
  await espera();
  ok(m.reg.charts.length === 1, 'una respuesta que llega despues de desmontar no dibuja nada');

  console.log('\nE) cuando falla: avisa, para que la Watchlist caiga al widget');
  var f1 = montar(), fallas1 = [];
  f1.api.velasMontar(f1.elem('div'), { symbol: 'NA9' }, { alFallar: function (x) { fallas1.push(x); } });
  f1.reg.bien({ ok: false, motivo: 'sin_datos' });
  ok(fallas1.join() === 'sin_datos' && f1.reg.charts.length === 0, 'el servidor no tiene velas de ese simbolo');
  var f2 = montar(), fallas2 = [];
  f2.api.velasMontar(f2.elem('div'), { symbol: 'X' }, { alFallar: function (x) { fallas2.push(x); } });
  f2.reg.mal(new Error('offline'));
  ok(fallas2.join() === 'red', 'sin red');
  var f3 = montar(), fallas3 = [];
  f3.api.velasMontar(f3.elem('div'), { symbol: 'X' }, { alFallar: function (x) { fallas3.push(x); } });
  f3.reg.bien({ ok: true, velas: [] });
  ok(fallas3.length === 1, 'una respuesta sin velas tambien es un fallo (no un grafico vacio)');
  var f4 = montar({ conLib: false }), fallas4 = [];
  f4.api.velasMontar(f4.elem('div'), { symbol: 'X' }, { alFallar: function (x) { fallas4.push(x); } });
  f4.reg.bien({ ok: true, velas: VELAS });
  await espera();
  ok(f4.reg.scripts.length === 1 && f4.reg.scripts[0].src === './vendor/lightweight-charts.js', 'la libreria se pide recien cuando hace falta, y de casa');
  f4.reg.scripts[0].onerror();
  await espera();
  ok(fallas4.join() === 'lib', 'si la libreria no baja, tambien avisa');
  f4.api.velasCargarLib().catch(function () {});
  ok(f4.reg.scripts.length === 2, 'y el fallo no queda guardado: la proxima vez se intenta de nuevo');

  console.log('\nF) el enchufe con la Watchlist');
  ok(/function wlModoGrafico\(\) \{\s*if \(typeof velasMontar !== 'function'\) return 'tv';/.test(wl), 'sin velas.js, la Watchlist usa el widget como antes');
  ok(/localStorage\.getItem\(WL_GRAFICO_KEY\) === 'tv' \? 'tv' : 'propio'/.test(wl), 'de fabrica el grafico propio; el de TradingView, si se eligio');
  ok(/alFallar: function \(\) \{[\s\S]*?wlCrearGrafico\(caja, f, compacto, 'tv'\);/.test(wl), 'si las velas no llegan, cae al widget sin tocar la eleccion guardada');
  ok(/\.alertaWatchlist\(\{ symbol: sym, precio: precio, referencia: it\.precio \}\)/.test(wl), 'mover la linea guarda por la MISMA accion que el formulario de la alerta');
  ok(/if \(!res \|\| res\.ok === false\) \{ falla\(/.test(wl) && /hecho\(false\);/.test(wl), 'y si el servidor dice que no, la linea vuelve y se avisa');
  ok(/if \(wlGraficoDe === clave\) \{\s*if \(caja\.wlCtl\) caja\.wlCtl\.ponerAlerta\(wlAlertaDe\(f\.symbol\)\);\s*return;/.test(wl),
    'repintar la lista con el mismo simbolo NO rehace el grafico: solo le pasa la alerta');
  ok(/if \(wlDetalleCaja && wlDetalleCaja\.wlCtl\) \{ wlDetalleCaja\.wlCtl\.destruir\(\)/.test(html), 'cerrar el detalle del telefono desmonta su grafico');
  ok(/getVelas: 'velas'/.test(html), 'la accion tiene nombre en el mapa de la API');

  console.log('\nG) el HTML, el service worker y la CSP');
  ok(crudo.indexOf('<script src="./js/velas.js"></script>') !== -1 && crudo.indexOf('./js/velas.js') < crudo.indexOf('./js/watchlist.js'), 'velas.js carga ANTES que watchlist.js');
  ok(/var ASSETS = \[[^\]]*'\.\/js\/velas\.js'/.test(sw), 'y esta en ASSETS (sin senal tambien carga)');
  ok(/ASSETS_ESTABLES = \[[^\]]*'\.\/vendor\/lightweight-charts\.js'\]/.test(sw.replace(/\/\/[^\n]*\n/g, '\n')), 'la libreria va en el cajon ESTABLE: 164 KB que no se bajan con cada version');
  ok(!/var ASSETS = \[[^\]]*lightweight-charts/.test(sw), 'y no en el que se renueva');
  var lib = path.join(ruta.RUTA, 'vendor', 'lightweight-charts.js');
  ok(fs.existsSync(lib) && /TradingView Lightweight Charts[^\n]* v4\.2\.3/.test(fs.readFileSync(lib, 'utf8').slice(0, 300)), 'la libreria esta en el repo, con su version a la vista');
  ok(fs.existsSync(path.join(ruta.RUTA, 'vendor', 'lightweight-charts.LICENSE.txt')), 'con su licencia (Apache 2.0) al lado');
  ok(crudo.indexOf('lightweight-charts') === -1, 'no hay una etiqueta <script> de la libreria: se baja cuando hace falta');
  var csp = (crudo.match(/Content-Security-Policy" content="([^"]*)"/) || ['', ''])[1];
  ok(/script-src 'self' 'sha256-[^;]*;/.test(csp) && !/script-src[^;]*https?:/.test(csp), 'la CSP sigue sin dejar entrar scripts de afuera');
  var sin = css.replace(/\/\*[\s\S]*?\*\//g, '');
  ok(/\.velas-lienzo\s*\{[^}]*position:\s*absolute/.test(sin) && /\.velas-cuerpo\s*\{[^}]*position:\s*relative/.test(sin), 'el lienzo llena su caja');
  ok(/html\.light \.velas-caja\s*\{[^}]*--v-bg:\s*#ffffff/.test(sin), 'y tiene su tema claro');

  console.log('\n' + asserts + ' asserts, ' + fallos + ' fallas');
  process.exit(fallos ? 1 : 0);
})();
