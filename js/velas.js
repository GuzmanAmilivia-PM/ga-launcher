// ---------- Velas propias (grafico de la Watchlist) ----------
// El grafico NUESTRO de la Watchlist (5/12/2026). Pedido de Guzman: "que tenga
// marcada en la grafica la alerta y se pueda mover". El widget de TradingView
// vive en una caja cerrada (un iframe de otro origen): no se le puede dibujar
// una linea ni preguntarle a que altura queda un precio. Este grafico si:
// - las velas las trae el servidor (accion `velas`, de Yahoo);
// - las dibuja Lightweight Charts, la libreria ABIERTA de TradingView
//   (Apache 2.0, copiada en vendor/, sin CDN: la CSP no deja cargar scripts
//   de afuera). Se baja recien cuando hace falta, no al abrir la app;
// - la alerta es una linea horizontal que se arrastra; al soltarla se guarda.
// Si algo falla (Yahoo, la libreria), avisa con alFallar y la Watchlist cae al
// widget de siempre. Aca no hay ni un precio que la app use para otra cosa:
// es un dibujo.
var VELAS_LIB = './vendor/lightweight-charts.js';
var VELAS_RANGOS = ['1D', '5D', '3M', '6M', '1Y', '5Y'];
var VELAS_RANGO_DEFECTO = '6M';
var VELAS_RANGO_KEY = 'ga_velas_rango';
var VELAS_FUENTE = '-apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, sans-serif';
var velasLibPromesa = null;

function velasCargarLib() {
  if (window.LightweightCharts) return Promise.resolve(window.LightweightCharts);
  if (velasLibPromesa) return velasLibPromesa;
  velasLibPromesa = new Promise(function (ok, mal) {
    var s = document.createElement('script');
    s.src = VELAS_LIB;
    s.onload = function () {
      if (window.LightweightCharts) ok(window.LightweightCharts);
      else { velasLibPromesa = null; mal(new Error('lib')); }
    };
    // Un fallo no queda guardado: la proxima vez se intenta de nuevo.
    s.onerror = function () { velasLibPromesa = null; mal(new Error('lib')); };
    document.head.appendChild(s);
  });
  return velasLibPromesa;
}

function velasRango() {
  var r = null;
  try { r = localStorage.getItem(VELAS_RANGO_KEY); } catch (e) {}
  return VELAS_RANGOS.indexOf(r) === -1 ? VELAS_RANGO_DEFECTO : r;
}

// Lo que el servidor necesita saber para nombrarle el simbolo a Yahoo.
function velasTipo(f) {
  if (f.cripto) return 'cripto';
  if (f.pos && /^EPA:/.test(String(f.pos.gfTicker || ''))) return 'paris';
  return '';
}

// Los colores del widget de TradingView (los mismos --tv-* del CSS): el
// grafico se dibuja en un canvas y no puede leer variables de estilo.
function velasPaleta(claro) {
  return claro
    ? { fondo: '#ffffff', texto: '#131722', reja: '#f0f3fa', linea: '#e0e3eb', sube: '#089981', baja: '#f23645', volSube: 'rgba(8,153,129,.35)', volBaja: 'rgba(242,54,69,.35)', alerta: '#e08a00' }
    : { fondo: '#0f0f0f', texto: '#dbdbdb', reja: '#1c1c1c', linea: '#2a2a2a', sube: '#089981', baja: '#f23645', volSube: 'rgba(8,153,129,.4)', volBaja: 'rgba(242,54,69,.4)', alerta: '#f7a600' };
}

// [[t,o,h,l,c,v]] -> lo que pide la libreria. La libreria muestra las horas en
// UTC; en lo intradiario se corre el reloj a la hora de este dispositivo para
// que una vela de las 11:30 de Montevideo diga 11:30 (en lo diario no se toca:
// correrlo podria cambiarle el dia a la vela).
function velasADatos(velas, intradia, paleta, desfaseMin) {
  var corr = intradia ? -(desfaseMin || 0) * 60 : 0;
  var cuerpo = [], vol = [];
  (velas || []).forEach(function (v) {
    var t = v[0] + corr;
    cuerpo.push({ time: t, open: v[1], high: v[2], low: v[3], close: v[4] });
    vol.push({ time: t, value: v[5] || 0, color: v[4] >= v[1] ? paleta.volSube : paleta.volBaja });
  });
  return { cuerpo: cuerpo, vol: vol };
}

// El precio de una alerta arrastrada: centavos para lo que vale mas de un
// dolar; cuatro cifras para lo que vale menos (una cripto de 0,0123).
function velasRedondear(p) {
  if (!(p > 0)) return null;
  return p >= 1 ? Math.round(p * 100) / 100 : Number(p.toPrecision(4));
}

// Agarrar la linea: con el dedo hace falta mas margen que con el mouse.
function velasCercaDeLinea(y, yLinea, tactil) {
  return typeof yLinea === 'number' && isFinite(yLinea) && Math.abs(y - yLinea) <= (tactil ? 18 : 7);
}

// La escala de precios se estira para que la alerta SE VEA, pero solo si no
// queda lejisimo: una alerta a la mitad del precio aplastaria las velas en
// una raya.
function velasRangoConAlerta(min, max, precio) {
  if (!(precio > 0) || !(max > min)) return { min: min, max: max };
  if (precio < min * 0.6 || precio > max * 1.4) return { min: min, max: max };
  return { min: Math.min(min, precio), max: Math.max(max, precio) };
}

// Con el dedo, la pagina se desplaza aunque el gesto empiece sobre el grafico:
// sin vertTouchDrag la libreria suelta los deslizamientos verticales. Va entero
// (no `true`): `handleScroll: true` prende los cuatro.
function velasScroll() {
  return { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false };
}
// La alerta se agarra con el dedo recien tras mantenerlo quieto este rato: un
// roce al desplazar la pagina la movia, y quedaba guardada.
var VELAS_AGARRE_MS = 350;
var VELAS_AGARRE_PX = 8;

function velasNum(n) {
  return (typeof fmtNum === 'function') ? fmtNum(n) : String(n);
}

// Monta el grafico en `caja` (que ya tiene alto). `op`:
//   barra:          elemento donde van los botones de rango (o null)
//   alerta:         { precio, disparada } o null
//   alMoverAlerta:  function (precio, hecho) — hecho(false) devuelve la linea
//   alFallar:       function (motivo)
// Devuelve un control: { destruir(), ponerAlerta(a) }.
function velasMontar(caja, f, op) {
  op = op || {};
  var ctl = { vivo: true, chart: null, serie: null, linea: null, alerta: op.alerta || null, rango: velasRango(), arrastrando: false, congelado: null };
  var claro = (typeof esTemaClaro === 'function') && esTemaClaro();
  var pal = velasPaleta(claro);

  caja.innerHTML = '';
  var lienzo = document.createElement('div');
  lienzo.className = 'velas-lienzo';
  var leyenda = document.createElement('div');
  leyenda.className = 'velas-leyenda';
  var estado = document.createElement('p');
  estado.className = 'velas-estado';
  estado.textContent = 'Loading chart…';
  caja.appendChild(lienzo);
  caja.appendChild(leyenda);
  caja.appendChild(estado);

  var botones = [];
  if (op.barra) {
    VELAS_RANGOS.forEach(function (r) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'velas-rango' + (r === ctl.rango ? ' sel' : '');
      b.textContent = r;
      b.setAttribute('aria-pressed', r === ctl.rango ? 'true' : 'false');
      b.onclick = function () {
        if (ctl.rango === r) { reencuadrar(); return; }
        ctl.rango = r;
        try { localStorage.setItem(VELAS_RANGO_KEY, r); } catch (e) {}
        botones.forEach(function (x) {
          var es = x.textContent === r;
          x.className = 'velas-rango' + (es ? ' sel' : '');
          x.setAttribute('aria-pressed', es ? 'true' : 'false');
        });
        cargar();
      };
      botones.push(b);
      op.barra.appendChild(b);
    });
  }

  // Tocar el rango que ya esta vuelve a encuadrarlo (despues de un zoom).
  function reencuadrar() {
    if (!ctl.chart || !ctl.serie) return;
    ctl.serie.priceScale().applyOptions({ autoScale: true });
    ctl.chart.timeScale().fitContent();
  }

  function fallar(motivo) {
    if (!ctl.vivo) return;
    estado.style.display = '';
    estado.textContent = 'Chart not available.';
    if (op.alFallar) op.alFallar(motivo || 'red');
  }

  function pintarLinea() {
    if (!ctl.serie) return;
    if (ctl.linea) { try { ctl.serie.removePriceLine(ctl.linea); } catch (e) {} ctl.linea = null; }
    var p = ctl.alerta ? Number(ctl.alerta.precio) : NaN;
    if (!(p > 0)) return;
    ctl.linea = ctl.serie.createPriceLine({
      price: p, color: pal.alerta, lineWidth: 2, lineStyle: 2, axisLabelVisible: true,
      title: ctl.alerta.disparada ? 'Alert hit' : 'Alert'
    });
  }

  function pintarLeyenda(v) {
    if (!v) { leyenda.innerHTML = ''; return; }
    var sube = v.close >= v.open;
    // El cierre primero, y cada dato en su pieza: si no entran todos en un
    // renglon, pasan al siguiente (estilos.css). El simbolo no va: ya esta al lado.
    leyenda.innerHTML = '<span class="velas-ohlc ' + (sube ? 'up' : 'down') + '">' +
      '<b>C ' + esc(velasNum(v.close)) + '</b> <span>O ' + esc(velasNum(v.open)) + '</span> <span>H ' + esc(velasNum(v.high)) +
      '</span> <span>L ' + esc(velasNum(v.low)) + '</span></span>';
  }

  function dibujar(L, res) {
    if (ctl.chart) { try { ctl.chart.remove(); } catch (e) {} ctl.chart = null; ctl.serie = null; ctl.linea = null; }
    var datos = velasADatos(res.velas, !!res.intradia, pal, new Date().getTimezoneOffset());
    ctl.chart = L.createChart(lienzo, {
      autoSize: true,
      // La app esta en ingles: sin esto los meses salen en el idioma del
      // navegador ("sept", "dic") al lado de un "Loading chart".
      localization: { locale: 'en-US' },
      layout: { background: { type: 'solid', color: pal.fondo }, textColor: pal.texto, fontFamily: VELAS_FUENTE, fontSize: 12 },
      grid: { vertLines: { color: pal.reja }, horzLines: { color: pal.reja } },
      rightPriceScale: { borderColor: pal.linea },
      timeScale: { borderColor: pal.linea, timeVisible: !!res.intradia, secondsVisible: false },
      crosshair: { mode: 0 },
      handleScroll: velasScroll()
    });
    ctl.serie = ctl.chart.addCandlestickSeries({
      upColor: pal.sube, downColor: pal.baja, borderVisible: false, wickUpColor: pal.sube, wickDownColor: pal.baja,
      autoscaleInfoProvider: function (original) {
        var r = original();
        if (!r || !r.priceRange) return r;
        // Mientras se arrastra, la escala queda quieta: si se reacomodara con
        // cada pixel, la linea se iria de abajo del dedo.
        if (ctl.arrastrando && ctl.congelado) {
          r.priceRange.minValue = ctl.congelado.min; r.priceRange.maxValue = ctl.congelado.max;
          return r;
        }
        var con = velasRangoConAlerta(r.priceRange.minValue, r.priceRange.maxValue, ctl.alerta ? Number(ctl.alerta.precio) : NaN);
        r.priceRange.minValue = con.min; r.priceRange.maxValue = con.max;
        ctl.ultimoRango = con;
        return r;
      }
    });
    var vol = ctl.chart.addHistogramSeries({ priceFormat: { type: 'volume' }, priceScaleId: '', lastValueVisible: false, priceLineVisible: false });
    vol.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    ctl.serie.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: 0.22 } });
    ctl.serie.setData(datos.cuerpo);
    vol.setData(datos.vol);
    ctl.chart.timeScale().fitContent();
    var ultima = datos.cuerpo[datos.cuerpo.length - 1];
    pintarLeyenda(ultima);
    ctl.chart.subscribeCrosshairMove(function (param) {
      var v = param && param.seriesData && param.seriesData.get ? param.seriesData.get(ctl.serie) : null;
      pintarLeyenda(v || ultima);
    });
    pintarLinea();
    estado.style.display = 'none';
  }

  function cargar() {
    estado.style.display = '';
    estado.textContent = 'Loading chart…';
    var pedido = ctl.rango;
    google.script.run.withSuccessHandler(function (res) {
      if (!ctl.vivo || pedido !== ctl.rango) return;      // llego tarde: ya se pidio otra cosa
      if (!res || res.ok === false || !res.velas || !res.velas.length) { fallar(res && res.motivo); return; }
      velasCargarLib().then(function (L) {
        if (!ctl.vivo || pedido !== ctl.rango) return;
        try { dibujar(L, res); } catch (e) { fallar('dibujo'); }
      }, function () { fallar('lib'); });
    }).withFailureHandler(function () { fallar('red'); })
      .getVelas({ symbol: f.symbol, rango: pedido, tipo: velasTipo(f) });
  }

  // --- Arrastrar la linea de la alerta ---
  function yDe(e) { return e.clientY - lienzo.getBoundingClientRect().top; }
  function yLinea() {
    if (!ctl.serie || !ctl.linea || !ctl.alerta) return null;
    return ctl.serie.priceToCoordinate(Number(ctl.alerta.precio));
  }
  function soltarEspera() {
    if (ctl.espera) { clearTimeout(ctl.espera.reloj); ctl.espera = null; }
  }
  function agarrar(id) {
    ctl.arrastrando = true;
    ctl.congelado = ctl.ultimoRango || null;
    ctl.precioViejo = Number(ctl.alerta.precio);
    ctl.precioNuevo = null;
    try { lienzo.setPointerCapture(id); } catch (e2) {}
    try { ctl.chart.applyOptions({ handleScroll: false, handleScale: false }); } catch (e3) {}
  }
  function soltar(guardar) {
    soltarEspera();
    if (!ctl.arrastrando) return;
    ctl.arrastrando = false; ctl.congelado = null;
    lienzo.style.cursor = '';
    try { ctl.chart.applyOptions({ handleScroll: velasScroll(), handleScale: true }); } catch (e) {}
    var nuevo = ctl.precioNuevo, viejo = ctl.precioViejo;
    ctl.precioNuevo = null;
    if (!guardar || !(nuevo > 0) || nuevo === viejo) {
      ctl.alerta = Object.assign({}, ctl.alerta, { precio: viejo });
      pintarLinea();
      return;
    }
    // La linea queda donde se solto; si el servidor no la guarda, vuelve.
    ctl.alerta = Object.assign({}, ctl.alerta, { precio: nuevo, disparada: false });
    pintarLinea();
    op.alMoverAlerta(nuevo, function (ok) {
      if (ok || !ctl.vivo) return;
      ctl.alerta = Object.assign({}, ctl.alerta, { precio: viejo });
      pintarLinea();
    });
  }
  if (op.alMoverAlerta && lienzo.addEventListener) {
    lienzo.addEventListener('pointerdown', function (e) {
      var tactil = e.pointerType === 'touch';
      soltarEspera();                  // un segundo dedo (pellizco) no agarra la linea
      if (tactil && e.isPrimary === false) return;
      if (!velasCercaDeLinea(yDe(e), yLinea(), tactil)) return;
      if (tactil) {
        ctl.espera = { x: e.clientX, y: e.clientY, reloj: setTimeout(function () {
          ctl.espera = null;
          if (!ctl.vivo || yLinea() === null) return;
          agarrar(e.pointerId);
          // Mas gruesa: "ya la tenes".
          try { ctl.linea.applyOptions({ lineWidth: 4 }); } catch (e2) {}
        }, VELAS_AGARRE_MS) };
        return;
      }
      e.preventDefault(); e.stopPropagation();
      agarrar(e.pointerId);
    }, true);
    // El dedo que cae sobre la linea no llega a la libreria: a los 240 ms
    // prenderia su cruz, que se queda con el dedo hasta el toque siguiente.
    lienzo.addEventListener('touchstart', function (e) {
      var t = e.touches && e.touches.length === 1 ? e.touches[0] : null;
      if (t && velasCercaDeLinea(yDe(t), yLinea(), true)) e.stopPropagation();
    }, { passive: true, capture: true });
    lienzo.addEventListener('pointermove', function (e) {
      if (ctl.espera && Math.max(Math.abs(e.clientX - ctl.espera.x), Math.abs(e.clientY - ctl.espera.y)) > VELAS_AGARRE_PX) soltarEspera();
      if (!ctl.arrastrando) {
        lienzo.style.cursor = velasCercaDeLinea(yDe(e), yLinea(), false) ? 'ns-resize' : '';
        return;
      }
      e.preventDefault(); e.stopPropagation();
      var p = velasRedondear(ctl.serie.coordinateToPrice(yDe(e)));
      if (!p) return;
      ctl.precioNuevo = p;
      try { ctl.linea.applyOptions({ price: p }); } catch (e2) {}
    }, true);
    lienzo.addEventListener('pointerup', function () { soltar(true); }, true);
    lienzo.addEventListener('pointercancel', function () { soltar(false); }, true);
    // En el telefono, que el dedo sobre la linea no desplace la pagina.
    lienzo.addEventListener('touchmove', function (e) { if (ctl.arrastrando) e.preventDefault(); }, { passive: false, capture: true });
  }

  ctl.ponerAlerta = function (a) {
    if (ctl.arrastrando) return;       // no pisar lo que se esta moviendo
    var antes = ctl.alerta ? Number(ctl.alerta.precio) + '|' + !!ctl.alerta.disparada : '';
    var ahora = a ? Number(a.precio) + '|' + !!a.disparada : '';
    ctl.alerta = a || null;
    if (antes !== ahora) pintarLinea();
  };
  ctl.destruir = function () {
    ctl.vivo = false;
    soltarEspera();
    if (ctl.chart) { try { ctl.chart.remove(); } catch (e) {} ctl.chart = null; }
  };

  cargar();
  return ctl;
}
// ---------- fin de las velas propias ----------
