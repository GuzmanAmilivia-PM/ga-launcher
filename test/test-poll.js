// Arnés del poll liviano de js/arranque.js: los polls de 60 s piden {lite:true}
// (sin la serie histórica), una respuesta idéntica NO repinta el DOM, y una
// respuesta lite conserva la serie de la última carga completa.
var ruta = require('./_ruta');
var fs = require('fs');
var path = require('path');
var DateReal = Date; // el Date del harness está stubeado; este es el de Node

// Se carga arranque.js entero (es el archivo del poll) con stubs.
var codigo = fs.readFileSync(path.join(ruta.RUTA, 'js', 'arranque.js'), 'utf8');
// El archivo también conecta el ojito y el poll al cargar: esas líneas usan el
// DOM de mentira y son inofensivas acá.

var asserts = 0, fallos = 0;
function ok(cond, msg) {
  asserts++;
  if (!cond) { fallos++; console.log('  FALLA: ' + msg); }
  else console.log('  ok   ' + msg);
}

// La época del reloj falso tiene que ser MAYOR que los 30 min del presupuesto
// de carga completa: con una época chica, "nunca hubo carga completa" (0)
// parece reciente y el arranque pediría lite cuando no corresponde.
var AHORA0 = 100000000;
function montar(cfg) {
  // La clave: vacia o no DURANTE la carga del archivo segun cfg.token (ver
  // abajo); despues del arranque hay clave, salvo cfg.sinClave. loadData no
  // sale sin clave (24/09/2026).
  var estado = { renders: [], pedidos: [], guardados: [], timers: [], ahora: AHORA0, token: cfg.token ? 'tok' : '' };
  function elemento() {
    var e = { style: {}, innerHTML: '', textContent: '', classList: { add: function () {}, contains: function () { return true; }, toggle: function () {} }, addEventListener: function () {}, appendChild: function () {}, onclick: null };
    return e;
  }
  var ctx = {
    document: {
      getElementById: function () { return elemento(); },
      createElement: function () { return elemento(); },
      querySelector: function () { return elemento(); },
      querySelectorAll: function () { return []; },
      addEventListener: function () {},
      visibilityState: 'visible',
      body: elemento(), documentElement: elemento()
    },
    localStorage: { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} },
    // Date con constructor real: mercadoAbierto hace `new Date(ms)`.
    Date: (function () { function D(ms) { return new DateReal(ms); } D.now = function () { return estado.ahora; }; D.UTC = DateReal.UTC; return D; })(),
    JSON: JSON,
    // Los temporizadores de arranque.js se GUARDAN en vez de correr (5/12/2026):
    // el reintento de una respuesta `refrescando` es un setTimeout, y el test
    // lo dispara a mano (dispararReintento, abajo) para no esperar 3 s de verdad.
    setInterval: function () {},
    setTimeout: function (f, ms) { estado.timers.push({ f: f, ms: ms, vivo: true }); return estado.timers.length; },
    clearTimeout: function (id) { if (id && estado.timers[id - 1]) estado.timers[id - 1].vivo = false; },
    // globals de nucleo.js / graficos.js que arranque usa
    fullSerie: cfg.serieInicial || [],
    lastData: null,
    // Vacio POR DEFECTO: arranque.js dispara un loadData() propio al cargar si
    // hay token, y esa llamada fantasma desordenaba las respuestas del mock.
    // Con cfg.token la llamada del arranque es EL objeto del test (lite-first).
    getApiToken: function () { return estado.token; },
    claveRechazada: '',
    // La marca "updating" del renglon Today (tablero.js la declara); aca es
    // un parametro para poder leerla desde afuera (estadoCarga, abajo).
    datosActualizando: false,
    mostrarLock: function () {},
    hideSplash: function () {},
    pintarBadges: function () {},
    avisoInicio: function (m) { (estado.avisos = estado.avisos || []).push(m); },
    cacheLeer: function () { return cfg.cache || null; },
    cacheGuardar: function (k, d) { estado.guardados.push(d); },
    pintarOjo: function () {},
    bnbAutoSync: function () {},
    accountByName: function () { return null; },
    nombrePlataforma: function (n) { return n; },
    __hookRender: function (d) { estado.renders.push(d); },
    fmt: function (v) { return String(v); },
    esc: function (s) { return String(s); },
    mask: function (s) { return s; },
    google: {
      script: {
        run: (function () {
          function mk() {
            var oks = [], fails = [];
            var api = {
              withSuccessHandler: function (f) { oks.push(f); return api; },
              withFailureHandler: function (f) { fails.push(f); return api; },
              getPortfolioData: function (args) {
                estado.pedidos.push(args);
                var r = cfg.respuestas.shift();
                // cfg.demoras: cuanto tarda cada respuesta, en orden de pedido
                // (para que una vieja llegue DESPUES que una nueva).
                var demora = (cfg.demoras || [])[estado.pedidos.length - 1] || 0;
                if (r && r.__falla) { setTimeout(function () { fails.forEach(function (f) { f(r.__falla); }); }, demora); return; }
                if (r) setTimeout(function () { oks.forEach(function (f) { f(r); }); }, demora);
              }
            };
            return api;
          }
          return { withSuccessHandler: function (f) { return mk().withSuccessHandler(f); },
                   withFailureHandler: function (f) { return mk().withFailureHandler(f); } };
        })()
      }
    }
  };
  ctx.window = ctx;
  // arranque.js llama funciones de otros archivos (pintarOjo, buildRangeBar,
  // bnbAutoSync...). Acá solo importa el poll: cualquier funcion externa que
  // el archivo use y no esté stubeada arriba se stubea sola como no-op, así
  // el arnés no se rompe cada vez que arranque.js llame algo nuevo.
  var propias = {}, mDecl, reDecl = /function (\w+)/g;
  while ((mDecl = reDecl.exec(codigo)) !== null) propias[mDecl[1]] = true;
  var reUso = /(\w+)\s*\(/g, mUso;
  while ((mUso = reUso.exec(codigo)) !== null) {
    var nom = mUso[1];
    // Un nombre que empieza con digito NO es un identificador valido: viene de
    // un COMENTARIO, no del codigo. El regex de arriba toma cualquier palabra
    // pegada a un parentesis, y una fecha escrita "02/09/2026 (..." hacia que
    // se declarara un parametro llamado 2026 — y ahi el new Function ni
    // compila, con un error que no dice nada de comentarios. Paso el 02/09.
    if (/^[0-9]/.test(nom)) continue;
    // Las funciones propias de JavaScript tampoco (24/09/2026): `Number(x)`
    // en arranque.js se volvia un stub que devolvia undefined, y el arranque
    // lite-first "fallaba" por el arnes, no por el codigo.
    if (/^(Number|String|Boolean|Math|Object|Array|JSON|Date|RegExp|Error|Promise|parseInt|parseFloat|isFinite|isNaN|encodeURIComponent|decodeURIComponent)$/.test(nom)) continue;
    if (!(nom in ctx) && !propias[nom] && !/^(if|for|while|switch|catch|function|return|typeof|new)$/.test(nom)) {
      ctx[nom] = function () {};
    }
  }
  var nombres = Object.keys(ctx);
  // arranque.js declara SU PROPIO render (el real): se reemplaza DESPUES de
  // evaluarlo, conservando lo unico que el poll necesita del real
  // (fullSerie = data.serie) y registrando la llamada para los asserts.
  var fn = new Function(nombres.join(','), codigo +
    '\nrender = function (d) { lastData = d; fullSerie = (d && d.serie) || fullSerie; __hookRender(d); };' +
    '\nreturn { loadData: loadData, mercadoAbierto: mercadoAbierto, rechazarClave: function (v) { claveRechazada = v; },' +
    ' estadoCarga: function () { return { seq: cargaSeq, aceptada: cargaAceptada, actualizando: datosActualizando }; } };');
  estado.api = fn.apply(null, nombres.map(function (n) { return ctx[n]; }));
  estado.token = cfg.sinClave ? '' : 'tok';
  estado.doc = ctx.document;
  return estado;
}
// Los reintentos pendientes (los setTimeout de 3, 5 u 8 s que siguen vivos) y
// como dispararlos: el ultimo programado, que es el unico que puede valer.
function reintentosPendientes(m) {
  return m.timers.filter(function (t) { return t.vivo && (t.ms === 3000 || t.ms === 5000 || t.ms === 8000); });
}
function dispararReintento(m) {
  var p = reintentosPendientes(m);
  var t = p[p.length - 1];
  t.vivo = false;
  t.f();
}

function esperar() { return new Promise(function (r) { setTimeout(r, 60); }); }

var COMPLETO = { total: 100, cuentas: [{ nombre: 'CS', valor: 100 }], serie: [1, 2, 3], liquidez: 5, actualizado: 'a1' };
var LITE_IGUAL = { total: 100, cuentas: [{ nombre: 'CS', valor: 100 }], liquidez: 5, actualizado: 'a2', lite: true };
var LITE_CAMBIO = { total: 111, cuentas: [{ nombre: 'CS', valor: 111 }], liquidez: 5, actualizado: 'a3', lite: true };

(async function () {
  console.log('\nA) primera carga: completa, pinta y guarda');
  var m = montar({ respuestas: [Object.assign({}, COMPLETO)] });
  m.api.loadData();
  await esperar();
  ok(m.pedidos[0] === null, 'la primera carga pide el payload COMPLETO (args null)');
  ok(m.renders.length === 1, 'pinta');
  ok(m.guardados.length === 1 && m.guardados[0].serie.length === 3, 'guarda en cache CON la serie');

  console.log('\nB) poll con datos identicos: pide lite y NO repinta');
  m = montar({ respuestas: [Object.assign({}, COMPLETO), Object.assign({}, LITE_IGUAL)] });
  m.api.loadData();
  await esperar();
  m.estadoAhora = m.ahora; // el mismo minuto
  m.api.loadData();
  await esperar();
  ok(m.pedidos[1] && m.pedidos[1].lite === true, 'el poll pide {lite:true}');
  ok(m.renders.length === 1, 'NO repinta si nada cambio (repintar cerraba el TradingView abierto)');
  ok(m.guardados.length === 1, 'ni pisa el cache');

  console.log('\nC) poll con un cambio real: repinta con la serie conservada');
  m = montar({ respuestas: [Object.assign({}, COMPLETO), Object.assign({}, LITE_CAMBIO)] });
  m.api.loadData();
  await esperar();
  m.api.loadData();
  await esperar();
  ok(m.renders.length === 2, 'repinta porque el total cambio');
  ok(m.renders[1].serie && m.renders[1].serie.length === 3, 'la respuesta lite hereda la serie de la carga completa');
  ok(m.guardados.length === 2 && m.guardados[1].serie.length === 3, 'y el cache queda completo, no mutilado');

  console.log('\nD) pasados 30 min vuelve a pedir el payload completo');
  m = montar({ respuestas: [Object.assign({}, COMPLETO), Object.assign({}, COMPLETO, { actualizado: 'a9' })] });
  m.api.loadData();
  await esperar();
  m.ahora += 31 * 60 * 1000;
  m.api.loadData();
  await esperar();
  ok(m.pedidos[1] === null, 'a los 31 min pide completo de nuevo (por el punto nuevo del historico)');

  console.log('\nE) backend viejo que ignora lite: todo sigue andando');
  m = montar({ respuestas: [Object.assign({}, COMPLETO), Object.assign({}, COMPLETO, { total: 200, actualizado: 'zz' })] });
  m.api.loadData();
  await esperar();
  m.api.loadData(); // pide lite pero el backend viejo devuelve TODO igual
  await esperar();
  ok(m.renders.length === 2 && m.renders[1].total === 200, 'una respuesta completa a un pedido lite se procesa normal');

  console.log('\nF) el poll conoce el horario de la bolsa (en UTC, sin zonas horarias)');
  m = montar({ respuestas: [] });
  var ma = m.api.mercadoAbierto;
  ok(ma(DateReal.UTC(2026, 7, 18, 15, 0)) === true, 'martes 15:00 UTC -> abierta');
  ok(ma(DateReal.UTC(2026, 7, 18, 5, 0)) === false, 'martes 05:00 UTC -> cerrada');
  ok(ma(DateReal.UTC(2026, 7, 15, 15, 0)) === false, 'sabado -> cerrada');
  ok(ma(DateReal.UTC(2026, 7, 18, 21, 15)) === true, 'martes 21:15 UTC -> aun abierta (invierno de NY)');
  ok(ma(DateReal.UTC(2026, 7, 18, 22, 0)) === false, 'martes 22:00 UTC -> cerrada');

  console.log('\nG) arranque lite-first: cache fresco y completo -> el primer pedido es lite');
  var CACHE_FULL = { total: 100, cuentas: [{ nombre: 'CS', valor: 100 }], serie: [1, 2, 3], bench: { valores: [7, 8, 9] }, serieGrupo: { valores: [4, 5, 6] }, liquidez: 5, actualizado: 'c0' };
  m = montar({ token: true, cache: { t: AHORA0 - 5 * 60 * 1000, data: Object.assign({ _completaMs: AHORA0 - 5 * 60 * 1000 }, CACHE_FULL) }, respuestas: [Object.assign({}, LITE_CAMBIO)] });
  await esperar();
  ok(m.pedidos.length === 1 && m.pedidos[0] && m.pedidos[0].lite === true, 'con cache de 5 min el arranque pide {lite:true}');
  ok(m.renders.length >= 1 && m.guardados.length === 1 && m.guardados[0].serie.length === 3, 'la respuesta lite hereda la serie del cache y se guarda');
  ok(!!m.guardados[0].bench && !!m.guardados[0].serieGrupo, 'bench y serieGrupo se re-adjuntan: el cache queda completo para el proximo arranque');

  console.log('\nG2) arranque con el cache pintado y una respuesta IGUAL: no repinta (19/10/2026, pasada de rendimiento)');
  // La huella arrancaba vacia: la primera respuesta repintaba el Inicio entero
  // —93 cambios en el DOM y el grafico— aunque trajera lo mismo que el cache,
  // que es lo normal con el mercado cerrado. El cache lo pinta pintarCache al
  // cargar (con el render real); aca solo se cuentan los renders posteriores.
  m = montar({ token: true, cache: { t: AHORA0 - 5 * 60 * 1000, data: Object.assign({ _completaMs: AHORA0 - 5 * 60 * 1000 }, CACHE_FULL) },
    respuestas: [{ total: 100, cuentas: [{ nombre: 'CS', valor: 100 }], liquidez: 5, actualizado: 'c1', lite: true }] });
  await esperar();
  ok(m.pedidos.length === 1 && m.pedidos[0] && m.pedidos[0].lite === true, 'pide lite, como en G');
  ok(m.renders.length === 0, 'la respuesta igual a lo pintado NO repinta: ' + m.renders.length + ' render(s)');
  ok(m.guardados.length === 0, 'ni reescribe el cache');
  m = montar({ token: true, cache: { t: AHORA0 - 5 * 60 * 1000, data: Object.assign({ _completaMs: AHORA0 - 5 * 60 * 1000 }, CACHE_FULL) },
    respuestas: [Object.assign({}, LITE_CAMBIO)] });
  await esperar();
  ok(m.renders.length === 1 && m.renders[0].total === 111, 'y una que cambio algo SI repinta');

  console.log('\nH) cache viejo (>30 min): el arranque pide completo, como siempre');
  m = montar({ token: true, cache: { t: AHORA0 - 31 * 60 * 1000, data: Object.assign({ _completaMs: AHORA0 - 31 * 60 * 1000 }, CACHE_FULL) }, respuestas: [Object.assign({}, COMPLETO)] });
  await esperar();
  ok(m.pedidos.length === 1 && m.pedidos[0] === null, 'primer pedido completo (args null): el grafico no se queda viejo');

  console.log('\nH2) guardado hace 5 min por un poll LITE, pero la ultima COMPLETA fue hace 40: completo (auditoria A14)');
  // Las respuestas lite tambien se guardan. Con la hora del guardado, cada
  // reapertura dentro de los 30 min reiniciaba el reloj y la completa se
  // postergaba sin fin: el punto de hoy de la serie no llegaba nunca.
  m = montar({ token: true, cache: { t: AHORA0 - 5 * 60 * 1000, data: Object.assign({ _completaMs: AHORA0 - 40 * 60 * 1000 }, CACHE_FULL) }, respuestas: [Object.assign({}, COMPLETO)] });
  await esperar();
  ok(m.pedidos.length === 1 && m.pedidos[0] === null, 'manda la hora de la ultima completa, no la del ultimo guardado');
  m = montar({ token: true, cache: { t: AHORA0 - 5 * 60 * 1000, data: Object.assign({}, CACHE_FULL) }, respuestas: [Object.assign({}, COMPLETO)] });
  await esperar();
  ok(m.pedidos.length === 1 && m.pedidos[0] === null, 'un cache de antes de este arreglo (sin la hora de la completa) carga completo');
  m = montar({ respuestas: [Object.assign({}, COMPLETO), Object.assign({}, LITE_CAMBIO)] });
  m.api.loadData();
  await esperar();
  m.ahora += 60000;
  m.api.loadData();
  await esperar();
  ok(m.guardados.length === 2 && m.guardados[1]._completaMs === AHORA0, 'un guardado lite lleva la hora de la ultima COMPLETA, no la suya: ' + m.guardados[1]._completaMs);

  console.log('\nI) cache fresco pero sin bench/serieGrupo (anterior a v63): completo, conservador');
  m = montar({ token: true, cache: { t: AHORA0 - 5 * 60 * 1000, data: { total: 100, cuentas: [{ nombre: 'CS', valor: 100 }], serie: [1, 2, 3], liquidez: 5, actualizado: 'c2', lite: true } }, respuestas: [Object.assign({}, COMPLETO)] });
  await esperar();
  ok(m.pedidos.length === 1 && m.pedidos[0] === null, 'sin bench en el cache no se arriesga: pide completo');

  console.log('\nJ) sin cache: el arranque pide completo (el caso de siempre)');
  m = montar({ token: true, respuestas: [Object.assign({}, COMPLETO)] });
  await esperar();
  ok(m.pedidos.length === 1 && m.pedidos[0] === null, 'sin cache local, completo');

  console.log('\nK) sin clave, o con la que el servidor rechazo, no se pide nada (auditoria A15)');
  m = montar({ sinClave: true, respuestas: [Object.assign({}, COMPLETO)] });
  m.api.loadData();
  await esperar();
  ok(m.pedidos.length === 0, 'sin clave el poll no sale (y la pantalla no dice "la clave guardada ya no sirve" a quien no guardo ninguna)');
  m.api.rechazarClave('una-vieja');   // habia una rechazada y despues se borro la clave
  m.api.loadData();
  await esperar();
  ok(m.pedidos.length === 0, 'tampoco cuando la rechazada era otra y ahora no hay ninguna');
  m = montar({ respuestas: [Object.assign({}, COMPLETO), Object.assign({}, COMPLETO)] });
  m.api.rechazarClave('tok');           // lo que hace apiCall con un {error:'auth'}
  m.api.loadData();
  await esperar();
  ok(m.pedidos.length === 0, 'con la clave rechazada no se vuelve a mandar cada minuto (sumaba al freno por IP)');
  m.token = 'tok-nueva';
  m.api.loadData();
  await esperar();
  ok(m.pedidos.length === 1 && m.renders.length === 1, 'con una clave nueva vuelve a pedir');

  console.log('\nL) una respuesta VIEJA que llega tarde no pisa a una nueva (auditoria A14)');
  // El poll sale, Guzman registra una compra, la recarga de la compra pinta
  // los numeros nuevos... y la respuesta del poll, que salio antes, llegaba
  // despues y pintaba (y guardaba) la posicion y el cash de antes.
  var VIEJO = Object.assign({}, COMPLETO, { total: 100, actualizado: 'antes' });
  var NUEVO = Object.assign({}, COMPLETO, { total: 150, actualizado: 'despues' });
  m = montar({ respuestas: [VIEJO, NUEVO], demoras: [40, 5] });
  m.api.loadData();                     // el poll (tarda 40 ms)
  m.api.loadData();                     // la recarga de la compra (tarda 5)
  await esperar();
  ok(m.renders.length === 1 && m.renders[0].total === 150, 'se pinta la nueva y la vieja se descarta: ' + m.renders.map(function (d) { return d.total; }).join(','));
  ok(m.guardados.length === 1 && m.guardados[0].total === 150, 'y el cache queda con la nueva');
  m = montar({ respuestas: [VIEJO, NUEVO], demoras: [5, 10] });
  m.api.loadData();
  m.api.loadData();
  await esperar();
  ok(m.renders.length === 2 && m.renders[1].total === 150, 'en orden, las dos se pintan como siempre');
  m = montar({ respuestas: [{ __falla: { message: 'Could not reach the server' } }, NUEVO], demoras: [40, 5] });
  m.api.loadData();
  m.api.loadData();
  await esperar();
  ok(m.renders.length === 1 && m.renders[0].total === 150 && !(m.avisos || []).length, 'un fallo VIEJO tampoco tapa datos nuevos con un aviso de error: ' + JSON.stringify(m.avisos || []));

  console.log('\nM) el PRIMER pedido de la apertura tambien lleva su numero (9/10/2026, auditoria)');
  // El que sale solo al cargar el archivo (arranque con clave). Con cargaSeq
  // declarado despues de esa linea salia con NaN: su respuesta se aceptaba
  // aunque llegara tarde y nunca apagaba el "updating".
  m = montar({ token: true, respuestas: [VIEJO, NUEVO], demoras: [40, 5] });
  m.api.loadData();                     // una compra antes de que vuelva el primero
  await esperar();
  ok(m.renders.length === 1 && m.renders[0].total === 150, 'la respuesta del arranque que llega tarde no pisa a la nueva: ' + m.renders.map(function (d) { return d.total; }).join(','));
  ok(m.guardados.length === 1 && m.guardados[0].total === 150, 'ni se guarda en el cache');
  ok(m.api.estadoCarga().actualizando === false, '"updating" se apaga');
  m = montar({ token: true, respuestas: [Object.assign({}, COMPLETO)] });
  await esperar();
  var ec = m.api.estadoCarga();
  ok(ec.seq === 1 && ec.aceptada === 1, 'el pedido del arranque es el numero 1 y queda aceptado: ' + JSON.stringify(ec));
  ok(ec.actualizando === false, 'y su respuesta apaga "updating" (antes quedaba prendido hasta el sondeo siguiente)');

  console.log('\nN) el servidor avisa que mando algo viejo: se vuelve a preguntar a los segundos (5/12/2026)');
  // "Por que demora tanto en actualizar el total value": el Worker contesta al
  // instante con lo guardado y arma el nuevo atras; la app lo veia recien en
  // el sondeo siguiente (1 min con la bolsa abierta, 5 cerrada).
  // Una copia por uso: la app le SACA la marca al objeto que recibe.
  var viejoMarcado = function () { return Object.assign({}, COMPLETO, { total: 100, actualizado: 'v1', refrescando: true }); };
  var FRESCO = { total: 123, cuentas: [{ nombre: 'CS', valor: 123 }], liquidez: 5, actualizado: 'v2', lite: true };
  m = montar({ respuestas: [viejoMarcado(), FRESCO] });
  m.api.loadData();
  await esperar();
  ok(m.renders.length === 1 && m.renders[0].total === 100, 'lo viejo se pinta igual, al instante');
  ok(m.renders[0].refrescando === undefined && m.guardados[0].refrescando === undefined, 'la marca no llega al render ni al cache local');
  ok(m.api.estadoCarga().actualizando === true, '"updating" sigue prendido: el numero bueno todavia no llego');
  var pend = reintentosPendientes(m);
  ok(pend.length === 1 && pend[0].ms === 3000, 'queda UN reintento programado, a los 3 s: ' + pend.map(function (t) { return t.ms; }).join(','));
  dispararReintento(m);
  await esperar();
  ok(m.pedidos.length === 2 && m.pedidos[1] && m.pedidos[1].lite === true, 'el reintento pide lite (la serie ya vino)');
  ok(m.renders.length === 2 && m.renders[1].total === 123, 'y pinta el total nuevo');
  ok(m.api.estadoCarga().actualizando === false && reintentosPendientes(m).length === 0, 'con la respuesta fresca se apaga "updating" y no queda nada programado');

  console.log('\nN2) si sigue viejo insiste a los 5 y a los 8 s, y despues se rinde (el sondeo normal sigue)');
  var marcado = function (a) { return { total: 100, cuentas: [{ nombre: 'CS', valor: 100 }], liquidez: 5, actualizado: a, lite: true, refrescando: true }; };
  m = montar({ respuestas: [viejoMarcado(), marcado('w2'), marcado('w3'), marcado('w4'), marcado('w5')] });
  m.api.loadData();
  await esperar();
  var esperas = [];
  for (var iN = 0; iN < 3; iN++) {
    esperas.push(reintentosPendientes(m)[0].ms);
    dispararReintento(m);
    await esperar();
  }
  ok(esperas.join(',') === '3000,5000,8000', 'las tres esperas: ' + esperas.join(','));
  ok(m.pedidos.length === 4 && reintentosPendientes(m).length === 0, 'cuatro pedidos en total y ninguno mas programado: ' + m.pedidos.length);
  ok(m.api.estadoCarga().actualizando === false, 'al rendirse apaga "updating"');
  ok(m.renders.length === 1, 'y como nada cambio, no repinto ni una vez de mas');
  m.api.loadData();                     // el sondeo del minuto, todavia viejo
  await esperar();
  ok(reintentosPendientes(m).length === 0, 'el sondeo siguiente, si sigue viejo, no reabre la tanda de reintentos');

  console.log('\nN3) un pedido que sale en el medio manda; y en segundo plano no se pide');
  m = montar({ respuestas: [viejoMarcado(), Object.assign({}, FRESCO), Object.assign({}, FRESCO)] });
  m.api.loadData();
  await esperar();
  var viejoTimer = reintentosPendientes(m)[0];
  m.api.loadData();                     // una compra, o volver a la app
  await esperar();
  viejoTimer.f();                       // el reintento viejo llega tarde
  await esperar();
  ok(m.pedidos.length === 2, 'el reintento de un pedido que ya fue superado no pide nada: ' + m.pedidos.length);
  m = montar({ respuestas: [viejoMarcado(), Object.assign({}, FRESCO)] });
  m.api.loadData();
  await esperar();
  m.doc.visibilityState = 'hidden';
  dispararReintento(m);
  await esperar();
  ok(m.pedidos.length === 1 && m.api.estadoCarga().actualizando === false, 'con la app en segundo plano no pide, y no deja "updating" colgado');

  console.log('\n' + asserts + ' asserts, ' + fallos + ' fallas');
  process.exit(fallos ? 1 : 0);
})();
