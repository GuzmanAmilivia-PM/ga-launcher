// Los logos guardados en el telefono (5/12/2026, pedido de Guzman: "los logos
// de las acciones del watchlist tambien demoran en cargar").
//
// Los logos salen de tres servidores ajenos y se volvian a bajar casi todos
// los dias, uno por fila. Ahora el service worker (sw.js) guarda el primero
// que carga y sirve los siguientes sin red. Este arnes EJECUTA sw.js con un
// `caches` y un `fetch` de mentira y dispara sus eventos; no mira el codigo
// con expresiones regulares.
var ruta = require('./_ruta');
var fs = require('fs');
var path = require('path');

var asserts = 0, fallos = 0;
function ok(cond, msg) {
  asserts++;
  if (!cond) { fallos++; console.log('  FALLA: ' + msg); }
  else console.log('  ok   ' + msg);
}

var codigo = fs.readFileSync(path.join(ruta.RUTA, 'sw.js'), 'utf8');

function montar(cfg) {
  cfg = cfg || {};
  var est = { pedidosRed: [], cajones: {}, oyentes: {} };
  function cajon(nombre) {
    if (!est.cajones[nombre]) est.cajones[nombre] = {};
    var c = est.cajones[nombre];
    function clave(k) { return typeof k === 'string' ? k : k.url; }
    return {
      match: function (k) { return Promise.resolve(c[clave(k)]); },
      put: function (k, resp) { c[clave(k)] = resp; return Promise.resolve(); },
      delete: function (k) { var habia = clave(k) in c; delete c[clave(k)]; return Promise.resolve(habia); },
      addAll: function () { return Promise.resolve(); },
      add: function () { return Promise.resolve(); }
    };
  }
  var cachesFalso = {
    open: function (n) { return Promise.resolve(cajon(n)); },
    keys: function () { return Promise.resolve(Object.keys(est.cajones)); },
    delete: function (n) { delete est.cajones[n]; return Promise.resolve(true); },
    // El match global (el del cascaron) busca en todos los cajones.
    match: function (k) {
      var u = typeof k === 'string' ? k : k.url;
      for (var n in est.cajones) if (est.cajones[n][u]) return Promise.resolve(est.cajones[n][u]);
      return Promise.resolve(undefined);
    }
  };
  function respuesta(o) { o.clone = function () { return Object.assign({}, o, { copia: true }); }; return o; }
  var self = {
    addEventListener: function (tipo, f) { est.oyentes[tipo] = f; },
    skipWaiting: function () {}, clients: { claim: function () { return Promise.resolve(); } },
    registration: {}
  };
  var fetchFalso = function (req) {
    var url = typeof req === 'string' ? req : req.url;
    est.pedidosRed.push(url);
    if (cfg.sinRed) return Promise.reject(new Error('sin red'));
    return Promise.resolve(respuesta((cfg.red && cfg.red(url)) || { ok: false, type: 'opaque', status: 0, de: url }));
  };
  function RequestFalso(u) { this.url = u; this.method = 'GET'; }
  new Function('self', 'caches', 'fetch', 'location', 'URL', 'Request', codigo)(
    self, cachesFalso, fetchFalso, { origin: 'https://app.example' }, URL, RequestFalso);
  // Pide una URL como lo haria un <img>: devuelve lo que el SW contesto, o
  // 'RED' si no se metio (no llamo a respondWith).
  est.pedir = function (url) {
    var contesto = 'RED';
    est.oyentes.fetch({ request: { url: url, method: 'GET' }, respondWith: function (p) { contesto = p; } });
    return Promise.resolve(contesto);
  };
  est.mensaje = function (data) {
    var espera = null;
    est.oyentes.message({ data: data, waitUntil: function (p) { espera = p; } });
    return Promise.resolve(espera);
  };
  est.activar = function () {
    var espera = null;
    est.oyentes.activate({ waitUntil: function (p) { espera = p; } });
    return espera;
  };
  return est;
}

var PARQET = 'https://assets.parqet.com/logos/symbol/VOO';
var COINCAP = 'https://assets.coincap.io/assets/icons/btc@2x.png';
var FINNHUB = 'https://static2.finnhub.io/file/publicdatany/finnhubimage/stock_logo/MSFT.png';

(async function () {
  console.log('\nA) el primer pedido baja el logo y lo guarda; el segundo sale sin red');
  var m = montar();
  var r1 = await m.pedir(PARQET);
  ok(r1 !== 'RED' && r1.de === PARQET, 'el service worker atiende el pedido del logo');
  ok(m.pedidosRed.length === 1, 'la primera vez va a la red');
  var r2 = await m.pedir(PARQET);
  ok(m.pedidosRed.length === 1, 'la segunda NO: ' + m.pedidosRed.length + ' pedido(s) a la red');
  ok(r2 && r2.de === PARQET && r2.copia === true, 'y devuelve la copia guardada');

  console.log('\nB) los tres servidores de logos, y nada mas que esos');
  m = montar();
  await m.pedir(COINCAP); await m.pedir(COINCAP);
  await m.pedir(FINNHUB); await m.pedir(FINNHUB);
  ok(m.pedidosRed.length === 2, 'CoinCap y Finnhub tambien se guardan: ' + m.pedidosRed.length + ' pedidos para 4 imagenes');
  ok((await m.pedir('https://s.tradingview.com/widget.js')) === 'RED', 'TradingView sigue yendo directo a la red');
  ok((await m.pedir('https://assets.parqet.com.evil.example/logos/symbol/VOO')) === 'RED', 'un dominio parecido no entra');
  ok((await m.pedir('http://assets.parqet.com/logos/symbol/VOO')) === 'RED', 'ni uno sin https');

  console.log('\nC) un logo que no cargo se borra cuando la pagina avisa');
  // La respuesta llega opaca: el SW no puede saber si es el logo o un 404, la
  // guarda igual, y es la pagina (tablero.js, _sinLogo) la que avisa.
  m = montar();
  await m.pedir(PARQET);
  await m.mensaje({ logoRoto: PARQET });
  await m.pedir(PARQET);
  ok(m.pedidosRed.length === 2, 'tras el aviso se vuelve a pedir, no queda roto para siempre: ' + m.pedidosRed.length);
  var antes = Object.keys(m.cajones['ga-logos-v1']).length;
  await m.mensaje({ logoRoto: 'https://otro.example/x.png' });
  await m.mensaje({ logoRoto: 'no es una url' });
  await m.mensaje({ otraCosa: 1 });
  await m.mensaje(null);
  ok(Object.keys(m.cajones['ga-logos-v1']).length === antes, 'un aviso por algo que no es un logo no borra nada (ni explota)');

  console.log('\nD) una respuesta con error VISIBLE no se guarda; sin red, tampoco');
  m = montar({ red: function (u) { return { ok: false, type: 'cors', status: 404, de: u }; } });
  await m.pedir(FINNHUB); await m.pedir(FINNHUB);
  ok(m.pedidosRed.length === 2, 'un 404 que se puede ver no se guarda: se pide de nuevo');
  m = montar({ sinRed: true });
  var fallo = false;
  try { await m.pedir(PARQET); } catch (e) { fallo = true; }
  ok(fallo && !Object.keys(m.cajones['ga-logos-v1'] || {}).length, 'sin red la imagen falla (y caen las iniciales), sin guardar nada');

  console.log('\nE) publicar una version nueva NO tira los logos');
  m = montar();
  await m.pedir(PARQET);
  m.cajones['ga-pwa-v1'] = { viejo: {} };
  m.cajones['ga-estables-v1'] = {};
  await m.activar();
  ok(!m.cajones['ga-pwa-v1'], 'el cascaron viejo se borra, como siempre');
  ok(!!m.cajones['ga-logos-v1'] && !!m.cajones['ga-estables-v1'], 'los logos y lo estable quedan');
  await m.pedir(PARQET);
  ok(m.pedidosRed.length === 1, 'y el logo sigue saliendo sin red despues de la actualizacion');

  console.log('\nF) la pagina avisa cuando un logo no carga');
  var tablero = fs.readFileSync(path.join(ruta.RUTA, 'js', 'tablero.js'), 'utf8');
  var srcSinLogo = (tablero.match(/function _sinLogo\(img\) \{[\s\S]*?\n\}(?=\r?\n)/) || [''])[0];
  ok(!!srcSinLogo, 'se puede aislar _sinLogo');
  var avisos = [];
  var nav = { serviceWorker: { controller: { postMessage: function (d) { avisos.push(d); } } } };
  var sinLogo = new Function('navigator', srcSinLogo + '\nreturn _sinLogo;')(nav);
  var hermano = { style: {} };
  var img = { style: {}, nextElementSibling: hermano, src: PARQET };
  sinLogo(img);
  ok(img.style.display === 'none' && hermano.style.display === 'flex', 'caen las iniciales, como antes');
  ok(avisos.length === 1 && avisos[0].logoRoto === PARQET, 'y le avisa al service worker cual fue');
  var sinSw = new Function('navigator', srcSinLogo + '\nreturn _sinLogo;')({});
  var img2 = { style: {}, nextElementSibling: { style: {} }, src: PARQET };
  sinSw(img2);
  ok(img2.style.display === 'none', 'sin service worker (primera visita) no explota');

  console.log('\n' + asserts + ' asserts, ' + fallos + ' fallas');
  process.exit(fallos ? 1 : 0);
})();
