// Arnés de la tonalidad TERMINAL (5/12/2026): la app entera con la estética
// de TradingView. Pedido de Guzmán después de ver la Watchlist de PC vestida
// como el gráfico: "creo que me gustaria una version de la app entera con la
// estetica tradingview".
//
// Lo que custodia:
//   - que sea una ELECCIÓN (una tonalidad más en Settings), no un cambio de la
//     app para todos los que ya eligieron otra cosa;
//   - que al elegirla con el dorado de fábrica el acento pase al azul, y que
//     un acento ya elegido no se toque;
//   - que tenga su par claro y que traiga lo que la hace "TradingView": verde
//     y rojo del mercado, el tipo de letra y las esquinas chicas.
// No mide cómo se ve: eso se miró a mano en el navegador.
var ruta = require('./_ruta');
var fs = require('fs');
var path = require('path');
var html = ruta.leerIndex();
var crudo = fs.readFileSync(path.join(ruta.RUTA, 'index.html'), 'utf8');
var css = fs.readFileSync(path.join(ruta.RUTA, 'css', 'estilos.css'), 'utf8');
var nucleo = fs.readFileSync(path.join(ruta.RUTA, 'js', 'nucleo.js'), 'utf8');
var codigo = ruta.bloque(html,
  '// ---------- Configuración (diseño): tema, acento y tonalidad ----------',
  '// ---------- Configuración: plataformas ----------');

var asserts = 0, fallos = 0;
function ok(cond, msg) {
  asserts++;
  if (!cond) { fallos++; console.log('  FALLA: ' + msg); }
  else console.log('  ok   ' + msg);
}

function montar(attrsIniciales) {
  var attrs = attrsIniciales || {};
  var guardado = {};
  var renders = 0;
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
    getItem: function (k) { return guardado[k] || null; }
  };
  var api = new Function('document', 'localStorage', 'lastData', 'lastAcc', 'lastAccData', 'render', 'renderAccount', 'esTemaClaro',
    codigo + '\nreturn { setFondo: setFondo, setPaleta: setPaleta, FONDOS: FONDOS, fondoActual: fondoActual, paletaActual: paletaActual };')(
    document, localStorage, { x: 1 }, null, null, function () { renders++; }, function () {}, function () { return false; });
  return { api: api, attrs: attrs, guardado: guardado, renders: function () { return renders; } };
}

console.log('\nA) es una eleccion mas, y se recuerda');
var m = montar();
ok(m.api.FONDOS.indexOf('terminal') !== -1, 'Terminal esta entre las tonalidades validas');
ok(m.api.FONDOS[0] === '' && m.api.fondoActual() === '', 'y la de fabrica sigue siendo el Marino: nadie cambia sin elegirlo');
m.api.setFondo('terminal');
ok(m.attrs['data-fondo'] === 'terminal' && m.guardado.ga_fondo === 'terminal', 'elegirla la aplica y la guarda');
ok(m.renders() >= 1, 'y repinta los graficos con los colores nuevos');
ok(/localStorage\.getItem\('ga_fondo'\)[^\n]*setAttribute\('data-fondo'/.test(nucleo), 'al abrir, nucleo.js la aplica antes de pintar (como las demas)');

console.log('\nB) el acento: del dorado de fabrica al azul, sin pisar una eleccion');
ok(m.attrs['data-paleta'] === 'oceano' && m.guardado.ga_paleta === 'oceano', 'con el dorado de fabrica, pasa al azul');
m.api.setPaleta('');
m.api.setFondo('terminal');
ok(!m.attrs['data-paleta'], 'ya en Terminal, volver al dorado se respeta (no se fuerza de nuevo)');
var m2 = montar({ 'data-paleta': 'violeta' });
m2.api.setFondo('terminal');
ok(m2.attrs['data-paleta'] === 'violeta', 'un acento ya elegido no se toca');
m2.api.setFondo('');
ok(!m2.attrs['data-fondo'] && !m2.guardado.ga_fondo && m2.attrs['data-paleta'] === 'violeta', 'y se puede volver al Marino');
var m3 = montar();
m3.api.setFondo('grafito');
ok(!m3.attrs['data-paleta'], 'las otras tonalidades no tocan el acento');

console.log('\nC) el HTML');
ok((crudo.match(/data-fondo="terminal"/g) || []).length === 1, 'un punto mas en Settings > Tonality');
ok(/<button type="button" class="pdot fdot-terminal" data-fondo="terminal" aria-label="Terminal"/.test(crudo), 'con su nombre para el lector de pantalla');
ok(/Terminal, is the trading-terminal look for the whole app/.test(crudo), 'y la nota dice que hace');

console.log('\nD) el CSS: lo que la hace "TradingView"');
var sin = css.replace(/\/\*[\s\S]*?\*\//g, '');
var osc = (sin.match(/html\[data-fondo="terminal"\]\s*\{[^}]*\}/) || [''])[0];
var cla = (sin.match(/html\.light\[data-fondo="terminal"\]\s*\{[^}]*\}/) || [''])[0];
ok(/--navy:\s*#0a0a0a/.test(osc) && /--border:\s*#2a2a2a/.test(osc), 'oscuro: negro, con lineas solidas');
ok(/--green:\s*#089981/.test(osc) && /--red:\s*#f23645/.test(osc), 'el verde y el rojo del grafico');
ok(/--navy2:\s*#ffffff/.test(cla) && /--text:\s*#131722/.test(cla) && /--green:\s*#089981/.test(cla), 'y su par claro');
ok(sin.indexOf(cla) > sin.indexOf('html.light { --navy:'), 'el par claro va DESPUES de html.light (si no, pierde)');
ok(/html\[data-fondo="terminal"\] body\s*\{[^}]*font-family:[^;]*"Trebuchet MS"/.test(sin), 'el tipo de letra del grafico');
ok(/html\[data-fondo="terminal"\] \.card,[^{]*\{\s*border-radius:\s*6px/.test(sin), 'paneles de esquinas chicas');
ok(/html\[data-fondo="terminal"\] \.card\s*\{\s*box-shadow:\s*none/.test(sin), 'y planos, sin sombra');
ok(/\.fdot-terminal\s*\{[^}]*#2962ff/.test(sin), 'el punto de Settings se distingue del de Graphite');
var soloTerminal = sin.split('\n').filter(function (l) { return /font-family:[^;]*"Trebuchet MS"/.test(l); });
ok(soloTerminal.every(function (l) { return /data-fondo="terminal"|#view-watchlist|^\s{4}font-family|^\.velas-caja/.test(l); }),
  'Trebuchet solo en Terminal, en la Watchlist de PC y en el grafico propio: el resto de la app conserva su letra');

console.log('\n' + asserts + ' asserts, ' + fallos + ' fallas');
process.exit(fallos ? 1 : 0);
