// Arnés de INDICES / POSITIONS en el Inicio (5/12/2026). Pedido de Guzmán: "en
// la pantalla de home, donde esta positions deberia tener opcion positions /
// indices y en indices que aparezca SP500, NASDAQ, dow jones, por defecto
// tienen que estar en indices".
//
// Lo que custodia:
//   - que la tarjeta NAZCA en Indices y recuerde la pestaña elegida;
//   - que cada fila diga valor, % y cambio del día, sin inventar un 0 cuando
//     falta el dato, y con todo lo que viene del servidor pasado por esc();
//   - que los índices se pidan solo con su pestaña a la vista, con clave, y a
//     lo sumo una vez por minuto; y que un fallo no borre lo que ya se ve;
//   - que el título Positions siga abriendo la pantalla completa.
var ruta = require('./_ruta');
var fs = require('fs');
var path = require('path');
var html = ruta.leerIndex();
var crudo = fs.readFileSync(path.join(ruta.RUTA, 'index.html'), 'utf8');
var css = fs.readFileSync(path.join(ruta.RUTA, 'css', 'estilos.css'), 'utf8');
var codigo = ruta.bloque(html,
  '// ---------- Indices del Inicio (5/12/2026) ----------',
  '// ---------- fin de los indices del Inicio ----------');

var asserts = 0, fallos = 0;
function ok(cond, msg) {
  asserts++;
  if (!cond) { fallos++; console.log('  FALLA: ' + msg); }
  else console.log('  ok   ' + msg);
}

function montar(op) {
  op = op || {};
  var guardado = op.guardado || {};
  var els = {};
  function el(id) {
    if (!els[id]) {
      var clases = {};
      els[id] = {
        id: id, style: {}, innerHTML: '', textContent: '', attrs: {}, ev: {},
        classList: { toggle: function (c, si) { if (si) clases[c] = true; else delete clases[c]; }, contains: function (c) { return !!clases[c]; } },
        setAttribute: function (k, v) { this.attrs[k] = v; },
        addEventListener: function (t, fn) { this.ev[t] = fn; }
      };
    }
    return els[id];
  }
  var pedidos = [];
  var reloj = { ahora: 1000000 };
  var FakeDate = function (x) { return arguments.length ? new Date(x) : new Date(reloj.ahora); };
  FakeDate.now = function () { return reloj.ahora; };
  var api = new Function('document', 'localStorage', 'google', 'getApiToken', 'esc', 'fmtNum', 'pctHtml', 'sparkSvg', 'Date',
    codigo + '\nreturn { homeModo: homeModo, setHomeModo: setHomeModo, pintarHomeModo: pintarHomeModo, filaIndiceHtml: filaIndiceHtml,' +
    ' renderIndices: renderIndices, cargarIndices: cargarIndices, indicesNota: indicesNota };')(
    { getElementById: function (id) { return el(id); } },
    { getItem: function (k) { return Object.prototype.hasOwnProperty.call(guardado, k) ? guardado[k] : null; }, setItem: function (k, v) { guardado[k] = String(v); } },
    { script: { run: { withSuccessHandler: function (bien) { return { withFailureHandler: function (mal) { return { getIndices: function () { pedidos.push({ bien: bien, mal: mal }); } }; } }; } } } },
    function () { return op.sinClave ? '' : 'clave'; },
    function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); },
    function (n) { return String(n); },
    function (n, d) { return '<span class="' + (n >= 0 ? 'up' : 'down') + '">' + (n > 0 ? '+' : '') + n.toFixed(d) + '%</span>'; },
    function (s) { return s && s.length > 1 ? '<svg data-n="' + s.length + '"></svg>' : ''; },
    FakeDate);
  return { api: api, el: el, guardado: guardado, pedidos: pedidos, reloj: reloj };
}
var RES = { ok: true, cuando: 1000000, indices: [
  { symbol: 'SPX', nombre: 'S&P 500', precio: 7297.07, cambio: -108.91, cambioPct: -1.47, serie: [1, 2, 3] },
  { symbol: 'IXIC', nombre: 'Nasdaq Composite', precio: 24186.78, cambio: 586.24, cambioPct: 2.37, serie: [1, 2, 3] },
  { symbol: 'DJI', nombre: 'Dow Jones', precio: 50760.79, cambio: null, cambioPct: null, serie: [] }
] };

console.log('\nA) nace en Indices y recuerda lo elegido');
var m = montar();
ok(m.api.homeModo() === 'indices', 'de fabrica: Indices');
ok(m.el('homeIdx').style.display === '' && m.el('homePos').style.display === 'none', 'se ve la tabla de indices, no la de posiciones');
ok(m.el('idxTitulo').classList.contains('hm-activa') && !m.el('posTitulo').classList.contains('hm-activa'), 'y el titulo Indices es el marcado');
ok(m.el('posTitulo').attrs.title === 'Show your positions', 'el titulo Positions avisa que el toque trae las posiciones');
m.api.setHomeModo('posiciones');
ok(m.guardado.ga_home_modo === 'posiciones' && m.el('homePos').style.display === '' && m.el('homeIdx').style.display === 'none', 'elegir Positions las muestra y lo recuerda');
ok(m.el('posTitulo').classList.contains('hm-activa') && m.el('posTitulo').attrs.title === 'See all positions' && m.el('posTitulo').attrs['aria-pressed'] === 'true',
  'ahi el titulo vuelve a ser "ver todas"');
ok(typeof m.el('idxTitulo').ev.click === 'function' && typeof m.el('idxTitulo').ev.keydown === 'function', 'Indices se elige con clic y con teclado (sin handler en linea)');
m.el('idxTitulo').ev.click();
ok(m.api.homeModo() === 'indices' && m.guardado.ga_home_modo === 'indices', 'tocar Indices vuelve');
ok(montar({ guardado: { ga_home_modo: 'posiciones' } }).el('homePos').style.display === '', 'si se habia elegido Positions, abre en Positions');
ok(montar({ guardado: { ga_home_modo: 'cualquiera' } }).api.homeModo() === 'indices', 'un valor raro cae a Indices');

console.log('\nB) la fila de un indice');
var f0 = m.api.filaIndiceHtml(RES.indices[0]);
ok(/S&amp;P 500/.test(f0) && /<span class="desc">SPX<\/span>/.test(f0), 'el nombre y su sigla (el & escapado)');
ok(/class="down">-1\.47%/.test(f0) && /7297\.07/.test(f0), 'el valor con su % del dia');
ok(/class="holdpct col-pct">-108\.91</.test(f0), 'y el cambio en puntos');
ok(/<svg data-n="3">/.test(f0), 'con el dibujo del mes');
ok(/col-pct">\+586\.24</.test(m.api.filaIndiceHtml(RES.indices[1])), 'una suba lleva su +');
var f2 = m.api.filaIndiceHtml(RES.indices[2]);
ok(/not priced/.test(f2) && !/0\.00%/.test(f2) && /col-pct"><\/td>/.test(f2), 'sin % no se inventa un 0: dice que no hay dato');
ok(m.api.filaIndiceHtml({ symbol: '<b>X', nombre: '<i>N', precio: 1 }).indexOf('<b>X') === -1, 'lo que viene del servidor pasa por esc()');
ok(/holdav indice ind-spx"[^>]*>500</.test(m.api.filaIndiceHtml({ symbol: 'SPX' })) && /ind-ixic"[^>]*>100</.test(m.api.filaIndiceHtml({ symbol: 'IXIC' })) && /ind-dji"[^>]*>30</.test(m.api.filaIndiceHtml({ symbol: 'DJI' })), 'cada indice lleva su insignia');
ok(/holdav indice"[^>]*>RU</.test(m.api.filaIndiceHtml({ symbol: 'RUTX' })), 'uno desconocido, sus letras');

console.log('\nC) pintar la lista');
m.api.renderIndices(RES);
ok((m.el('idxList').innerHTML.match(/class="asset-row idx-row"/g) || []).length === 3, 'tres filas');
ok(/S&amp;P 500[\s\S]*Nasdaq Composite[\s\S]*Dow Jones/.test(m.el('idxList').innerHTML), 'en el orden que manda el servidor');
ok(/^As of \d{1,2}:\d\d [AP]M\. May be delayed\.$/.test(m.el('idxNota').textContent), 'al pie, la hora del dato');
m.reloj.ahora = 1000000 + 3 * 86400000;
ok(/^As of [A-Z][a-z]{2} \d+, \d{1,2}:\d\d [AP]M\./.test(m.api.indicesNota(1000000)), 'un dato de otro dia dice de que dia es');
m.reloj.ahora = 1000000;
m.api.renderIndices(null);
ok(/Indices not available right now/.test(m.el('idxList').innerHTML) && m.el('idxNota').textContent === '', 'sin datos lo dice, sin hora');

console.log('\nD) cuando se piden');
var p = montar();
p.api.cargarIndices();
ok(p.pedidos.length === 1, 'con Indices a la vista, se piden');
p.api.cargarIndices();
ok(p.pedidos.length === 1, 'mientras hay un pedido en vuelo, no otro');
p.pedidos[0].bien(RES);
ok(/S&amp;P 500/.test(p.el('idxList').innerHTML) && JSON.parse(p.guardado.ga_indices).indices.length === 3, 'la respuesta se pinta y se guarda');
p.reloj.ahora += 30000;
p.api.cargarIndices();
ok(p.pedidos.length === 1, 'a los 30 s no se vuelve a pedir (render() llama en cada pasada)');
p.reloj.ahora += 31000;
p.api.cargarIndices();
ok(p.pedidos.length === 2, 'pasado el minuto, si');
p.pedidos[1].bien({ ok: false, motivo: 'sin_datos' });
ok(/S&amp;P 500/.test(p.el('idxList').innerHTML), 'un fallo NO borra lo que ya se ve');
p.reloj.ahora += 61000;
p.api.cargarIndices();
p.pedidos[2].mal(new Error('offline'));
ok(/S&amp;P 500/.test(p.el('idxList').innerHTML), 'sin red tampoco');
p.api.setHomeModo('posiciones');
p.reloj.ahora += 61000;
p.api.cargarIndices();
ok(p.pedidos.length === 3, 'con Positions a la vista no se piden');
p.api.setHomeModo('indices');
ok(p.pedidos.length === 4, 'volver a Indices los pide');
var sc = montar({ sinClave: true });
sc.api.cargarIndices();
ok(sc.pedidos.length === 0, 'sin clave guardada no se pide nada');
var vacio = montar();
vacio.api.cargarIndices();
vacio.pedidos[0].mal(new Error('x'));
ok(/Indices not available right now/.test(vacio.el('idxList').innerHTML), 'sin nada guardado y sin red, lo dice');
var conCache = montar({ guardado: { ga_indices: JSON.stringify(RES) } });
ok(/S&amp;P 500/.test(conCache.el('idxList').innerHTML), 'al abrir se pinta lo ultimo visto, sin esperar');
var roto = montar({ guardado: { ga_indices: '{no es json' } });
ok(roto.api.homeModo() === 'indices', 'un guardado ilegible no rompe nada');

console.log('\nE) el HTML, el CSS y los enganches');
ok(/<h2 id="idxTitulo"[^>]*class="h2link hm-tab hm-activa"[^>]*>Indices<\/h2>\s*<h2 id="posTitulo"/.test(crudo), 'Indices va primero y nace marcado');
ok(/<div id="homeIdx">/.test(crudo) && /<div id="homePos" style="display:none">/.test(crudo), 'en el HTML, antes de que corra el JS, ya se ve Indices y no Positions');
ok((crudo.match(/id="idxList"/g) || []).length === 1 && (crudo.match(/id="holdingsList"/g) || []).length === 1, 'cada tabla una sola vez');
ok(crudo.indexOf('id="homePos"') < crudo.indexOf('id="holdingsList"') && crudo.indexOf('id="holdMoreBtn"') > crudo.indexOf('id="homePos"'), 'la tabla de posiciones y su boton viven dentro de su pestaña');
ok(!/id="idxTitulo"[^>]*\son\w+=/.test(crudo), 'sin handler en linea (CSP)');
var sin = css.replace(/\/\*[\s\S]*?\*\//g, '');
ok(/\.hm-tab\s*\{[^}]*opacity:\s*\.7[^\d]/.test(sin) && /\.hm-tab\.hm-activa\s*\{[^}]*opacity:\s*1/.test(sin), 'la pestaña no elegida va atenuada');
ok(/\.hm-tab:not\(\.hm-activa\) \.chev\s*\{\s*display:\s*none/.test(sin), 'la flecha de "ver todas" solo con Positions elegida');
ok(/if \(typeof homeModo === 'function' && homeModo\(\) !== 'posiciones'\) \{ setHomeModo\('posiciones'\); return; \}\s*setView\('posiciones'\);/.test(html),
  'el titulo Positions: primero trae las posiciones; ya elegidas, abre la pantalla completa');
ok(/renderHoldings\(data\.topHoldings\);\s*if \(typeof cargarIndices === 'function'\) cargarIndices\(\);/.test(html), 'render() refresca los indices en cada pasada');
ok(/getIndices: 'indices'/.test(html), 'la accion tiene nombre en el mapa de la API');

console.log('\n' + asserts + ' asserts, ' + fallos + ' fallas');
process.exit(fallos ? 1 : 0);
