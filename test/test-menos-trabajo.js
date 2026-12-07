// Arnés de "menos trabajo, la misma pantalla" (7/12/2026). Corre la app ENTERA
// (_entorno.js) con un DOM que CUENTA las escrituras de innerHTML, y un backend
// de mentira que anota los pedidos. Cada ahorro lleva su contraprueba: si el
// dato SÍ cambia, la pantalla SÍ se actualiza.
//   1) las filas de posiciones que no cambiaron no se reescriben;
//   2) Banking, los formularios y la tabla escondida del Inicio, tampoco;
//   3) los índices se piden solo con el Inicio a la vista;
//   4) los aportes no se piden con una copia de menos de 30 min;
//   5) el estado de los brokers, a lo sumo una vez por minuto al entrar;
//   6) el ojito repinta el detalle desplegado sin cerrarlo;
//   7) una respuesta tardía de indicadores no pisa a otro símbolo.
// Todo es sincrónico: los temporizadores y las respuestas se disparan a mano.
var entorno = require('./_entorno');

var asserts = 0, fallos = 0;
function ok(cond, msg) {
  asserts++;
  if (!cond) { fallos++; console.log('  FALLA: ' + msg); }
  else console.log('  ok   ' + msg);
}

var ahora = Date.now();
Date.now = function () { return ahora; };

function nodo() {
  var n = entorno.elemento();
  n.parentNode = null; n.children = []; n.escrituras = 0;
  var html = '', subs = {}, atrs = {};
  Object.defineProperty(n, 'innerHTML', {
    get: function () { return html; },
    set: function (v) { html = String(v); n.escrituras++; subs = {}; n.children.forEach(function (c) { c.parentNode = null; }); n.children = []; }
  });
  Object.defineProperty(n, 'nextSibling', { get: function () {
    if (!n.parentNode) return null;
    return n.parentNode.children[n.parentNode.children.indexOf(n) + 1] || null;
  } });
  n.setAttribute = function (k, v) { atrs[k] = v; };
  n.getAttribute = function (k) { return k in atrs ? atrs[k] : null; };
  n.removeChild = function (c) { var i = n.children.indexOf(c); if (i !== -1) n.children.splice(i, 1); c.parentNode = null; return c; };
  n.insertBefore = function (c, ref) {
    if (c.parentNode) c.parentNode.removeChild(c);
    c.parentNode = n;
    var i = ref ? n.children.indexOf(ref) : -1;
    if (i === -1) n.children.push(c); else n.children.splice(i, 0, c);
    return c;
  };
  n.appendChild = function (c) { return n.insertBefore(c, null); };
  n.contains = function (x) { for (; x; x = x.parentNode) if (x === n) return true; return false; };
  // Por clase: un pedazo del HTML propio (siempre el mismo nodo hasta que se
  // reescribe) o el de un hijo.
  n.querySelector = function (sel) {
    var m = new RegExp('<(\\w+) class="' + sel.slice(1) + '"[^>]*>([\\s\\S]*?)</div>').exec(html);
    if (m) {
      if (!subs[sel]) { var s = nodo(); s.innerHTML = m[2]; s.escrituras = 0; s.parentNode = n; subs[sel] = s; }
      return subs[sel];
    }
    for (var i = 0; i < n.children.length; i++) { var r = n.children[i].querySelector(sel); if (r) return r; }
    return null;
  };
  return n;
}

function montar(storage) {
  var store = Object.assign({ ga_token: 'x' }, storage || {});
  var c = entorno.cargar(store);
  var g = c.ambito, els = {}, timers = [], pedidos = [], espias = { form: 0, symbols: 0, holdings: 0 };
  g.document.getElementById = function (id) {
    if (!els[id]) { els[id] = nodo(); if (/^view-/.test(id) && id !== 'view-inicio') els[id].style.display = 'none'; }
    return els[id];
  };
  g.document.createElement = nodo;
  g.setTimeout = function (f, ms) { timers.push({ f: f, ms: ms }); return timers.length; };
  g.clearTimeout = function () {};
  g.google = { script: { get run() {
    var bien, mal, o = new Proxy({}, { get: function (t, k) {
      if (k === 'withSuccessHandler') return function (f) { bien = f; return o; };
      if (k === 'withFailureHandler') return function (f) { mal = f; return o; };
      return function (a) { pedidos.push({ fn: k, arg: a, ok: bien, mal: mal }); };
    } });
    return o;
  } } };
  ['pedirNoticias', 'bnbAutoSync', 'drawLineChart', 'renderPortafolio', 'cargarAnalisis', 'mostrarDetalleEntero'].forEach(function (f) { g[f] = function () {}; });
  function espiar(nombre, clave) { var real = g[nombre]; g[nombre] = function () { espias[clave]++; return real.apply(g, arguments); }; }
  espiar('buildCashForm', 'form'); espiar('actualizarSymbols', 'symbols'); espiar('renderHoldings', 'holdings');
  return {
    c: c, g: g, el: g.document.getElementById, pedidos: pedidos, espias: espias,
    cuantos: function (fn) { return pedidos.filter(function (p) { return p.fn === fn; }).length; },
    ultimo: function (fn) { return pedidos.filter(function (p) { return p.fn === fn; }).pop(); },
    correrTimers: function (ms) { timers.splice(0).forEach(function (t) { if (t.ms === ms) t.f(); }); }
  };
}

function pos(sym, precio, valor, tipo) {
  return { symbol: sym, nombre: sym + ' Inc', tipo: tipo, qty: 7, precioActual: precio, precioCompra: 50, valor: valor, base: 350, pct: 0.1, cambioDia: 1, cripto: false, gfTicker: sym };
}
function payload(cambios) {
  var p = [pos('VOO', 500, 9000, 'etf'), pos('QQQ', 400, 8000, 'etf'), pos('META', 600, 7000, 'accion')];
  return Object.assign({
    total: 24000, liquidez: 100, liquidezPct: 0.1,
    cuentas: [{ nombre: 'Interactive Brokers', valor: 600, liquido: 1234 }, { nombre: 'Cuenta rara', valor: 5, liquido: 5 }],
    posiciones: p, topHoldings: p, sparks: {}, serie: [{ fecha: ahora - 86400000, valor: 990 }, { fecha: ahora, valor: 1000 }],
    actualizado: ahora, avisosSync: []
  }, cambios || {});
}
function escriturasDe(tb) { return tb.children.reduce(function (s, f) { return s + f.escrituras; }, 0); }
function rotoRender(m) { return /could not be rendered/.test(m.el('autoAviso').innerHTML); }

console.log('\n1) posiciones: la fila que no cambio no se reescribe');
var m = montar({ ga_home_modo: 'posiciones' });
ok(m.c.errores.length === 0, 'la app carga entera ' + m.c.errores.join(' | '));
m.g.currentView = 'posiciones';
m.el('view-posiciones').style.display = '';
m.g.render(payload());
ok(!rotoRender(m), 'render() termina entero');
var hold = m.el('holdingsList'), posB = m.el('posBody');
ok(hold.children.length === 3 && posB.children.length === 5, 'tres filas en el Inicio y tres mas dos rotulos en Positions');
var antesH = escriturasDe(hold), antesP = escriturasDe(posB), antesB = posB.escrituras, filaVoo = posB.children[1];
m.g.render(payload());
console.log('  medido: sondeo identico -> Inicio ' + (escriturasDe(hold) - antesH) + ', Positions ' +
  (posB.children[1] === filaVoo ? (escriturasDe(posB) - antesP) + ' (en el lugar)' : escriturasDe(posB) + ' (rehecha)'));
ok(escriturasDe(hold) === antesH, 'Inicio: un sondeo identico escribe 0 filas');
ok(posB.children[1] === filaVoo && escriturasDe(posB) === antesP && posB.escrituras === antesB, 'Positions: 0 filas y la tabla no se vacia');
// Un logo roto muta el DOM (engancharLogos): no cuenta como cambio.
hold.children[0].innerHTML = 'mutada'; posB.children[1].innerHTML = 'mutada';
m.g.render(payload());
ok(hold.children[0].innerHTML === 'mutada' && posB.children[1].innerHTML === 'mutada', 'lo que el logo le hizo a la fila no la hace reescribir');
antesH++; antesP++;
var p2 = payload(); p2.posiciones[1].precioActual = 411.5;
m.g.render(p2);
ok(escriturasDe(hold) === antesH + 1 && escriturasDe(posB) === antesP + 1, 'cambia un precio: se reescribe esa fila y ninguna otra');
ok(/411\.5/.test(hold.children[1].innerHTML) && /411\.5/.test(posB.children[2].innerHTML), 'y las dos tablas muestran el precio nuevo');
var p3 = payload(); p3.posiciones[1].precioActual = 411.5; p3.posiciones[0].cambioExt = -4; p3.posiciones[0].sesionExt = 'post';
m.g.render(p3);
ok(/post/.test(hold.children[0].innerHTML) && /post/.test(posB.children[1].innerHTML), 'el after-hours que aparece se pinta');
m.g.montosOcultos = true; m.g.render(p3);
ok(/\*\*\*\*/.test(posB.children[1].innerHTML) && !/9,000/.test(posB.children[1].innerHTML), 'el ojito tapa los valores de Positions');
m.g.montosOcultos = false; m.g.render(p3);
ok(/9,000/.test(posB.children[1].innerHTML), 'y los devuelve');
var p4 = payload(); p4.posiciones[0].valor = 1; p4.posiciones = [p4.posiciones[1], p4.posiciones[0], p4.posiciones[2]]; p4.topHoldings = p4.posiciones;
m.g.render(p4);
ok(/QQQ/.test(hold.children[0].innerHTML) && /QQQ/.test(posB.children[1].innerHTML), 'cambia el orden: se rehace');
var p5 = payload(); p5.posiciones = p5.posiciones.slice(0, 2); p5.topHoldings = p5.posiciones;
m.g.render(p5);
ok(posB.children.length === 3, 'una posicion vendida desaparece');
// Los datos nuevos llegan al detalle aunque la fila no se haya reescrito.
var p6 = payload(); p6.posiciones = p6.posiciones.slice(0, 2); p6.topHoldings = p6.posiciones; p6.posiciones[0].qty = 99;
m.g.render(p6);
posB.children[1].onclick();
ok(/<b>99<\/b>/.test(posB.children[2].querySelector('.detgrid').innerHTML), 'el detalle abre con los datos del ultimo sondeo');
var detP = posB.children[2];
m.g.render(p5);
ok(posB.children[2] === detP, 'el sondeo no cierra el detalle de Positions');
m.g.setView('posiciones');
ok(posB.children.indexOf(detP) === -1, 'volver a entrar a Positions lo cierra, como siempre');

console.log('\n2) Banking, formularios y la tabla escondida del Inicio');
m = montar();
m.g.render(payload());
var lc = m.el('cashList');
var e0 = lc.escrituras, f0 = m.espias.form, s0 = m.espias.symbols;
m.g.render(payload()); m.g.render(payload());
console.log('  medido: 2 sondeos identicos -> cashList ' + (lc.escrituras - e0) + ', buildCashForm ' + (m.espias.form - f0) +
  ', actualizarSymbols ' + (m.espias.symbols - s0) + ', renderHoldings ' + m.espias.holdings);
ok(lc.escrituras === e0, 'cashList no se vacia');
ok(m.espias.form === f0 && m.espias.symbols === s0, 'ni se rehacen los selectores');
ok(m.espias.holdings === 0, 'con Indices elegida, la tabla de Positions no se arma');
var q = payload(); q.cuentas[0].liquido = 4321;
m.g.render(q);
ok(/4,321/.test(lc.children[0].innerHTML) && lc.children.length === 2, 'cambia el efectivo: Banking lo muestra');
ok(typeof lc.children[0].onclick === 'function', 'y la fila sigue abriendo su cuenta');
ok(m.espias.form === f0, 'el efectivo no rehace el selector de cuentas');
m.g.montosOcultos = true; m.g.render(q);
ok(/\*\*\*\*/.test(lc.children[0].innerHTML) && !/4,321/.test(lc.children[0].innerHTML), 'el ojito tapa Banking');
m.g.montosOcultos = false; m.g.render(q);
ok(/4,321/.test(lc.children[0].innerHTML), 'y lo destapa');
var q2 = payload(); q2.cuentas.push({ nombre: 'Nueva', valor: 1, liquido: 1 }); q2.posiciones.push(pos('NVDA', 10, 10, 'accion'));
m.g.render(q2);
ok(m.espias.form === f0 + 1 && m.espias.symbols === s0 + 1 && lc.children.length === 3, 'una cuenta y un simbolo nuevos si los rehacen');
m.g.setHomeModo('posiciones');
ok(m.espias.holdings === 1 && m.el('holdingsList').children.length === 4, 'al tocar Positions aparece con lo ultimo (NVDA incluida)');
m.g.setHomeModo('indices'); m.g.setHomeModo('posiciones');
ok(m.espias.holdings === 1, 'ir y volver sin datos nuevos no la rehace');
m.g.render(q2);
ok(m.espias.holdings === 2, 'y con Positions elegida cada sondeo la actualiza');

console.log('\n3) los indices, solo con el Inicio a la vista');
m = montar();
m.g.render(payload());
ok(m.cuantos('getIndices') === 1, 'en el Inicio se piden');
m.ultimo('getIndices').ok({ ok: true, cuando: ahora, indices: [{ symbol: 'SPX', nombre: 'S&P', precio: 1, cambio: 1, cambioPct: 1, serie: [1, 2] }] });
m.g.setView('diseno');
for (var i = 0; i < 5; i++) { ahora += 61000; m.g.render(payload()); m.ultimo('getIndices').ok({ ok: false }); }
console.log('  medido: 5 minutos en otra pantalla -> ' + (m.cuantos('getIndices') - 1) + ' pedidos');
ok(m.cuantos('getIndices') === 1, 'en otra pantalla, ninguno');
m.g.setView('inicio');
ok(m.cuantos('getIndices') === 2, 'al volver, viejos, se piden');
m.ultimo('getIndices').ok({ ok: false });
m.g.setView('diseno'); m.g.setView('inicio');
ok(m.cuantos('getIndices') === 2, 'volver antes del minuto no repite');

console.log('\n4) los aportes: la copia de menos de 30 min alcanza');
var APO = { ok: true, anio: 2026, desde: '2026-02-01', aportes: 5000, retiros: 0, neto: 5000, lista: [{ fecha: '2026-03-10', grupo: 300, total: 500 }] };
function conCopia(min, extra) { return montar({ ga_cache_apo: JSON.stringify(Object.assign({ t: ahora - min * 60000, data: APO }, extra || {})) }); }
function abrir(m) { m.g.render(payload()); m.correrTimers(1500); return m.cuantos('getAportes'); }
m = conCopia(10);
var n10 = abrir(m);
console.log('  medido: apertura con copia de 10 min -> ' + n10 + ' pedidos');
ok(n10 === 0, 'con copia de 10 min no se pide');
ok(/5,000/.test(m.el('apoBody').innerHTML) && m.g.apoCargado === true && m.g.aportesRecibidos === true, 'pero se pinta y se usa');
ok(abrir(conCopia(31)) === 1, 'con 31 min, si');
ok(abrir(conCopia(-5)) === 1, 'una copia con fecha del futuro no vale');
ok(abrir(montar()) === 1, 'sin copia, si');
ok(abrir(conCopia(1, { viejo: true })) === 1, 'una copia marcada vieja (se cerro la app tras un deposito), si');
m = conCopia(10); abrir(m);
m.g.cargarAportes(true);
ok(m.cuantos('getAportes') === 1, 'forzar pide siempre');
// Una accion de Guzman: el loadData() que la cierra y la respuesta del Worker.
function trasAccion(m, hacer) {
  var base = m.cuantos('getAportes');
  hacer();
  m.ultimo('getPortfolioData').ok(payload({ liquidez: 100 + Math.floor(ahora % 7) }));
  m.correrTimers(1500);
  return m.cuantos('getAportes') - base;
}
m = conCopia(10); abrir(m);
ok(trasAccion(m, function () {
  m.g.loadData();   // lo que llaman el deposito, la operacion y el Sync al terminar (config.js, trade.js, sincronizar.js)
}) === 1, 'tras registrar algo se piden aunque la copia sea fresca');
ok(JSON.parse(m.g.localStorage.getItem('ga_cache_apo')).viejo === true, 'la copia queda marcada hasta que llegue la buena');
m.ultimo('getAportes').ok(Object.assign({}, APO, { aportes: 7777 }));
ok(/7,777/.test(m.el('apoBody').innerHTML) && !JSON.parse(m.g.localStorage.getItem('ga_cache_apo')).viejo, 'y la buena se pinta y limpia la marca');
ok(trasAccion(m, function () { m.g.loadData(true); }) === 0, 'el sondeo automatico no los pide');
m = conCopia(10); abrir(m);
m.g.loadData(true); m.ultimo('getPortfolioData').ok(payload({ serie: null }));
m.g.loadData(); m.ultimo('getPortfolioData').ok(payload({ serie: null }));   // Sync sin cambios: misma huella
m.correrTimers(1500);
ok(m.cuantos('getAportes') === 1, 'un Sync sin cambios tambien los pide');
// Que los que registran terminen de verdad en loadData() sin argumento.
var fs = require('fs'), path = require('path'), ruta = require('./_ruta');
['config.js', 'trade.js', 'sincronizar.js'].forEach(function (f) {
  var s = fs.readFileSync(path.join(ruta.RUTA, 'js', f), 'utf8');
  ok(/loadData\(\);/.test(s) && !/loadData\(true\)/.test(s), f + ' llama a loadData() como accion de Guzman');
});

console.log('\n5) el estado de los brokers al entrar');
[['ibkr', 'estadoIBKR', { configurada: true, triggerDiario: true }], ['cs', 'estadoCS', { configurada: true, conectada: true, cuentas: ['A'] }]].forEach(function (b) {
  var v = b[0], fn = b[1], st = b[2];
  m = montar();
  m.g.setView(v); m.ultimo(fn).ok(st);
  m.g.setView('diseno'); m.g.setView(v); m.g.setView('diseno'); m.g.setView(v);
  console.log('  medido: 3 entradas a ' + v + ' -> ' + m.cuantos(fn) + ' pedidos');
  ok(m.cuantos(fn) === 1, v + ': tres entradas seguidas, un pedido');
  ok(/Connected to/.test(m.el(v + 'EstadoTxt').innerHTML), v + ': y sigue diciendo conectado');
  ahora += 61000; m.g.setView('diseno'); m.g.setView(v);
  ok(m.cuantos(fn) === 2, v + ': pasado el minuto, pide');
  m.ultimo(fn).ok(st);
  m.g.loadData(); m.g.setView('diseno'); m.g.setView(v);
  ok(m.cuantos(fn) === 3, v + ': despues de un Sync, pide');
  m.ultimo(fn).mal(new Error('x')); m.g.setView('diseno'); m.g.setView(v);
  ok(m.cuantos(fn) === 4, v + ': si fallo, pide');
  m.ultimo(fn).ok({ configurada: v === 'cs', conectada: false }); m.g.setView('diseno'); m.g.setView(v);
  ok(m.cuantos(fn) === 5, v + ': sin conectar (el portal se autoriza en otra pestana), pide');
});

console.log('\n6) el ojito repinta el detalle desplegado');
m = montar({ ga_home_modo: 'posiciones' });
[['Inicio', 'holdingsList', 0], ['Positions', 'posBody', 1]].forEach(function (d) {
  m = montar({ ga_home_modo: 'posiciones' });
  if (d[0] === 'Positions') m.el('view-posiciones').style.display = '';
  m.g.render(payload());
  var tb = m.el(d[1]);
  tb.children[d[2]].onclick();
  var det = tb.children[d[2] + 1];
  var td = det.children[0], tv = td.querySelector('.tvwrap'), w = td.escrituras;
  function texto() { return det.querySelector('.detres').innerHTML + det.querySelector('.detgrid').innerHTML; }
  ok(/USD/.test(texto()) && /<b>7<\/b>/.test(texto()), d[0] + ': abierto, con los montos a la vista');
  ojo(m);
  ok(!/USD/.test(texto()) && !/<b>7<\/b>/.test(texto()) && (texto().match(/\*\*\*\*/g) || []).length >= 3, d[0] + ': al ocultar, Result, Quantity y Cost basis tapados');
  ok(tb.children[d[2] + 1] === det && td.escrituras === w && td.querySelector('.tvwrap') === tv, d[0] + ': sin cerrarlo ni recargar la grafica');
  ojo(m);
  ok(/USD/.test(texto()) && /<b>7<\/b>/.test(texto()), d[0] + ': al mostrar, vuelven');
});
// El onclick del ojito quedo en el elemento del arranque: se vuelve a cargar
// arranque.js con el DOM que recuerda para tener el de verdad.
function ojo(m) {
  var src = fs.readFileSync(path.join(ruta.RUTA, 'js', 'arranque.js'), 'utf8');
  var i = src.indexOf("document.getElementById('eyeBtn').onclick");
  var f = src.indexOf('\n};', i) + 3;
  require('vm').runInContext(src.slice(i, f), m.g);
  m.el('eyeBtn').onclick();
}

console.log('\n7) una respuesta tardia de indicadores no pisa a otro simbolo');
function ficha(s) { return { ok: true, indicadores: [{ nombre: 'PE de ' + s, valor: '1' }] }; }
m = montar();
var caja = nodo(); caja.parentNode = nodo();
m.g.cargarFundamentales('AAA', caja); m.g.cargarFundamentales('BBB', caja);
var pA = m.pedidos.filter(function (p) { return p.fn === 'getFundamentales' && p.arg.symbol === 'AAA'; })[0];
m.ultimo('getFundamentales').ok(ficha('BBB'));
pA.ok(ficha('AAA'));
ok(/PE de BBB/.test(caja.innerHTML), 'con BBB elegido, la de AAA no se pinta');
m.g.cargarFundamentales('AAA', caja);
ok(/PE de AAA/.test(caja.innerHTML) && m.cuantos('getFundamentales') === 2, 'pero quedo guardada: al elegir AAA sale sin pedir');
m.g.cargarFundamentales('CCC', caja);
m.g.cargarFundamentales('AAA', caja);   // del cache: retorno temprano, tambien reclama la caja
m.ultimo('getFundamentales').ok(ficha('CCC'));
ok(/PE de AAA/.test(caja.innerHTML), 'el elegido que sale del cache tambien gana');
m.g.cargarFundamentales('DDD', caja);
m.g.cargarFundamentales('BBB', caja);
m.ultimo('getFundamentales').mal(new Error('sin red'));
ok(/PE de BBB/.test(caja.innerHTML), 'un error tardio tampoco pisa');
m.g.cargarFundamentales('EEE', caja);
m.ultimo('getFundamentales').ok(ficha('EEE'));
ok(/PE de EEE/.test(caja.innerHTML), 'y la respuesta del elegido si se pinta');
m.g.cargarFundamentales('FFF', caja);
m.ultimo('getFundamentales').mal(new Error('sin red'));
ok(!/PE de/.test(caja.innerHTML) && /detfund-cargando/.test(caja.innerHTML), 'igual que su error');

console.log('\n' + asserts + ' asserts, ' + fallos + ' fallas');
process.exit(fallos ? 1 : 0);
