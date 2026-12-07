// Los arreglos de la auditoria del 7/12/2026 (carril de index.html, el CSS
// comun, config.js, gagraf.js, rendimiento.js y trade.js).
//
//  A) el <head> adelanta la conexion con el Worker y la fuente
//  B) las dos pestañas del Inicio (Indices / Positions): la misma area de toque
//  C) escritorio angosto: la columna derecha del Inicio sin mini-grafico
//  D) "Log one manually" se lleva arriba al abrirse
//  E) las filas de Allocation, 44 px
//  F) el precio de un trade, con separador de miles
//  G) salir de Terminal devuelve el dorado
//  H) los graficos no se redibujan en cada 'resize' ni escondidos
//  I) ranPp ya no esta; .rendpp si
//  J) el "(post +1.2%)" del Inicio baja de renglon
//
// ALCANCE: no hay navegador. Lo que es logica (D, F, G, H) se EJECUTA con un
// DOM de mentira; lo que es CSS se lee con el parser de reglas de los arneses
// vecinos (test-toque-y-campos.js) y se hace la cuenta. Que en la pantalla
// quede bien lo mide despues el verificador.
var fs = require('fs');
var path = require('path');
var ruta = require('./_ruta');

var asserts = 0, fallos = 0;
function ok(cond, msg) {
  asserts++;
  if (!cond) { fallos++; console.log('  FALLA: ' + msg); }
  else console.log('  ok   ' + msg);
}
function leer(rel) { return fs.readFileSync(path.join(ruta.RUTA, rel), 'utf8'); }

var crudo = fs.readFileSync(ruta.INDEX, 'utf8');
var sinComentarios = crudo.replace(/<!--[\s\S]*?-->/g, '');
var cssCrudo = leer('css/estilos.css');
var css = cssCrudo.replace(/\/\*[\s\S]*?\*\//g, '');
var todo = ruta.leerIndex();
var nucleo = leer('js/nucleo.js');

// El parser chico de los vecinos: reglas {sel, decl, media}. `media` es la
// lista de @media que envuelven a la regla, de afuera hacia adentro.
function reglas(txt, medias) {
  var out = [], i = 0;
  medias = medias || [];
  while (i < txt.length) {
    var a = txt.indexOf('{', i);
    if (a < 0) break;
    var sel = txt.slice(i, a).trim();
    if (/^@/.test(sel)) {
      var prof = 1, j = a + 1;
      while (j < txt.length && prof) { if (txt[j] === '{') prof++; else if (txt[j] === '}') prof--; j++; }
      if (/^@media/.test(sel)) out = out.concat(reglas(txt.slice(a + 1, j - 1), medias.concat([sel.replace(/\s+/g, ' ')])));
      i = j;
      continue;
    }
    var b = txt.indexOf('}', a);
    out.push({ sel: sel.replace(/\s+/g, ' '), decl: txt.slice(a + 1, b), medias: medias });
    i = b + 1;
  }
  return out;
}
var R = reglas(css);
function decl(regla, prop) {
  var m = regla.decl.match(new RegExp('(?:^|;)\\s*' + prop + '\\s*:\\s*([^;]+)'));
  return m ? m[1].trim() : null;
}
function px(v) { var m = String(v || '').match(/^(-?\d+(?:\.\d+)?)px$/); return m ? Number(m[1]) : null; }
function conSelector(sel) {
  return R.filter(function (r) { return r.sel.split(',').some(function (s) { return s.trim() === sel; }); });
}
// El ultimo valor declarado FUERA de todo @media (lo que rige en el telefono).
function valor(sel, prop) {
  var v = null;
  conSelector(sel).forEach(function (r) { if (r.medias.length) return; var d = decl(r, prop); if (d !== null) v = d; });
  return v;
}

// ---------------------------------------------------------------------------
console.log('\nA) el <head> adelanta la conexion con el Worker y la fuente');
var head = sinComentarios.slice(0, sinComentarios.indexOf('</head>'));
function links(rel) {
  return (head.match(/<link\b[^>]*>/g) || []).filter(function (l) { return new RegExp('\\brel="' + rel + '"').test(l); });
}
function attr(tag, nombre) { var m = tag.match(new RegExp('\\b' + nombre + '="([^"]*)"')); return m ? m[1] : null; }
var apiUrl = (nucleo.match(/^\s*var API_URL = '([^']+)'/m) || [])[1] || '';
var origenApi = apiUrl ? new URL(apiUrl).origin : '';
var pre = links('preconnect');
ok(pre.length === 1 && attr(pre[0], 'href') === origenApi && origenApi !== '',
  'un preconnect, al MISMO origen que API_URL de nucleo.js (' + origenApi + '): ' + (pre[0] || 'no esta'));
// El fetch de apiCall no manda credenciales (ni cookies ni `credentials`), asi
// que su conexion es la "anonima": sin crossorigin el navegador abriria otra.
var apiCall = (nucleo.match(/function apiCall\(fn, args\) \{[\s\S]*?\n\}/) || [''])[0];
ok(apiCall !== '' && /fetch\(API_URL, opciones\)/.test(apiCall) && !/credentials\s*:/.test(apiCall),
  'el pedido de la API va sin credenciales (si algun dia las lleva, el preconnect pierde el crossorigin)');
ok(pre.length === 1 && /\scrossorigin(\s|>|=)/.test(pre[0]), 'y por eso el preconnect lleva crossorigin');
var carga = links('preload');
ok(carga.length === 1 && attr(carga[0], 'as') === 'font' && attr(carga[0], 'type') === 'font/woff2' && /\scrossorigin(\s|>|=)/.test(carga[0]),
  'un preload de fuente, woff2 y con crossorigin (sin el, se baja dos veces): ' + (carga[0] || 'no esta'));
// La ruta se deriva del @font-face real: el del CSS resuelve contra css/, el
// del <head> contra la raiz, y los dos tienen que caer en el mismo archivo.
var faceManrope = (css.replace(/\n/g, ' ').match(/@font-face\s*\{[^}]*'Manrope'[^}]*\}/) || [''])[0];
var urlCss = (faceManrope.match(/url\(['"]([^'"]+)['"]\)/) || [])[1] || '';
var archivoCss = urlCss ? path.resolve(path.join(ruta.RUTA, 'css'), urlCss) : '';
var archivoHead = carga.length ? path.resolve(ruta.RUTA, attr(carga[0], 'href') || 'x') : '';
ok(archivoCss !== '' && archivoHead === archivoCss && fs.existsSync(archivoHead),
  'el preload apunta al archivo del @font-face de Manrope, y existe (' + path.relative(ruta.RUTA, archivoHead || '.') + ')');
var iHoja = head.indexOf('<link rel="stylesheet"');
ok(pre.length === 1 && carga.length === 1 && iHoja > 0 && head.indexOf(pre[0]) < iHoja && head.indexOf(carga[0]) < iHoja,
  'los dos van ANTES de la hoja de estilos (despues ya no adelantan nada)');
var csp = (crudo.match(/http-equiv="Content-Security-Policy"[^>]*content="([^"]*)"/) || [])[1] || '';
ok(/font-src[^;]*'self'/.test(csp) && csp.indexOf(origenApi) !== -1 && /connect-src[^;]*workers\.dev/.test(csp),
  'y la politica de contenido los deja: font-src propio y el Worker en connect-src');

// ---------------------------------------------------------------------------
console.log('\nB) Indices / Positions: la misma area de toque, y la apagada se lee');
var tabs = (crudo.match(/<h2 id="(idxTitulo|posTitulo)"[^>]*>/g) || []);
ok(tabs.length === 2 && tabs.every(function (t) { return /class="[^"]*\bhm-tab\b/.test(t); }), 'las dos pestañas llevan .hm-tab');
ok(valor('.hm-tab', 'position') === 'relative', 'la pestaña es el ancla de su capa (position: relative)');
ok(valor('.hm-tab::after', 'content') !== null && valor('.hm-tab::after', 'position') === 'absolute', 'la capa es de .hm-tab, no de una sola de las dos');
// 15 px mide el titulo (test-toque-y-campos.js, medido a 393 px).
var ALTO_TITULO = 15;
function lado(sel, l) { var v = px(valor(sel, l)); return v === null ? null : -v; }
var altoTab = ALTO_TITULO + (lado('.hm-tab::after', 'top') || 0) + (lado('.hm-tab::after', 'bottom') || 0);
ok(altoTab >= 44, 'la capa llega a ' + altoTab + ' px de alto (el titulo sigue en ' + ALTO_TITULO + ')');
// Las dos IGUALES: la regla vieja de #posTitulo (un id le gana a la clase) no
// puede darle a Positions otra capa que a Indices.
['top', 'bottom', 'left', 'right'].forEach(function (l) {
  var deId = valor('#posTitulo::after', l);
  ok(deId === null || deId === valor('.hm-tab::after', l), 'Positions no tiene otro "' + l + '" que Indices (' + (deId === null ? 'hereda el de la clase' : deId) + ')');
});
var hueco = px(valor('.homemodo', 'gap'));
var crece = (lado('.hm-tab::after', 'right') || 0) + (lado('.hm-tab::after', 'left') || 0);
ok(hueco !== null && crece > 0 && crece <= hueco, 'a lo ancho crece ' + crece + ' px entre las dos y el hueco es de ' + hueco + ': se tocan sin pisarse');
ok(valor('.hm-tab', 'padding') === null && valor('.hm-tab', 'margin') === null, 'sin relleno ni margen: el maquetado visible no se mueve');
var apagada = Number(valor('.hm-tab', 'opacity'));
ok(apagada >= .7 && apagada < 1, 'la pestaña no elegida va a ' + apagada + ' (con .45 el contraste era 1,88:1)');
ok(Number(valor('.hm-tab.hm-activa', 'opacity')) === 1, 'y la elegida, entera: se siguen distinguiendo');

// ---------------------------------------------------------------------------
console.log('\nC) escritorio angosto: la columna derecha del Inicio sin mini-grafico');
var ESC = '@media (min-width: 1100px)';
ok(css.split(ESC).length === 2, 'sigue habiendo UN solo bloque de escritorio en el CSS');
var SEL_SPARK = '#view-inicio > .grid2 > .card + .card .col-spark';
var ocultan = conSelector(SEL_SPARK).filter(function (r) { return decl(r, 'display') === 'none'; });
ok(ocultan.length === 1, 'hay una regla que esconde el mini-grafico de esa columna (' + ocultan.length + ')');
var m = ocultan[0] ? ocultan[0].medias : [];
ok(m.length === 2 && m[0] === ESC, 'vive DENTRO del bloque de escritorio: ' + m.join(' > '));
var tope = Number(((m[1] || '').match(/^@media \(max-width: (\d+)px\)$/) || [])[1]);
// A 1280 se montaba, a 1440 quedaba al ras: el corte va por encima de 1440.
ok(tope >= 1440 && tope < 1920, 'y solo por debajo de ' + (tope + 1) + ' px: a 1280 y 1440 no se dibuja, a 1920 si');
ok(!R.some(function (r) { return !r.medias.length && /\.col-spark/.test(r.sel) && decl(r, 'display') === 'none'; }),
  'el telefono no se entera: fuera del bloque nadie esconde .col-spark');
// El selector tiene que agarrar la tarjeta de verdad: la SEGUNDA .card de
// .grid2 es la de Indices / Positions, y sus dos tablas marcan la celda.
var grid = crudo.slice(crudo.indexOf('<div class="grid2">'), crudo.indexOf('id="macroCard"'));
var segunda = grid.slice(grid.indexOf('\n<div class="card">', grid.indexOf('<div class="card">') + 1));
ok((grid.match(/\n<div class="card">/g) || []).length === 2 && /id="idxList"/.test(segunda) && /id="holdingsList"/.test(segunda),
  'la segunda tarjeta de .grid2 es la de Indices / Positions');
ok((segunda.match(/<th class="col-spark">/g) || []).length === 2, 'sus dos encabezados llevan .col-spark');
var tablero = leer('js/tablero.js');
ok(/'<td class="col-spark">' \+ sparkDe\(h\)/.test(tablero) && /'<td class="col-spark">' \+ sparkSvg\(x\.serie\)/.test(tablero),
  'y las filas que arma tablero.js tambien (posiciones e indices)');

// ---------------------------------------------------------------------------
console.log('\nD) "Log one manually" se lleva arriba al abrirse');
function elementoFalso(id) {
  var el = {
    id: id, style: {}, options: [], className: '', textContent: '', innerHTML: '', value: '', open: false,
    _oyentes: {}, _scrolls: [],
    appendChild: function () {},
    addEventListener: function (tipo, fn) { (this._oyentes[tipo] = this._oyentes[tipo] || []).push(fn); },
    disparar: function (tipo) { var self = this; (this._oyentes[tipo] || []).forEach(function (fn) { fn.call(self, { type: tipo, target: self }); }); },
    scrollIntoView: function (o) { this._scrolls.push(o); }
  };
  return el;
}
(function () {
  var codigo = ruta.bloque(todo, '// ---------- Trade ----------', '// ---------- Operaciones (compras y ventas) ----------');
  var elems = {};
  var doc = {
    getElementById: function (id) { return elems[id] || (elems[id] = elementoFalso(id)); },
    createElement: function () { return { value: '', textContent: '' }; }
  };
  var nombres = ['document', 'ACCOUNTS', 'nombrePlataforma', 'esc', 'lastData', 'loadData', 'cargarOperaciones', 'avisoFlotante', 'google', 'mask', 'fmt'];
  var vals = [doc, [], String, String, null, function () {}, function () {}, function () {}, {}, String, String];
  new Function(nombres.join(','), codigo).apply(null, vals);
  var det = doc.getElementById('tManual');
  ok((det._oyentes.toggle || []).length === 1, 'el <details> tiene su oyente de toggle, puesto desde trade.js');
  det.open = true; det.disparar('toggle');
  ok(det._scrolls.length === 1, 'al ABRIR se desplaza hasta el formulario');
  ok(det._scrolls[0] && det._scrolls[0].block === 'start' && det._scrolls[0].behavior === 'smooth', 'arriba de la pantalla y suave');
  det.open = false; det.disparar('toggle');
  ok(det._scrolls.length === 1, 'al CERRAR (a mano o despues de registrar) no se mueve nada');
  var sinScroll = elementoFalso('x'); sinScroll.scrollIntoView = undefined; sinScroll.open = true;
  var tiro = false;
  try { det._oyentes.toggle[0].call(sinScroll); } catch (e) { tiro = true; }
  ok(!tiro, 'y un navegador sin scrollIntoView no rompe');
  var etiqueta = (crudo.match(/<details[^>]*id="tManual"[^>]*>/) || [''])[0];
  ok(etiqueta !== '' && !/\son\w+=/.test(etiqueta), 'sin handler en linea en el HTML (la politica de contenido no lo dejaria correr)');
})();

// ---------------------------------------------------------------------------
console.log('\nE) las filas de Allocation, 44 px');
ok(px(valor('.pierow', 'min-height')) >= 44, 'cada fila de la leyenda mide al menos 44 px: ' + valor('.pierow', 'min-height'));
ok(valor('.pierow', 'box-sizing') === 'border-box', 'contando su relleno (border-box): son 44, no 44 + 16');
ok(valor('.pierow', 'align-items') === 'center', 'y el contenido queda centrado en ese alto');

// ---------------------------------------------------------------------------
console.log('\nF) el precio de un trade, con separador de miles');
(function () {
  var codigo = ruta.bloque(todo, '// ---------- Operaciones (compras y ventas) ----------', '// ---------- Noticias ----------');
  // El fmtNum DE VERDAD, tal como esta en nucleo.js (no se toca).
  var fmtNumSrc = (nucleo.match(/function fmtNum\(n\) \{[\s\S]*?\n\}/) || [''])[0];
  ok(/toLocaleString\('en-US'\)/.test(fmtNumSrc), 'encuentro fmtNum en nucleo.js');
  var elems = {};
  function el(id) {
    if (elems[id]) return elems[id];
    var e = { id: id, style: {}, className: '', hijos: [], _html: '', appendChild: function (o) { this.hijos.push(o); }, removeAttribute: function () {}, setAttribute: function () {} };
    Object.defineProperty(e, 'innerHTML', { get: function () { return this._html; }, set: function (v) { this._html = v; this.hijos = []; } });
    return (elems[id] = e);
  }
  var n = 0;
  var doc = {
    getElementById: el,
    createElement: function () { return el('nuevo' + (n++)); },
    querySelector: function () { return { textContent: '' }; },
    querySelectorAll: function () { return []; }
  };
  var nombres = ['document', 'esc', 'mask', 'fmt', 'nombrePlataforma', 'msgBackend', 'opsCargadas', 'cargarConCache', 'google'];
  var vals = [doc, String, String, function (x) { return 'USD ' + Math.round(Number(x) || 0).toLocaleString('en-US'); }, String, function () { return ''; }, false, function () {}, {}];
  var api = new Function(nombres.join(','), fmtNumSrc + '\n' + codigo + '\nopsRango = "todo"; return { render: renderOperaciones, precio: opsPrecio };').apply(null, vals);
  var hoy = new Date().toISOString().slice(0, 10);
  api.render({ ok: true, operaciones: [
    { fecha: hoy, cuenta: 'Binance', symbol: 'BTC', tipo: 'compra', qty: 0.01, precio: 98450.5, monto: 984.5, origen: 'broker' },
    { fecha: hoy, cuenta: 'Charles Schwab', symbol: 'VOO', tipo: 'compra', qty: 2, precio: 500, monto: 1000, origen: 'broker' }
  ] });
  var filas = el('opsBody').hijos.map(function (h) { return h.innerHTML; }).join(' ');
  ok(/<span class="txmeta">at 98,450\.5<\/span>/.test(filas), 'la fila dice "at 98,450.5", no "at 98450.5"');
  ok(/<span class="txmeta">at 500<\/span>/.test(filas), 'y un precio sin miles sigue igual ("at 500")');
  ok(api.precio('98450.5') === '98,450.5', 'si el backend lo manda como texto, tambien lleva la coma');
  ok(api.precio(1763.757) === '1,763.76', 'dos decimales, como el resto de los precios de la app');
  ok(api.precio(0.0000123) === String(0.0000123) && api.precio(0.4567) === '0.4567', 'debajo de 1 no se redondea: una moneda de centavos no se lee "0"');
  ok(api.precio(null) === '—' && api.precio('') === '—', 'sin precio, la raya de siempre');
})();

// ---------------------------------------------------------------------------
console.log('\nG) salir de Terminal devuelve el dorado');
var codigoDiseno = ruta.bloque(todo,
  '// ---------- Configuración (diseño): tema, acento y tonalidad ----------',
  '// ---------- Configuración: plataformas ----------');
function montarDiseno(attrsIniciales, guardadoInicial) {
  var attrs = attrsIniciales || {};
  var guardado = guardadoInicial || {};
  function boton() { return { classList: { toggle: function () {} }, setAttribute: function () {}, getAttribute: function () { return ''; } }; }
  var document = {
    documentElement: {
      getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
      setAttribute: function (k, v) { attrs[k] = v; },
      removeAttribute: function (k) { delete attrs[k]; },
      classList: { toggle: function () {}, contains: function () { return false; } }
    },
    querySelectorAll: function () { return []; },
    getElementById: function () { return boton(); }
  };
  var localStorage = {
    setItem: function (k, v) { guardado[k] = String(v); },
    removeItem: function (k) { delete guardado[k]; },
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(guardado, k) ? guardado[k] : null; }
  };
  var api = new Function('document', 'localStorage', 'lastData', 'lastAcc', 'lastAccData', 'render', 'renderAccount', 'esTemaClaro',
    codigoDiseno + '\nreturn { setFondo: setFondo, setPaleta: setPaleta };')(
    document, localStorage, null, null, null, function () {}, function () {}, function () { return false; });
  return { api: api, attrs: attrs, guardado: guardado };
}
var g = montarDiseno();
g.api.setFondo('terminal');
ok(g.attrs['data-paleta'] === 'oceano', 'entrar a Terminal desde el dorado pasa al azul (como siempre)');
g.api.setFondo('grafito');
ok(!g.attrs['data-paleta'] && !('ga_paleta' in g.guardado), 'salir a otra tonalidad devuelve el dorado: ni el atributo ni ga_paleta quedan en azul');
ok(g.attrs['data-fondo'] === 'grafito' && g.guardado.ga_fondo === 'grafito', 'y la tonalidad elegida queda puesta');
var claves = Object.keys(g.guardado).sort().join(',');
ok(claves === 'ga_fondo', 'sin restos en localStorage despues de la vuelta (' + claves + ')');
g = montarDiseno();
g.api.setFondo('terminal'); g.api.setFondo('');
ok(!g.attrs['data-paleta'] && !g.attrs['data-fondo'], 'volver al Marino tambien lo devuelve');
// Lo que Guzman elige a mano no se toca.
g = montarDiseno();
g.api.setFondo('terminal'); g.api.setPaleta('violeta'); g.api.setFondo('nord');
ok(g.attrs['data-paleta'] === 'violeta' && g.guardado.ga_paleta === 'violeta', 'si en Terminal eligio otro acento, al salir se queda con ese');
g = montarDiseno();
g.api.setFondo('terminal'); g.api.setPaleta('oceano'); g.api.setFondo('nord');
ok(g.attrs['data-paleta'] === 'oceano', 'si eligio EL AZUL a mano estando en Terminal, tambien es suyo y se queda');
g = montarDiseno();
g.api.setFondo('terminal'); g.api.setPaleta(''); g.api.setFondo('nord'); g.api.setPaleta('oceano'); g.api.setFondo('terminal'); g.api.setFondo('');
ok(g.attrs['data-paleta'] === 'oceano', 'un azul elegido fuera de Terminal sobrevive a entrar y salir');
g = montarDiseno({ 'data-paleta': 'esmeralda' });
g.api.setFondo('terminal'); g.api.setFondo('');
ok(g.attrs['data-paleta'] === 'esmeralda', 'un acento que ya estaba antes de Terminal sigue despues');
// Entre una cosa y la otra la app se cierra: tiene que acordarse.
g = montarDiseno();
g.api.setFondo('terminal');
var otroDia = montarDiseno({ 'data-fondo': g.guardado.ga_fondo, 'data-paleta': g.guardado.ga_paleta }, JSON.parse(JSON.stringify(g.guardado)));
otroDia.api.setFondo('terminal');
otroDia.api.setFondo('bosque');
ok(!otroDia.attrs['data-paleta'] && !('ga_paleta' in otroDia.guardado), 'cerrando y abriendo la app en el medio (y tocando Terminal de nuevo), el dorado igual vuelve');
// Quien ya esta hoy en Terminal con el azul, sin la marca: no se adivina.
var deAntes = montarDiseno({ 'data-fondo': 'terminal', 'data-paleta': 'oceano' }, { ga_fondo: 'terminal', ga_paleta: 'oceano' });
deAntes.api.setFondo('');
ok(deAntes.attrs['data-paleta'] === 'oceano', 'sin la marca (un azul que no se sabe quien puso) no se toca');
// La marca es una preferencia, no un cache con datos: no va en GA_CACHES, y
// las claves que nucleo.js lee al arrancar siguen guardando un valor limpio.
var marca = (codigoDiseno.match(/var PALETA_AUTO_KEY = '([^']+)'/) || [])[1] || '';
var listaCaches = (leer('js/paneles.js').match(/var GA_CACHES = \[[\s\S]*?\];/) || [''])[0];
ok(marca !== '' && marca.indexOf('ga_cache') !== 0 && listaCaches.indexOf("'" + marca + "'") === -1, 'la marca (' + marca + ') es una preferencia: ni se llama ga_cache_* ni entra en GA_CACHES');
g = montarDiseno();
g.api.setFondo('terminal');
ok(g.guardado.ga_paleta === 'oceano' && g.guardado.ga_fondo === 'terminal', 'ga_paleta y ga_fondo guardan el valor pelado (nucleo.js los pone tal cual en el atributo)');

// ---------------------------------------------------------------------------
console.log('\nH) los graficos no se redibujan en cada resize, ni escondidos');
function montarGrafico(opc) {
  opc = opc || {};
  var dibujos = { n: 0 };
  var ctx2d = {
    save: function () {}, restore: function () {}, setTransform: function () {},
    clearRect: function () {}, beginPath: function () {}, closePath: function () {}, moveTo: function () {}, lineTo: function () {},
    quadraticCurveTo: function () {}, arc: function () {}, stroke: function () {}, fill: function () {}, fillRect: function () {},
    fillText: function () {}, measureText: function (t) { return { width: String(t).length * 6 }; }, setLineDash: function () {}
  };
  var caja = { width: 300, height: 150 };
  var cv = {
    width: 0, height: 0, style: {}, offsetParent: {},
    // Cada dibujo completo pide el contexto UNA vez (_dibujar): es el contador.
    getContext: function () { dibujos.n++; return ctx2d; },
    addEventListener: function () {}, removeEventListener: function () {},
    getBoundingClientRect: function () { return { left: 0, top: 0, width: caja.width, height: caja.height }; },
    parentNode: { getBoundingClientRect: function () { return { width: caja.width, height: caja.height }; } }
  };
  var oyentes = {}, cuadros = [], vigias = [];
  var win = {
    devicePixelRatio: 2, Chart: null,
    addEventListener: function (t, fn) { oyentes[t] = fn; },
    removeEventListener: function (t, fn) { if (oyentes[t] === fn) delete oyentes[t]; }
  };
  if (!opc.sinRaf) {
    win.requestAnimationFrame = function (fn) { cuadros.push(fn); return cuadros.length; };
    win.cancelAnimationFrame = function (id) { cuadros[id - 1] = null; };
  }
  if (!opc.sinObservador) {
    win.IntersectionObserver = function (cb) { this.cb = cb; this.mira = []; this.vivo = true; vigias.push(this); };
    win.IntersectionObserver.prototype.observe = function (e) { this.mira.push(e); };
    win.IntersectionObserver.prototype.disconnect = function () { this.vivo = false; this.mira = []; };
  }
  var Chart = new Function('window', leer('js/gagraf.js') + '\nreturn window.Chart;')(win);
  var chart = new Chart(cv, { type: 'line', data: { datasets: [{ data: [{ x: 1, y: 1 }, { x: 2, y: 3 }], borderColor: '#d4af37' }] }, options: { scales: { x: {}, y: {} } } });
  var base = dibujos.n;
  return {
    chart: chart, cv: cv, caja: caja, vigias: vigias,
    dibujos: function () { return dibujos.n - base; },
    resize: function () { if (oyentes.resize) oyentes.resize(); },
    cuadro: function () { var c = cuadros.splice(0); c.forEach(function (fn) { if (fn) fn(); }); },
    esconder: function () { cv.offsetParent = null; caja.width = 0; caja.height = 0; },
    mostrar: function () { cv.offsetParent = {}; caja.width = 300; caja.height = 150; },
    oyeResize: function () { return !!oyentes.resize; }
  };
}
var gr = montarGrafico();
ok(gr.oyeResize(), 'el grafico escucha el resize de la ventana');
for (var k = 0; k < 30; k++) gr.resize();
ok(gr.dibujos() === 0, 'treinta eventos seguidos no dibujan nada todavia (' + gr.dibujos() + ')');
gr.cuadro();
ok(gr.dibujos() === 1, 'y en el cuadro siguiente se dibuja UNA vez (' + gr.dibujos() + ')');
gr.resize(); gr.cuadro(); gr.resize(); gr.cuadro();
ok(gr.dibujos() === 3, 'una rafaga nueva vuelve a dibujar: el freno no se queda trabado (' + gr.dibujos() + ')');
// Escondido (su vista no es la que se mira).
gr = montarGrafico();
gr.esconder();
gr.resize(); gr.cuadro(); gr.resize(); gr.cuadro();
ok(gr.dibujos() === 0, 'con el canvas escondido no se dibuja');
ok(gr.vigias.length === 1 && gr.vigias[0].mira[0] === gr.cv, 'queda UN vigia mirando ese canvas (no uno por evento)');
gr.vigias[0].cb([{ isIntersecting: false }]);
ok(gr.dibujos() === 0, 'mientras siga sin verse, nada');
gr.mostrar();
gr.vigias[0].cb([{ isIntersecting: true }]);
ok(gr.dibujos() === 1, 'al volver a verse se dibuja solo, con el tamaño nuevo: nadie mas lo redibuja al mostrar la vista');
ok(gr.vigias[0].vivo === false, 'y el vigia se suelta');
gr.resize(); gr.cuadro();
ok(gr.dibujos() === 2 && gr.vigias.length === 1, 'visible de nuevo, el resize vuelve a dibujar como siempre');
// Solo con la caja en 0 (sin offsetParent que mirar).
gr = montarGrafico();
gr.caja.width = 0; gr.caja.height = 0;
gr.resize(); gr.cuadro();
ok(gr.dibujos() === 0, 'una caja de ancho 0 tambien cuenta como escondido');
// destroy() con un cuadro pendiente o un vigia vivo.
gr = montarGrafico();
gr.resize(); gr.chart.destroy(); var antes = gr.dibujos(); gr.cuadro();
ok(gr.dibujos() === antes, 'destruido con un cuadro pendiente, ya no se dibuja');
ok(!gr.oyeResize(), 'y deja de escuchar el resize');
gr = montarGrafico();
gr.esconder(); gr.resize(); gr.cuadro(); gr.chart.destroy();
ok(gr.vigias[0].vivo === false, 'destruido mientras esperaba, suelta su vigia');
antes = gr.dibujos(); gr.mostrar(); gr.vigias[0].cb([{ isIntersecting: true }]);
ok(gr.dibujos() === antes, 'y un aviso tardio no lo revive');
// Navegadores viejos: sin los dos, como antes (mejor dibujar de mas que dejar algo viejo).
gr = montarGrafico({ sinRaf: true });
gr.resize();
ok(gr.dibujos() === 1, 'sin requestAnimationFrame se dibuja en el momento');
gr = montarGrafico({ sinObservador: true });
gr.esconder(); gr.resize(); gr.cuadro();
ok(gr.dibujos() === 1, 'sin IntersectionObserver no se saltea nada: no habria quien lo redibuje despues');
gr = montarGrafico();
gr.chart.update();
ok(gr.dibujos() === 1, 'update() sigue dibujando en el momento');

// ---------------------------------------------------------------------------
console.log('\nI) ranPp ya no esta; .rendpp si');
var jsTodo = fs.readdirSync(path.join(ruta.RUTA, 'js')).map(function (f) { return leer('js/' + f); }).join('\n');
ok(!/\branPp\b/.test(jsTodo) && !/\branPp\b/.test(crudo) && !/\branPp\b/.test(leer('sw.js')), 'ranPp no existe ni se nombra en js/, index.html ni sw.js');
ok(conSelector('.rendpp').length === 1 && /class="rendpp /.test(leer('js/rendimiento.js')), 'la regla .rendpp sigue, y rendimiento.js la sigue usando');

// ---------------------------------------------------------------------------
console.log('\nJ) el "(post +1.2%)" del Inicio baja de renglon');
ok(valor('.holdhome .dayext', 'display') === 'block', 'en la tabla del Inicio el salto fuera de rueda va en su propio renglon');
ok(String(valor('.holdhome .dayext', 'margin-left')) === '0', 'sin la sangria que llevaba al costado del %');
ok(valor('.dayext', 'white-space') === 'nowrap' && valor('.dayext', 'display') === null, 'fuera del Inicio sigue al costado, como estaba');
ok(/<table class="holdtable holdhome"><thead>[\s\S]{0,200}<tbody id="holdingsList">/.test(crudo), 'la tabla de posiciones del Inicio es .holdhome');
console.log('\n' + asserts + ' asserts, ' + fallos + ' fallas');
process.exit(fallos ? 1 : 0);
