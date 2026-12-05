// Arnés del MENÚ LATERAL QUE SE ESCONDE y de la ESTÉTICA TradingView de la
// Watchlist de PC (5/12/2026). Dos pedidos de Guzmán mirando la v269 en su
// monitor: "el menu de la izquierda tendria que poder minimizarse hacia la
// izquierda y que no se vea, con un boton" y "la estetica deberia ser mas
// parecida a trading view, sino parece que es una cosa robada de otra".
//
// Lo que custodia:
//   - que el botón alterne la clase menu-oculto en <html>, lo recuerde y diga
//     en su etiqueta qué va a hacer;
//   - que TODO lo del menú escondido viva dentro del @media de escritorio (en
//     el teléfono la barra de abajo no se puede esconder ni por accidente);
//   - que la estética TradingView pise las variables SOLO dentro de
//     #view-watchlist y solo en pantalla ancha.
// No mide geometría: eso se miró a mano en el navegador.
var ruta = require('./_ruta');
var fs = require('fs');
var path = require('path');
var html = ruta.leerIndex();
var crudo = fs.readFileSync(path.join(ruta.RUTA, 'index.html'), 'utf8');
var codigo = ruta.bloque(html,
  '// ---------- El menu de la izquierda se esconde (5/12/2026) ----------',
  '// ---------- fin del menu que se esconde ----------');

var asserts = 0, fallos = 0;
function ok(cond, msg) {
  asserts++;
  if (!cond) { fallos++; console.log('  FALLA: ' + msg); }
  else console.log('  ok   ' + msg);
}

function montar(guardadoInicial, sinStorage) {
  var guardado = guardadoInicial || {};
  var clases = {};
  var boton = { attrs: {}, setAttribute: function (k, v) { this.attrs[k] = v; } };
  var resizes = 0;
  var document = {
    documentElement: { classList: {
      toggle: function (c, si) { if (si) clases[c] = true; else delete clases[c]; },
      contains: function (c) { return !!clases[c]; }
    } },
    getElementById: function (id) { return id === 'latToggle' ? boton : null; }
  };
  var localStorage = sinStorage ? {
    getItem: function () { throw new Error('bloqueado'); },
    setItem: function () { throw new Error('bloqueado'); }
  } : {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(guardado, k) ? guardado[k] : null; },
    setItem: function (k, v) { guardado[k] = String(v); }
  };
  var window = { Event: function (t) { this.type = t; }, dispatchEvent: function (e) { if (e.type === 'resize') resizes++; } };
  new Function('document', 'localStorage', 'window', codigo)(document, localStorage, window);
  return { clases: clases, boton: boton, guardado: guardado, resizes: function () { return resizes; } };
}

console.log('\nA) el boton esconde y trae el menu');
var m = montar();
ok(!m.clases['menu-oculto'], 'de fabrica, el menu se ve');
ok(m.boton.attrs['aria-label'] === 'Hide menu' && m.boton.attrs['aria-expanded'] === 'true', 'y el boton dice que lo esconde');
ok(typeof m.boton.onclick === 'function', 'el boton tiene su clic (sin handler en linea: CSP)');
m.boton.onclick();
ok(m.clases['menu-oculto'] === true, 'un clic: se esconde');
ok(m.guardado.ga_menu_oculto === '1', 'y se recuerda');
ok(m.boton.attrs['aria-label'] === 'Show menu' && m.boton.attrs.title === 'Show menu' && m.boton.attrs['aria-expanded'] === 'false',
  'ahora el boton dice que lo trae');
ok(m.resizes() === 1, 'y avisa a los graficos que cambio el ancho');
m.boton.onclick();
ok(!m.clases['menu-oculto'] && m.guardado.ga_menu_oculto === '0', 'otro clic: vuelve');

console.log('\nB) lo recordado manda al abrir');
var m2 = montar({ ga_menu_oculto: '1' });
ok(m2.clases['menu-oculto'] === true && m2.boton.attrs['aria-label'] === 'Show menu', 'si quedo escondido, abre escondido');
var m3 = montar(null, true);
ok(!m3.clases['menu-oculto'], 'sin almacenamiento (modo privado), el menu se ve');
var rompio = false;
try { m3.boton.onclick(); } catch (e) { rompio = true; }
ok(!rompio, 'y el clic no rompe nada');

console.log('\nC) el HTML y el CSS del menu');
ok((crudo.match(/id="latToggle"/g) || []).length === 1, 'un solo boton');
ok(/<button type="button" class="lat-toggle" id="latToggle"[^>]*aria-label="Hide menu"/.test(crudo), 'accesible desde el HTML, antes de que corra el JS');
ok(!/<button[^>]*id="latToggle"[^>]*\son\w+=/.test(crudo), 'sin handler en linea');
var css = fs.readFileSync(path.join(ruta.RUTA, 'css', 'estilos.css'), 'utf8');
function bloqueMedia(texto, cond) {
  var i = texto.indexOf('@media (' + cond + ')');
  var j = texto.indexOf('{', i), nivel = 0, k = j;
  for (; k < texto.length; k++) {
    if (texto[k] === '{') nivel++;
    else if (texto[k] === '}') { nivel--; if (nivel === 0) break; }
  }
  return texto.slice(i, k + 1);
}
var bloque = bloqueMedia(css, 'min-width: 1100px');
var fuera = css.replace(bloque, '').replace(/\/\*[\s\S]*?\*\//g, '');
ok(/\.lat-toggle\s*\{\s*display:\s*none;?\s*\}/.test(fuera), 'fuera del @media el boton no existe a la vista (telefono)');
ok(!/menu-oculto/.test(fuera), 'y la clase menu-oculto no hace NADA en el telefono');
ok(/html\.menu-oculto\s*\{\s*--lat-w:\s*0px;?\s*\}/.test(bloque), 'escondido, el ancho del menu es 0 (el contenido se corre solo)');
ok(/html\.menu-oculto \.bottomnav, html\.menu-oculto \.apphead\s*\{\s*display:\s*none/.test(bloque), 'y ni el menu ni su cabecera se ven');
ok(/\.lat-toggle\s*\{[^}]*position:\s*fixed[^}]*left:\s*calc\(var\(--lat-w\)/.test(bloque), 'el boton va sobre el borde del menu');
ok(/html\.menu-oculto \.lat-toggle\s*\{[^}]*left:\s*0/.test(bloque), 'y escondido queda pegado al borde, para traerlo');

console.log('\nD) la Watchlist de PC, vestida como el grafico');
var regla = (bloque.match(/#view-watchlist\s*\{[^}]*--tv-bg[^}]*\}/) || [''])[0];
ok(/--tv-bg:\s*#0f0f0f/.test(regla) && /--tv-up:\s*#089981/.test(regla) && /--tv-down:\s*#f23645/.test(regla),
  'el fondo, el verde y el rojo del widget');
ok(/--text:\s*var\(--tv-text\)/.test(regla) && /--muted:\s*var\(--tv-muted\)/.test(regla) && /--border:\s*var\(--tv-line\)/.test(regla) &&
   /--green:\s*var\(--tv-up\)/.test(regla) && /--red:\s*var\(--tv-down\)/.test(regla),
  'pisando las variables de la app solo adentro de la pantalla');
ok(/font-family:[^;]*"Trebuchet MS"/.test(regla), 'y su tipo de letra');
ok(/html\.light #view-watchlist\s*\{[^}]*--tv-bg:\s*#ffffff/.test(bloque), 'en tema claro, el blanco del widget claro');
ok(!/--tv-/.test(fuera), 'nada de esto sale del @media: el telefono y el resto de la app quedan como estaban');
ok(/#view-watchlist \.wld-fila\.sel\s*\{[^}]*var\(--tv-azul\)/.test(bloque), 'la fila elegida, con el azul de TradingView y no el dorado');
ok(/#view-watchlist \.wld-n\s*\{[^}]*font-weight:\s*400/.test(bloque), 'los numeros de la lista, sin negrita');

console.log('\n' + asserts + ' asserts, ' + fallos + ' fallas');
process.exit(fallos ? 1 : 0);
