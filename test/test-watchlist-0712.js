// Los arreglos de la Watchlist y de su grafico (auditoria del 7/12/2026).
//
//  A) una respuesta no cierra lo que esta abierto; se pinta al cerrarlo
//  B) la fila elegida se lleva a la vista solo cuando se elige
//  C) la watchlist se vuelve a pedir sola, a lo sumo una vez por minuto
//  D) "Market open" es la rueda de Nueva York
//  E) lo quitado y lo borrado no reaparece
//  F) mover la alerta: manda el servidor, queda en el cache y se ve en la fila
//  G) sin conexion, la lista guardada lo dice
//  H) notificaciones bloqueadas: donde se arreglan, segun el aparato
//  I) el grafico: desplazar la pagina, reencuadrar, agarrar la alerta, leyenda
//  J) los botones del grafico, 44 px para el dedo (cuenta sobre el CSS)
//
// Todo menos J EJECUTA el codigo, con un DOM de mentira y respuestas a mano
// (sincronicas). J y los anchos reales los mide el verificador en el navegador.
var fs = require('fs');
var path = require('path');
var ruta = require('./_ruta');
var html = ruta.leerIndex();
var codigoWl = ruta.bloque(html, '// ---------- Watchlist (pestana de la barra) ----------', '// Ojito de privacidad');
var codigoVelas = ruta.bloque(html, '// ---------- Velas propias (grafico de la Watchlist) ----------', '// ---------- fin de las velas propias ----------');

var asserts = 0, fallos = 0;
function ok(cond, msg) {
  asserts++;
  if (!cond) { fallos++; console.log('  FALLA: ' + msg); }
  else console.log('  ok   ' + msg);
}
function fechaFalsa(est) {
  function D(x) { return new Date(x === undefined ? est.ahora : x); }
  D.now = function () { return est.ahora; };
  return D;
}
function clon(x) { return JSON.parse(JSON.stringify(x)); }

var ITEMS = [
  { symbol: 'AAPL', nombre: 'Apple', precio: 200, cambioPct: 1, enVivo: true, alerta: { precio: 250, direccion: 'sube', creada: 'x', disparada: null } },
  { symbol: 'PLTR', nombre: 'Palantir', precio: 100, cambioPct: 1, enVivo: true, alerta: null }
];
function lista(precio) { var d = { ok: true, items: clon(ITEMS) }; if (precio) d.items[0].precio = precio; return d; }

function montar(op) {
  op = op || {};
  var est = { elems: {}, creados: [], pedidos: [], cache: {}, relojes: [], avisos: [], vistas: 0, focos: [], montados: [], ahora: Date.UTC(2026, 11, 7, 15, 0, 0), guardado: {} };
  function elem(id, tag) {
    var _h = '';
    var e = {
      id: id, tag: tag, style: {}, className: '', value: '', hijos: [], attrs: {}, oyentes: {}, offsetWidth: 148,
      appendChild: function (h) { this.hijos.push(h); h.parentNode = this; return h; },
      insertBefore: function (h) { this.hijos.push(h); h.parentNode = this; return h; },
      removeChild: function (h) { this.hijos = this.hijos.filter(function (x) { return x !== h; }); h.parentNode = null; },
      addEventListener: function (t, f) { this.oyentes[t] = f; },
      setAttribute: function (k, v) { this.attrs[k] = v; },
      getAttribute: function (k) { return this.attrs[k]; },
      setPointerCapture: function () {},
      classList: { add: function () {}, remove: function () {}, toggle: function () {} },
      contains: function () { return !!est.conFoco; },
      querySelectorAll: function () { return []; },
      querySelector: function (sel) {
        if (id === 'wlBody' && sel === '.wld-fila.sel') {
          return { focus: function (o) { est.focos.push(o); }, scrollIntoView: function () { est.vistas++; } };
        }
        this._p = this._p || {};
        if (!this._p[sel]) { var p = elem('', 'pieza'); var yo = this; p.closest = function () { return yo; }; this._p[sel] = p; }
        return this._p[sel];
      }
    };
    Object.defineProperty(e, 'innerHTML', { get: function () { return _h; }, set: function (v) { _h = v; e.hijos.forEach(function (h) { h.parentNode = null; }); e.hijos = []; } });
    return e;
  }
  function el(id) { return est.elems[id] || (est.elems[id] = elem(id)); }
  function run(bien, mal) {
    var api = { withSuccessHandler: function (f) { return run(f, mal); }, withFailureHandler: function (f) { return run(bien, f); } };
    ['getWatchlist', 'quitarWatchlist', 'alertaWatchlist', 'registrarPush', 'probarPush'].forEach(function (n) {
      api[n] = function (a) { est.pedidos.push({ fn: n, args: a, bien: bien, mal: mal }); };
    });
    return api;
  }
  var ctx = {
    document: { getElementById: el, createElement: function (t) { var e = elem('_' + t, t); est.creados.push(e); return e; },
      activeElement: {}, hidden: false, visibilityState: 'visible', addEventListener: function () {} },
    window: {}, navigator: op.navigator || {},
    localStorage: { getItem: function (k) { return k in est.guardado ? est.guardado[k] : null; }, setItem: function (k, v) { est.guardado[k] = String(v); }, removeItem: function () {} },
    atob: function () { return ''; },
    cacheLeer: function (k) { return est.cache[k] ? { t: 1, data: clon(est.cache[k]) } : null; },
    cacheGuardar: function (k, d) { est.cache[k] = clon(d); },
    errorEnVista: function (id) { el(id).innerHTML = 'ERROR'; },
    esc: function (s) { return String(s); }, fmt: String, fmtNum: function (n) { return Number(n).toFixed(2); }, fmtCant: String,
    signoPct: function (v, d) { return v.toFixed(d) + '%'; }, msgErr: function (e, s) { return s; },
    sparkSvg: function () { return ''; }, engancharLogos: function () {}, cargarFundamentales: function () {},
    celdaInstrumentoHtml: function (h) { return h.symbol; },
    esEscritorio: function () { return !!op.ancha; }, esTemaClaro: function () { return false; },
    // La franja ancha del sondeo: si la ficha volviera a usarla, D se cae.
    mercadoAbierto: function () { return true; },
    lastData: { posiciones: [] },
    velasMontar: function (caja, f, o) {
      var c = { symbol: f.symbol, op: o, destruidos: 0, alertas: [], destruir: function () { c.destruidos++; }, ponerAlerta: function (a) { c.alertas.push(a); } };
      est.montados.push(c);
      return c;
    },
    google: { script: { run: run() } },
    setTimeout: function (f, ms) { est.relojes.push({ f: f, ms: ms }); return est.relojes.length; },
    clearTimeout: function (n) { if (est.relojes[n - 1]) est.relojes[n - 1].f = null; },
    avisoFlotante: function (h) { est.avisos.push(h); }, cerrarAvisoFlotante: function () {},
    Date: fechaFalsa(est)
  };
  if (op.Notification) { ctx.Notification = ctx.window.Notification = op.Notification; ctx.window.PushManager = function () {}; }
  var nombres = Object.keys(ctx);
  est.ev = new Function(nombres.join(','), codigoWl + '\nreturn function (__s) { return eval(__s); };').apply(null, nombres.map(function (n) { return ctx[n]; }));
  est.el = el; est.ctx = ctx;
  est.de = function (fn) { return est.pedidos.filter(function (p) { return p.fn === fn; }); };
  est.ultimo = function (fn) { var x = est.de(fn); return x[x.length - 1]; };
  est.correr = function () { est.relojes.forEach(function (r) { var f = r.f; r.f = null; if (f) f(); }); };
  est.filas = function () { return el('wlBody').hijos.filter(function (h) { return h.className === 'wlrow'; }); };
  est.texto = function () { return est.filas().map(function (f) { return f.innerHTML; }).join('|'); };
  // Abre la pantalla y contesta el primer pedido.
  est.abrir = function () { est.ev('cargarWatchlist(false)'); est.ultimo('getWatchlist').bien(lista()); };
  est.tocar = function (i) { var c = est.filas()[i].querySelector('.wl-desliza'); c.oyentes.click(); };
  return est;
}

console.log('\nA) una respuesta no cierra lo que esta abierto');
var m = montar();
m.abrir();
m.tocar(0);
ok(m.ev('wlPanelTipo') === 'detalle' && m.montados.length === 1, 'se abre el detalle, con su grafico');
m.ev('cargarWatchlist(true)');
m.ultimo('getWatchlist').bien(lista(777));
ok(m.ev('wlPanelEl') !== null && m.montados[0].destruidos === 0, 'llega la lista: el detalle sigue abierto y su grafico vivo');
ok(m.ev('wlData.items[0].precio') === 777 && m.cache.ga_cache_wl.items[0].precio === 777, 'pero el dato nuevo queda guardado');
ok(!/777/.test(m.texto()), 'sin repintar todavia');
m.tocar(0);
ok(m.ev('wlPanelEl') === null && m.montados[0].destruidos === 1, 'un segundo toque lo cierra');
m.correr();
ok(/777/.test(m.texto()), 'y al cerrar se pinta lo que habia llegado');
// Cambiar de un detalle a otro no repinta en el medio (dejaria el panel nuevo sin fila).
m = montar(); m.abrir(); m.tocar(0);
m.ev('cargarWatchlist(true)'); m.ultimo('getWatchlist').bien(lista(777));
m.tocar(1); m.correr();
ok(m.ev('wlPanelSym') === 'PLTR' && m.ev('wlPanelEl.parentNode') === m.el('wlBody'), 'pasar a otro detalle no lo cierra');
// Una fila corrida.
m = montar(); m.abrir();
m.ev('wlFilaAbierta = wlFilasTel.AAPL');
m.ev('cargarWatchlist(true)'); m.ultimo('getWatchlist').bien(lista(777));
ok(m.ev('wlFilaAbierta') !== null && !/777/.test(m.texto()), 'con una fila corrida, tampoco');
m.ev('wlFilaAbierta._cerrar()'); m.correr();
ok(/777/.test(m.texto()), 'y al volver a su lugar se pinta');
// Un repintado con el detalle abierto (plegar una seccion, girar la pantalla).
m = montar(); m.abrir(); m.tocar(0);
m.ev('renderWatchlist(wlData)');
ok(m.montados[0].destruidos === 1 && m.ev('wlDetalleCaja') === null, 'si la lista se rehace con el detalle abierto, su grafico se destruye');

console.log('\nB) la elegida se lleva a la vista solo cuando se elige');
m = montar({ ancha: true });
m.abrir();
m.conFoco = true;
m.vistas = 0; m.focos.length = 0;
m.ev('renderWatchlist(wlData)');
ok(m.vistas === 0, 'un repintado no mueve la lista');
ok(m.focos.length === 1 && m.focos[0] && m.focos[0].preventScroll === true, 'ni al devolver el foco');
m.ev("wlElegir('PLTR')");
ok(m.vistas === 1, 'elegir una fila si');
m.ev('renderWatchlist(wlData)');
ok(m.vistas === 1, 'y el repintado siguiente, otra vez no');

console.log('\nC) la watchlist se vuelve a pedir sola');
m = montar();
m.abrir();
m.ev('wlAlLlegarPrecios()');
ok(m.de('getWatchlist').length === 1, 'recien pedida, no se pide de nuevo');
m.ahora += 59000; m.ev('wlAlLlegarPrecios()');
ok(m.de('getWatchlist').length === 1, 'a los 59 s tampoco');
m.ahora += 1000; m.ev('wlAlLlegarPrecios()');
ok(m.de('getWatchlist').length === 2, 'a los 60 s, si');
m.ahora += 90000; m.ev('wlAlLlegarPrecios()');
ok(m.de('getWatchlist').length === 2, 'con uno en vuelo, no sale otro');
m.ultimo('getWatchlist').bien(lista(321));
ok(/321/.test(m.texto()), 'y la respuesta se ve');
m.ahora += 90000;
m.ctx.document.hidden = true; m.ev('wlAlLlegarPrecios()');
ok(m.de('getWatchlist').length === 2, 'con la app al fondo, no');
m.ctx.document.hidden = false;
m.el('view-watchlist').style.display = 'none'; m.ev('wlAlLlegarPrecios()');
ok(m.de('getWatchlist').length === 2, 'en otra pantalla, no');
m.el('view-watchlist').style.display = '';
m.tocar(0); m.ev('wlAlLlegarPrecios()');
ok(m.de('getWatchlist').length === 2, 'con algo abierto, no');

console.log('\nD) "Market open": 9:30 a 16:00 de Nueva York');
function bolsa(iso) { return m.ev('wlBolsaAbierta(' + Date.parse(iso) + ')'); }
ok(!bolsa('2026-12-07T14:29:00Z') && bolsa('2026-12-07T14:30:00Z'), 'invierno: abre 14:30 UTC');
ok(bolsa('2026-12-07T20:59:00Z') && !bolsa('2026-12-07T21:00:00Z'), 'invierno: cierra 21:00 UTC');
ok(!bolsa('2026-07-06T13:29:00Z') && bolsa('2026-07-06T13:30:00Z'), 'verano: abre 13:30 UTC');
ok(bolsa('2026-07-06T19:59:00Z') && !bolsa('2026-07-06T20:00:00Z'), 'verano: cierra 20:00 UTC');
ok(!bolsa('2026-12-05T16:00:00Z') && !bolsa('2026-12-06T16:00:00Z') && bolsa('2026-12-11T16:00:00Z'), 'sabado y domingo no; viernes si');
ok(!bolsa('2026-12-08T05:00:00Z'), 'medianoche de alla, no');
m = montar({ ancha: true });
m.ahora = Date.parse('2026-12-07T13:30:00Z');
m.abrir();
ok(/Market closed/.test(m.el('wlFichaCab').innerHTML), 'la ficha, una hora antes de abrir: closed');
m.ahora = Date.parse('2026-12-07T15:00:00Z'); m.ev('renderWatchlist(wlData)');
ok(/Market open/.test(m.el('wlFichaCab').innerHTML), 'y ya abierto: open');

console.log('\nE) lo quitado y lo borrado no reaparece');
m = montar(); m.abrir();
m.ev("wlQuitar('PLTR', null)"); m.correr();
ok(m.de('quitarWatchlist').length === 1, 'el borrado sale');
m.ev('renderWatchlist(wlData)');
ok(!/PLTR/.test(m.texto()), 'mientras viaja, un repintado no la trae');
m.ultimo('quitarWatchlist').bien({ ok: true });
ok(!/PLTR/.test(m.texto()) && m.cache.ga_cache_wl.items.length === 1 && m.ev('wlData.items.length') === 1, 'contestado: ni en la lista ni en el cache');
m = montar(); m.abrir();
m.ev("wlQuitar('PLTR', null)"); m.correr();
m.ultimo('quitarWatchlist').mal(new Error('x'));
m.ev('renderWatchlist(wlData)');
ok(/PLTR/.test(m.texto()), 'si el borrado falla, la fila vuelve');
// Borrar la alerta.
m = montar(); m.abrir();
m.ev("wlMandarAlerta('AAPL', 0, null, {})");
m.ultimo('alertaWatchlist').bien({ ok: true, symbol: 'AAPL', alerta: null });
ok(!/alert &#8805; 250/.test(m.texto()) && m.cache.ga_cache_wl.items[0].alerta === null, 'la alerta borrada desaparece ya, sin esperar la recarga');
// Guardar una nueva, con un pedido viejo en vuelo.
m = montar(); m.abrir();
m.ev('cargarWatchlist(true)');
var viejo = m.ultimo('getWatchlist');
m.ev("wlMandarAlerta('PLTR', 90, 100, {})");
m.ultimo('alertaWatchlist').bien({ ok: true, symbol: 'PLTR', alerta: { precio: 90, direccion: 'baja', creada: 'x', disparada: null } });
ok(/alert &#8804; 90/.test(m.texto()), 'la alerta nueva se ve ya');
viejo.bien(lista());
ok(/alert &#8804; 90/.test(m.texto()) && m.cache.ga_cache_wl.items[1].alerta.precio === 90, 'y una respuesta que salio antes no la pisa');
// Lo forzado no pinta el cache.
m = montar(); m.abrir();
m.cache.ga_cache_wl = lista(555);
m.ev('cargarWatchlist(true)');
ok(!/555/.test(m.texto()), 'recargar a la fuerza no pinta antes el cache');
m = montar(); m.cache.ga_cache_wl = lista(555);
m.ev('cargarWatchlist(true)');
ok(/555/.test(m.texto()), 'salvo que todavia no haya nada en pantalla');

console.log('\nF) mover la alerta en el grafico');
m = montar(); m.abrir(); m.tocar(0);
var hechos = [];
m.montados[0].op.alMoverAlerta(190, function (x) { hechos.push(x); });
// En pantalla 200 (190 seria "baja"), pero el servidor ve 185: "sube".
m.ultimo('alertaWatchlist').bien({ ok: true, symbol: 'AAPL', alerta: { precio: 190, direccion: 'sube', creada: 'y', disparada: null } });
ok(hechos.join() === 'true' && m.ev("wlItemDe('AAPL').alerta.direccion") === 'sube', 'la direccion es la que decidio el servidor');
ok(m.cache.ga_cache_wl.items[0].alerta.precio === 190 && m.cache.ga_cache_wl.items[0].alerta.direccion === 'sube', 'queda en el cache');
ok(/alert &#8805; 190/.test(m.filas()[0].querySelector('.wl-precio').innerHTML), 'la fila del telefono la muestra');
ok(m.ev('wlPanelEl') !== null && m.montados[0].destruidos === 0, 'sin cerrar el detalle');
ok(/id="wlDeshacerAlerta"/.test(m.avisos[m.avisos.length - 1]), 'el aviso ofrece Undo');
m.el('wlDeshacerAlerta').onclick();
ok(m.de('alertaWatchlist').length === 2 && m.ultimo('alertaWatchlist').args.precio === 250, 'Undo vuelve a guardar el precio de antes');
m.ultimo('alertaWatchlist').bien({ ok: true, symbol: 'AAPL', alerta: { precio: 250, direccion: 'sube', creada: 'z', disparada: null } });
var al = m.montados[0].alertas;
ok(al.length && al[al.length - 1].precio === 250 && !/Undo/.test(m.avisos[m.avisos.length - 1]), 'la linea del grafico vuelve, y ese aviso ya no ofrece Undo');
// Una alerta que ya sono: sin Undo (volver a guardarla la re-armaria).
m = montar(); m.abrir();
m.ev("wlItemDe('AAPL').alerta.disparada = 'ayer'"); m.tocar(0);
m.montados[0].op.alMoverAlerta(300, function () {});
m.ultimo('alertaWatchlist').bien({ ok: true, alerta: { precio: 300, direccion: 'sube', disparada: null } });
ok(!/Undo/.test(m.avisos[m.avisos.length - 1]), 'de una que ya sono no se ofrece Undo');

console.log('\nG) sin conexion, la lista guardada lo dice');
m = montar(); m.abrir();
m.ev('cargarWatchlist(true)');
m.ultimo('getWatchlist').mal(new Error('No connection. Try again once you have signal.'));
ok(/No connection &mdash; showing saved prices/.test(m.el('wlAviso').innerHTML) && m.filas().length === 2, 'aviso arriba, y la lista sigue');
m.ev('renderWatchlist(wlData)');
ok(/No connection/.test(m.el('wlAviso').innerHTML), 'un repintado con lo guardado no lo borra');
m.ev('cargarWatchlist(true)'); m.ultimo('getWatchlist').bien(lista());
ok(m.el('wlAviso').innerHTML === '', 'al volver a andar, se va');
m.ev('cargarWatchlist(true)'); m.ultimo('getWatchlist').mal(new Error('The server took too long.'));
ok(/Could not refresh/.test(m.el('wlAviso').innerHTML) && !/No connection/.test(m.el('wlAviso').innerHTML), 'si fue el servidor, no le echa la culpa a la senal');

console.log('\nH) notificaciones bloqueadas, segun el aparato');
function bloqueadas(nav) {
  nav.serviceWorker = {};
  var x = montar({ navigator: nav, Notification: { permission: 'denied' } });
  x.ev('pintarEstadoPush()');
  return x.el('wlPushEstado').innerHTML + ' / ' + x.el('cfgPushEstado').innerHTML;
}
var iph = bloqueadas({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X)', maxTouchPoints: 5 });
ok((iph.match(/iOS Settings/g) || []).length === 2, 'iPhone: los ajustes de iOS');
var pc = bloqueadas({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140', maxTouchPoints: 0 });
ok(!/iOS/.test(pc) && (pc.match(/browser/g) || []).length === 2, 'PC: los del navegador');
ok(!/iOS/.test(bloqueadas({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)', maxTouchPoints: 0 })), 'Mac: los del navegador');
ok(/iOS Settings/.test(bloqueadas({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)', maxTouchPoints: 5 })), 'iPad (dice ser una Mac): iOS');

console.log('\nI) el grafico');
function grafico() {
  var g = { opciones: [], escala: [], encuadres: 0, lineas: [], relojes: [], movidas: [] };
  function elem() {
    return { style: {}, className: '', innerHTML: '', textContent: '', hijos: [], oyentes: {}, appendChild: function (h) { this.hijos.push(h); },
      setAttribute: function () {}, addEventListener: function (t, f) { this.oyentes[t] = f; },
      getBoundingClientRect: function () { return { top: 0 }; }, setPointerCapture: function () {} };
  }
  var serie = {
    setData: function () {}, priceScale: function () { return { applyOptions: function (o) { g.escala.push(o); } }; },
    createPriceLine: function (o) { var l = { op: o, applyOptions: function (x) { Object.assign(l.op, x); } }; g.lineas.push(l); return l; },
    removePriceLine: function () {}, priceToCoordinate: function (p) { return 200 - p; }, coordinateToPrice: function (y) { return 200 - y; }
  };
  var L = { createChart: function (c, o) {
    g.creado = o;
    return { applyOptions: function (x) { g.opciones.push(x); }, addCandlestickSeries: function () { return serie; },
      addHistogramSeries: function () { return { setData: function () {}, priceScale: function () { return { applyOptions: function () {} }; } }; },
      timeScale: function () { return { fitContent: function () { g.encuadres++; } }; }, subscribeCrosshairMove: function () {}, remove: function () {} };
  } };
  // La promesa de la libreria, sincronica: el dibujo pasa antes de seguir.
  var Prom = { resolve: function (v) { return { then: function (f) { f(v); } }; } };
  var run = { withSuccessHandler: function (f) { g.bien = f; return run; }, withFailureHandler: function () { return run; }, getVelas: function () { g.pedidos = (g.pedidos || 0) + 1; } };
  var ctx = { document: { createElement: elem }, window: { LightweightCharts: L }, Promise: Prom, google: { script: { run: run } },
    localStorage: { getItem: function () { return null; }, setItem: function () {} }, esc: String, fmtNum: String,
    setTimeout: function (f, ms) { g.relojes.push({ f: f, ms: ms }); return g.relojes.length; },
    clearTimeout: function (n) { if (g.relojes[n - 1]) g.relojes[n - 1].f = null; } };
  var n = Object.keys(ctx);
  var montarV = new Function(n.join(','), codigoVelas + '\nreturn velasMontar;').apply(null, n.map(function (k) { return ctx[k]; }));
  g.caja = elem(); g.barra = elem();
  g.ctl = montarV(g.caja, { symbol: 'AAPL' }, { barra: g.barra, alerta: { precio: 110, disparada: false }, alMoverAlerta: function (p) { g.movidas.push(p); } });
  g.bien({ ok: true, velas: [[1000, 100, 110, 95, 105, 5]] });
  g.lienzo = g.caja.hijos[0];
  g.linea = function () { return g.lineas[g.lineas.length - 1].op; };
  g.pasa350 = function () { g.relojes.forEach(function (r) { var f = r.ms === 350 ? r.f : null; if (f) { r.f = null; f(); } }); };
  // La linea esta en y = 90.
  g.hacer = function (que, y, tipo, x) {
    var e = { clientX: x === undefined ? 50 : x, clientY: y, pointerType: tipo || 'touch', pointerId: 1, isPrimary: true, preventDefault: function () { e.prev = true; }, stopPropagation: function () { e.stop = true; } };
    g.lienzo.oyentes[que](e);
    return e;
  };
  g.mueveDedo = function () { var e = { preventDefault: function () { e.prev = true; } }; g.lienzo.oyentes.touchmove(e); return !!e.prev; };
  return g;
}
function soloVerticalApagado(h) { return h && h.vertTouchDrag === false && h.horzTouchDrag === true && h.mouseWheel === true && h.pressedMouseMove === true; }
var g = grafico();
ok(soloVerticalApagado(g.creado.handleScroll), 'deslizar vertical con el dedo es de la pagina; lo demas sigue prendido');
g.hacer('pointerdown', 90, 'mouse'); g.hacer('pointermove', 60, 'mouse');
ok(g.linea().price === 140, 'con el mouse, la alerta se arrastra en el acto');
g.hacer('pointerup', 60, 'mouse');
ok(g.movidas.join() === '140', 'y se guarda al soltar');
ok(soloVerticalApagado(g.opciones[g.opciones.length - 1].handleScroll), 'soltarla no vuelve a prender el deslizamiento vertical del grafico');

g = grafico();
var baja = g.hacer('pointerdown', 90);
ok(!baja.prev, 'apoyar el dedo sobre la linea no bloquea nada');
g.hacer('pointermove', 75);
ok(!g.mueveDedo(), 'deslizar sobre la linea deja desplazar la pagina');
g.pasa350(); g.hacer('pointermove', 40); g.hacer('pointerup', 40);
ok(g.movidas.length === 0 && g.linea().price === 110 && g.opciones.length === 0, 'y un roce no mueve ni guarda la alerta');
g = grafico();
g.hacer('pointerdown', 90, 'touch', 50); g.hacer('pointermove', 90, 'touch', 62); g.pasa350(); g.hacer('pointermove', 40); g.hacer('pointerup', 40);
ok(g.movidas.length === 0, 'tampoco deslizando de costado');
g = grafico();
g.hacer('pointerdown', 90); g.hacer('pointerup', 90); g.pasa350(); g.hacer('pointermove', 40); g.hacer('pointerup', 40);
ok(g.movidas.length === 0, 'ni un toque corto');
g = grafico();
g.hacer('pointerdown', 90); g.hacer('pointercancel', 90); g.pasa350(); g.hacer('pointermove', 40); g.hacer('pointerup', 40);
ok(g.movidas.length === 0, 'ni cuando la pagina se queda con el gesto');
g = grafico();
g.hacer('pointerdown', 90); g.hacer('pointermove', 95); g.pasa350();
ok(g.linea().lineWidth === 4 && g.mueveDedo(), 'mantenerlo quieto 350 ms (hasta 8 px de temblor) la agarra: se ve mas gruesa y la pagina no se mueve');
g.hacer('pointermove', 60); g.hacer('pointerup', 60);
ok(g.movidas.join() === '140' && g.linea().lineWidth === 2, 'arrastrar y soltar la guarda');
g = grafico();
g.hacer('pointerdown', 90); g.ctl.destruir(); g.pasa350();
ok(!g.ctl.arrastrando && g.opciones.length === 0, 'si el grafico se cierra mientras se espera, no pasa nada');
g = grafico();
function toque(y) { var e = { touches: [{ clientY: y }], stopPropagation: function () { e.stop = true; } }; g.lienzo.oyentes.touchstart(e); return !!e.stop; }
ok(toque(90) && !toque(20), 'el dedo sobre la linea no le llega a la libreria (prenderia su cruz); en el resto del grafico, si');

g = grafico();
var enc = g.encuadres, esc0 = g.escala.length;
g.barra.hijos[3].onclick();
ok(g.encuadres === enc + 1 && g.escala.length === esc0 + 1 && g.escala[esc0].autoScale === true && g.pedidos === 1,
  'tocar el rango ya elegido reencuadra (tiempo y precio) sin pedir de nuevo');
var ley = g.caja.hijos[1].innerHTML.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
ok(ley === 'C 105 O 100 H 110 L 95', 'la leyenda: el cierre primero y sin el simbolo (' + ley + ')');

console.log('\nJ) el CSS (la cuenta; el ancho real lo mide el verificador)');
var css = fs.readFileSync(path.join(ruta.RUTA, 'css', 'estilos.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
function regla(sel) {
  var out = '', re = /([^{}]+)\{([^{}]*)\}/g, r;
  while ((r = re.exec(css))) if (r[1].split(',').some(function (s) { return s.trim() === sel; })) out += r[2] + ';';
  return out;
}
function px(r, prop) { var x = r.match(new RegExp('(?:^|[;\\s])' + prop + ':\\s*(-?\\d+)px')); return x ? Number(x[1]) : 0; }
['.velas-rango', '.velas-modo'].forEach(function (s) {
  var capa = regla('.wl-velas ' + s + '::after');
  var arriba = Math.min(-px(capa, 'top'), px(regla('.velas-barra'), 'padding'));   // mas arriba la recorta .wl-velas
  var alto = px(regla(s), 'min-height') + arriba - px(capa, 'bottom');
  ok(alto >= 44 && /position:\s*relative/.test(regla('.wl-velas ' + s)), s + ': ' + alto + ' px de alto para el dedo');
});
var rl = regla('.velas-leyenda');
ok(!/ellipsis|overflow:\s*hidden|nowrap/.test(rl) && /flex-wrap:\s*wrap/.test(regla('.velas-ohlc')), 'la leyenda parte en dos renglones en vez de cortarse');

console.log('\n' + asserts + ' asserts, ' + fallos + ' fallas');
process.exit(fallos ? 1 : 0);
