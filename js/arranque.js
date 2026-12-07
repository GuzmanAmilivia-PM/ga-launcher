// Ojito de privacidad, carga de datos, poll de 60 s
// ---------- Ojito de privacidad ----------
document.getElementById('eyeBtn').onclick = function () {
montosOcultos = !montosOcultos;
try { localStorage.setItem('ga_montos_ocultos', montosOcultos ? '1' : '0'); } catch (e) {}
pintarOjo();
if (lastData) render(lastData);
if (lastAcc && lastAccData) renderAccount(lastAcc, lastAccData);
if (lastOps) renderOperaciones(lastOps);
// La ficha desplegada de una posicion: los sondeos no la tocan (para no
// cerrarla), asi que sus montos quedaban a la vista con el ojo cerrado.
if (typeof repintarDetalle === 'function') repintarDetalle();
// Los paneles lentos tambien obedecen al ojito (auditoria 19/08/2026): sin
// esto, si los extras no viajaron en el ultimo payload, Dividendos, Aportes
// y Analisis seguian mostrando los montos con el ojo cerrado. Se repinta
// desde el cache local (siempre tiene lo ultimo pintado); la bandera evita
// tapar un error o un spinner con datos viejos.
function repintarPanel(cargado, clave, render) {
var c = cargado && cacheLeer(clave);
if (c) render(c.data);
}
repintarPanel(divCargado, 'ga_cache_div', renderDividendos);
repintarPanel(apoCargado, 'ga_cache_apo', renderAportes);
repintarPanel(anaCargado, 'ga_cache_ana', renderAnalisis);
};
pintarOjo();

// ---------- Carga de datos ----------
buildRangeBar('rangeBar');
buildRangeBar('rangeBarBig');
buildModoBar('modoBar');
buildModoBar('modoBarBig');
buildTradeForm();
buildCashForm();
// El presupuesto del poll se declara ANTES del arranque: la primera llamada a
// loadData sale de la linea de abajo, y con las declaraciones despues (como
// estaban) esa llamada corria con los dos undefined — "completa al abrir"
// quedaba librado a un NaN, y un cache viejo de dias arrancaba lite igual.
var CARGA_COMPLETA_MS = 30 * 60 * 1000;
var ultimaCargaCompleta = 0;
var avisoDelPoll = false;   // el banner del Inicio lo puso un poll fallido
// El numero de cada pedido (A14, ver loadData) tambien va ACA (9/10/2026,
// auditoria): declarado abajo, junto a loadData, el primer pedido de la
// apertura salia con cargaSeq sin valor (NaN). Esa respuesta se aceptaba
// aunque llegara despues de una mas nueva —una compra hecha antes de que
// volviera pintaba la posicion de antes y la guardaba— y nunca apagaba el
// "updating" del renglon Today.
var cargaSeq = 0, cargaAceptada = 0;
// Volver a preguntar cuando el servidor avisa que mando algo viejo (5/12/2026,
// pedido de Guzman: "por que demora tanto en actualizar el total value").
// El Worker contesta al instante con lo que tiene guardado y arma el nuevo
// por atras, que tarda 2 o 3 segundos; la app no se enteraba y lo veia recien
// en el sondeo siguiente: un minuto con la bolsa abierta, cinco cerrada. Ahora
// esa respuesta viaja marcada (`refrescando`, Datos.js del Worker) y se vuelve
// a pedir a los 3 s; si sigue viejo, a los 5 y a los 8 mas. Tres intentos y
// basta: si el recalculo no sale (Finnhub caido), el sondeo normal sigue ahi.
// La cuenta se reinicia con la primera respuesta que NO viene marcada.
// Tambien van aca arriba: el primer loadData sale antes de que corra el resto.
var REINTENTOS_MS = [3000, 5000, 8000];
var reintentosSeguidos = 0, reintentoTimer = null;

// Lo ultimo pintado en Banking y en los formularios (7/12/2026): render() no
// los rehace si no cambio nada. Tambien antes del primer pintado.
var cashFirma = null, cashFormFirma = null, symbolsFirma = null;
var ultimaHuella = '';
// Pintado instantáneo: al abrir se muestran los últimos datos vistos
// (guardados en este dispositivo) y el refresco real corre por atrás.
function pintarCache() {
  var c = cacheLeer('ga_cache_data');
  if (!c || !c.data.cuentas) return false;
  render(c.data);
  // La huella de lo pintado (19/10/2026, pasada de rendimiento): sin esto
  // arrancaba vacia y la primera respuesta repintaba el Inicio entero —93
  // cambios en el DOM y el grafico— aunque trajera exactamente lo guardado,
  // que es lo normal con el mercado cerrado (de noche y el finde, cuando mas
  // se abre la app). Una carga completa repinta igual: la serie no entra en
  // la huella (ver loadData).
  ultimaHuella = huellaDatos(c.data);
  // Arranque lite-first (R4): si el cache pintado es fresco (<30 min) y trae
  // el juego completo (serie + bench + serieGrupo), cuenta como "ultima carga
  // completa": la primera llamada sale lite (~80% menos payload) y el grafico
  // usa la serie que ya se pinto. La completa llega sola cuando el cache
  // cumpla los 30 min. Sin bench o sin serieGrupo no se arriesga: carga
  // completa como siempre (un cache anterior a v63 no los guardaba).
  // La hora es la de la ultima carga COMPLETA (`_completaMs`), no la del
  // ultimo guardado (24/09/2026, auditoria A14): las respuestas lite tambien
  // se guardan, y con `c.t` cada reapertura dentro de los 30 min reiniciaba
  // el reloj — la completa (el punto de hoy de la serie, los extras) se podia
  // postergar sin fin. Un cache sin el campo carga completa, como antes de v63.
  var tCompleta = Number(c.data._completaMs) || 0;
  if (tCompleta && (Date.now() - tCompleta) < CARGA_COMPLETA_MS &&
      c.data.serie && c.data.serie.length && c.data.bench && c.data.serieGrupo) {
    ultimaCargaCompleta = tCompleta;
  }
  pintarBadges('cache');
  return true;
}
// Las noticias tambien salen de lo guardado (23/09/2026): la tarjeta del mundo
// del Inicio aparece con la app y no segundos despues (vistas.js).
if (getApiToken()) { pintarCache(); pintarNoticiasCache(); loadData(); } else { mostrarLock(); }
// La suscripcion push se revisa al abrir (9/10/2026, watchlist.js): sigue
// viva, o se rehace. Despues del primer pedido, para no competir con el; con
// la app bloqueada espera al desbloqueo (seguridad.js la llama ahi).
if (typeof revisarPush === 'function') setTimeout(function () { if (!appBloqueada) revisarPush(); }, 2500);
// En pantalla ancha el carrusel del Inicio se despliega y los tres paneles se
// ven de una: Dividendos y Aportes hay que pedirlos, porque su carga colgaba
// del gesto de deslizar (paneles.js). En el telefono esto no hace nada.
if (typeof cargarPanelesDeEscritorio === 'function') cargarPanelesDeEscritorio();
function render(data) {
hideSplash();
  try {
lastData = data;
animarTotal(document.getElementById('total'), data.total);
pintarKpis(data);
pintarHoy(data);
document.getElementById('liquidezVal').textContent = fmt(data.liquidez);
document.getElementById('liquidezPct').textContent = (data.liquidezPct ? (data.liquidezPct * 100).toFixed(2) : '0') + '%';
// La lista de cuentas del Inicio se fue el 02/09/2026 ("para mi esa info no
// va ahi"). El valor por cuenta NO se perdio: pasa a la leyenda de la torta
// de Portfolio, que ademas ya era el otro camino para abrir cada cuenta.
// Las noticias del mundo del pie del Inicio. Se piden DESPUES de pintar y como
// mucho cada media hora (pedirNoticias filtra solo): el pedido lee los feeds de
// seis medios y es de los lentos, asi que no puede competir con el payload del
// arranque, que es el momento mas sensible de la app. La tarjeta nace
// escondida y aparece cuando el dato llega.
if (typeof pedirNoticias === 'function') setTimeout(pedirNoticias, 1200);
document.getElementById('cashTotal').textContent = fmt(data.liquidez);
// La fecha del corte de BTG viene en el payload (29/10/2026, B3): se anota
// ANTES de pintar, asi el "last snapshot" sale sin pedir `btg` aparte.
if (data.btgCorte) btgAnotarCorte(data.btgCorte);
// Cada cuenta abre su pagina (23/09/2026, auditoria general): Itau y BTG solo
// se alcanzaban desde la torta de Portfolio, y Banking —donde uno las busca—
// las listaba sin llevar a ningun lado. Volver regresa a Banking.
// La firma es el HTML de cada fila: el monto pasa por fmt(), asi que el ojito
// entra en ella, igual que la fecha del corte de BTG.
var filasCash = data.cuentas.map(function (c) {
var acc = accountByName(c.nombre);
// BTG con la fecha de su corte (9/10/2026, bancos.js): su saldo es el de fin de mes.
var asOf = (acc && acc.key === 'BTG' && typeof btgAsOfHtml === 'function') ? btgAsOfHtml() : '';
return { acc: acc, html: '<span>' + esc(nombrePlataforma(c.nombre)) + asOf + '</span><span>' + fmt(c.liquido) + (acc ? '<span class="chev">&rsaquo;</span>' : '') + '</span>' };
});
var firmaCash = JSON.stringify(filasCash.map(function (f) { return f.html; }));
if (firmaCash !== cashFirma) {
var cashListEl = document.getElementById('cashList');
cashListEl.innerHTML = '';
filasCash.forEach(function (f) {
var acc = f.acc;
var row = document.createElement('div');
row.className = 'row' + (acc ? ' clickable' : '');
row.innerHTML = f.html;
if (acc) { row.onclick = function () { showAccount(acc, 'cash'); }; if (typeof hacerTocable === 'function') hacerTocable(row); }
cashListEl.appendChild(row);
});
cashFirma = firmaCash;
}
// El selector de cuentas depende solo de los nombres.
var firmaForm = JSON.stringify(data.cuentas.map(function (c) { return c.nombre; }));
if (firmaForm !== cashFormFirma) { buildCashForm(data.cuentas); cashFormFirma = firmaForm; }
// Avisos de la sincronizacion automatica de las 8:00: como corre sola y se
// traga los errores, sin esto un broker podia quedar dias sin sincronizar
// y los datos se veian normales.
var sa = document.getElementById('syncAviso');
if (sa) {
var avs = data.avisosSync || [];
if (avs.length) {
sa.innerHTML = avs.map(function (m) { return '<div class="tmsg err">&#9888; ' + esc(m) + '</div>'; }).join('');
sa.style.display = '';
} else {
sa.style.display = 'none';
sa.innerHTML = '';
}
}
fullSerie = data.serie;
currentTotal = data.total;
// El grafico va aparte: si Chart.js no cargo (o falla), antes se llevaba
// puesto todo lo que venia despues — posiciones, precios y el auto-sync de
// Binance quedaban sin pintar. Ahora falla solo el grafico.
try {
// El indice y la serie del grupo se aplican siempre que vengan en el payload
// (aplicarBench/aplicarGrupo son defensivos: una respuesta sin el dato no
// borra el que estaba alineado). Antes los lite se salteaban, pero desde v63
// el cache local guarda bench y serieGrupo re-adjuntados, y al arrancar del
// cache hay que aplicarlos o el panel de Aportes queda sin comparacion. No se
// dibujan en este grafico — los usa la comparacion del panel de Aportes.
aplicarBench(data); aplicarGrupo(data);
drawLineChart(filterSerie(currentRangeDias));
updateRangePct();
renderEvoMini();
} catch (eChart) {
// El aviso va donde SE VE. Antes iba al primer `.chartbox` del documento, que
// desde v92 es la caja de Evolucion y arranca PLEGADA: con el grafico cerrado
// —el estado por omision— el error se escribia en un div oculto, la app se
// veia normal y no decia nada. Peor: reemplazaba el <canvas>, asi que al
// expandir despues tiraba otra excepcion, esa sin try alrededor.
// Auditoria del 23/08/2026.
var cb = document.getElementById('evoMini');
if (cb) cb.innerHTML = '<span class="evomini-vacio">Could not draw the chart.</span>';
}
aplicarSparks(data);
if (typeof dejarHoldingsEnEspera !== 'function' || !dejarHoldingsEnEspera(data.topHoldings)) renderHoldings(data.topHoldings);
if (typeof cargarIndices === 'function') cargarIndices();
// R1: si el payload trajo los agregados de los paneles ya calculados, se
// aplican aca (despues de fullSerie/serieGrupo: la comparacion los usa).
if (data.extras) aplicarExtras(data.extras);
// Los aportes se piden solos si no llegaron (23/09/2026, auditoria general,
// punto 16). El "pp vs S&P" del Inicio se esconde a proposito sin la lista
// (pintarVsBench), y la lista solo llegaba con los extras de una carga
// completa con el cache del servidor caliente, o al deslizar hasta el panel
// de Aportes. Con el arranque liviano no llegaba nunca: la linea faltaba en
// muchas aperturas. getAportes sale del cache de 6 h del Worker o de su copia
// en la base, no le pide nada a los brokers. Despues de pintar, como las
// noticias: no compite con el arranque.
pedirAportesSiFalta();
// Se abrio tocando la notificacion del corte de BTG (./#btg, 30/09/2026):
// despues del pintado, para que el Inicio no le pase por encima.
if (typeof btgAbrirSiLoPidio === 'function' && getApiToken()) btgAbrirSiLoPidio();
if (typeof ajustarAlturaDeck === 'function') ajustarAlturaDeck();
var firmaSym = JSON.stringify((data.posiciones || []).map(function (p) { return p.symbol; }));
if (firmaSym !== symbolsFirma) { actualizarSymbols(); symbolsFirma = firmaSym; }
if (document.getElementById('view-portafolio').style.display !== 'none') renderPortafolio();
// La lista completa de Posiciones se repinta igual que Portafolio: solo si
// está a la vista (el poll de 60 s trae precios nuevos y la tabla los muestra).
// PERO no mientras haya un detalle abierto: renderPosiciones vacía el tbody y
// destruía el gráfico de TradingView que estabas mirando antes del minuto
// (auditoría 31/08/2026). Los precios de esa pasada se pierden; el poll
// siguiente repinta apenas se cierre el detalle.
var vPos = document.getElementById('view-posiciones');
if (vPos && vPos.style.display !== 'none') {
  var posBody = document.getElementById('posBody');
  var detEnPosiciones = (typeof detalleAbierto !== 'undefined') && detalleAbierto &&
    detalleAbierto.det && posBody && posBody.contains(detalleAbierto.det);
  if (!detEnPosiciones) renderPosiciones();
}
// La Watchlist de escritorio lista tambien las posiciones (5/12/2026): con
// precios nuevos se repinta, si esta a la vista (watchlist.js).
if (typeof wlAlLlegarPrecios === 'function') wlAlLlegarPrecios();
bnbAutoSync();
  } catch(e) {
    document.getElementById('total').textContent = '—';
    avisoInicio('&#9888; The screen could not be rendered. Close and reopen the app; if it keeps happening, send a screenshot of Diagnostics.');
    try { console.error('render:', e); } catch (e2) {}
  } }
  // Los aportes: si todavia no llegaron, o si lo que hay quedo viejo porque se
  // registro algo (invalidarAportes, paneles.js). cargarAportes no pide si la
  // copia local tiene menos de media hora.
  function pedirAportesSiFalta() {
    function falta() { return (typeof apoCargado !== 'undefined' && !apoCargado) || (typeof aportesViejos !== 'undefined' && aportesViejos); }
    if (!falta() || typeof cargarAportes !== 'function' || !getApiToken()) return;
    setTimeout(function () { if (falta()) cargarAportes(); }, 1500);
  }
  // El poll de 60 s pide el payload SIN la serie histórica ({lite:true}): la
  // serie es un punto por día desde el inicio y era ~80% de lo que viajaba,
  // para un gráfico que no cambia en un minuto. La carga completa corre al
  // abrir —salvo cache fresco y completo, ver pintarCache— y después a lo
  // sumo cada 30 min (por si el histórico sumó el punto del día). Un backend
  // viejo ignora el argumento y manda todo: compatible.
  // (CARGA_COMPLETA_MS / ultimaCargaCompleta / ultimaHuella se declaran arriba
  // del arranque, que las usa antes de que esta zona del archivo ejecute.)
  // Huella del payload sin los campos que cambian solos en cada respuesta.
  // Con claves ORDENADAS: la respuesta lite trae las claves en otro orden (la
  // serie se le agrega al final), y un stringify directo daria huellas
  // distintas para datos iguales — o sea, repintaria siempre.
  // La serie (y sus gemelas alineadas bench/serieGrupo) queda AFUERA de la
  // huella: solo viaja en la carga completa —que repinta siempre, ver
  // vinoSerie en loadData— y serializar ~100 KB en cada poll era puro CPU.
  function huellaDatos(d) {
    function estable(v, esRaiz) {
      if (v === null || typeof v !== 'object') return JSON.stringify(v);
      if (Object.prototype.toString.call(v) === '[object Array]') {
        return '[' + v.map(function (x) { return estable(x, false); }).join(',') + ']';
      }
      return '{' + Object.keys(v).sort().filter(function (k) {
        if (k === 'actualizado' || k === 'lite' || k === '_completaMs') return false;
        // extras (R1) tampoco entra: solo viaja en cargas completas (que
        // repintan siempre) y serializarlo en cada poll seria puro CPU.
        if (esRaiz && (k === 'serie' || k === 'bench' || k === 'serieGrupo' || k === 'extras')) return false;
        return true;
      }).map(function (k) {
        return JSON.stringify(k) + ':' + estable(v[k], false);
      }).join(',') + '}';
    }
    return estable(d, true);
  }
  // La marca "updating" del renglon Today (tablero.js) sigue a este pedido:
  // se prende al salir y se apaga con la respuesta, buena o mala.
  function finActualizando() {
    datosActualizando = false;
    pintarHoraDato(lastData);
  }
  // El reintento de una respuesta marcada `refrescando` (ver REINTENTOS_MS).
  // Mientras espera, "updating" queda prendido: lo que hay en pantalla todavia
  // no es el numero bueno. Si en el medio salio otro pedido (una compra, el
  // sondeo, volver a la app), ese manda y este no hace nada. Con la app en
  // segundo plano no se pide: al volver, visibilitychange carga de nuevo.
  function programarReintento(mio) {
    clearTimeout(reintentoTimer);
    var espera = REINTENTOS_MS[reintentosSeguidos++];
    reintentoTimer = setTimeout(function () {
      if (mio !== cargaSeq) return;
      if (document.visibilityState !== 'visible') { finActualizando(); return; }
      loadData(true);
    }, espera);
  }
  // El orden de las respuestas (24/09/2026, auditoria A14): loadData tiene una
  // docena de llamadores y ninguna guarda. Un poll que salio ANTES de una
  // compra y volvia DESPUES pintaba la posicion y el cash de antes de la
  // compra, y los guardaba. Cada pedido lleva su numero: una respuesta mas
  // vieja que la ultima aceptada se descarta, y la marca "updating" la apaga
  // solo el pedido mas nuevo. (cargaSeq y cargaAceptada se declaran arriba,
  // antes del primer loadData.)
  // 'auto' = lo pidio la app sola (el sondeo, el reintento, volver a la app).
  // Sin el, viene de algo que hizo Guzman —un deposito, una operacion, el Sync,
  // editar una plataforma— y lo que no viaja en este pedido se da por viejo:
  // los aportes y el estado de los brokers (7/12/2026). El primero de la
  // apertura tampoco cuenta: todavia no hizo nada.
  function loadData(auto){
    var tok = getApiToken();
    if (!tok || tok === claveRechazada) return;   // ver claveRechazada (nucleo.js)
    if (auto !== true && cargaSeq > 0) {
      if (typeof invalidarAportes === 'function') invalidarAportes();
      if (typeof vencerEstadoBrokers === 'function') vencerEstadoBrokers();
    }
    var mio = ++cargaSeq;
    var completa = !fullSerie || !fullSerie.length || (Date.now() - ultimaCargaCompleta > CARGA_COMPLETA_MS);
    datosActualizando = true;
    pintarHoraDato(lastData);
    google.script.run.withFailureHandler(function(err){
      if (mio === cargaSeq) finActualizando();
      if (mio < cargaAceptada) return;   // ya hay algo mas nuevo en pantalla
      // OJO con el orden: cuando el servidor rechaza la clave, apiCall ya
      // llamo a mostrarLock() y la pantalla para escribir la clave nueva
      // ESTA arriba. Un hideSplash() aca la tapaba de inmediato, asi que
      // Guzman veia el aviso y los datos viejos sin ninguna forma de
      // escribir la clave: la app pedia algo y se lo escondia en el mismo
      // suspiro. Se pasaba la tarde cambiando una clave que nunca llegaba
      // a entrar (31/08/2026).
      if (err && err.auth) { pintarBadges('error'); return; }
      hideSplash();
      // Con datos ya pintados (del caché), un fallo no rompe la vista: se
      // avisa y quedan los últimos datos guardados.
      pintarBadges('error');
      if (lastData) {
        // El aviso DICE la causa. Antes decia "No connection to the server"
        // para CUALQUIER fallo, ignorando el error que acababa de recibir:
        // un rechazo de origen, una clave vencida o un freno por demasiados
        // pedidos se veian los tres como "no hay senal". Guzman cambio la
        // clave varias veces peleando contra un mensaje que no tenia nada
        // que ver con lo que pasaba (31/08/2026). Un aviso que miente sobre
        // la causa es peor que uno feo: manda a arreglar lo que no esta roto.
        var motivo = (err && err.message) ? String(err.message) : '';
        avisoDelPoll = true;
        avisoInicio('&#9888; ' + esc(motivo || 'Could not reach the server') +
          ' &mdash; showing the last saved data.');
        return;
      }
      var t=document.getElementById('total'); if(t){ t.textContent='ERR: '+err.message; }
    }).withSuccessHandler(function(data){
      // La marca se saca ANTES de todo lo demas: no es un dato de la cartera,
      // asi que no entra en la huella (repintaria por nada) ni en el cache
      // local (el arranque siguiente no puede nacer "refrescando").
      var refrescando = !!(data && data.refrescando);
      if (data) delete data.refrescando;
      if (!refrescando) reintentosSeguidos = 0;
      if (mio === cargaSeq) {
        if (refrescando && reintentosSeguidos < REINTENTOS_MS.length) programarReintento(mio);
        else finActualizando();
      }
      if (!data) return;
      if (mio < cargaAceptada) return;   // una respuesta vieja que llego tarde
      cargaAceptada = mio;
      var vinoSerie = !!(data.serie && data.serie.length);
      if (vinoSerie) ultimaCargaCompleta = Date.now();
      else {
        // Respuesta lite: la serie no viajó, se conserva la última. Bench y
        // serieGrupo tampoco viajan y siguen valiendo (la serie no cambió):
        // se re-adjuntan para que el cache local quede COMPLETO — es lo que
        // habilita el arranque lite-first de la próxima apertura.
        data.serie = fullSerie;
        if (lastData) {
          if (!data.bench && lastData.bench) data.bench = lastData.bench;
          if (!data.serieGrupo && lastData.serieGrupo) data.serieGrupo = lastData.serieGrupo;
          // Los cierres del mini-grafico (V6) tampoco viajan en el lite y
          // siguen valiendo. Faltaba re-adjuntarlos y por eso el cache local
          // quedaba SIN ellos: al reabrir la app, la columna "Mes" salia vacia
          // hasta que tocara una carga completa (hasta media hora despues).
          // La defensa de aplicarSparks vive solo en memoria y el cache la
          // saltea. Auditoria del 22/08/2026.
          if (!data.sparks && lastData.sparks) data.sparks = lastData.sparks;
        }
      }
      var av = document.getElementById('autoAviso');
      // El aviso que puso un poll fallido se apaga con la PRIMERA respuesta
      // buena, sea cual sea su texto. Antes solo se limpiaba si decia
      // "No connection", asi que un "the server took too long" quedaba
      // pegado para siempre contradiciendo los datos vivos de abajo
      // (auditoria 31/08/2026).
      if (av && (avisoDelPoll || av.innerHTML.indexOf('No connection') !== -1)) {
        av.style.display='none'; av.innerHTML='';
      }
      avisoDelPoll = false;
      pintarBadges('ok');
      // Si nada cambió, no se toca el DOM: el poll dejaba de lado la batería,
      // parpadeaba la pantalla y cerraba el gráfico de TradingView que
      // estuvieras mirando, para pintar exactamente lo mismo. Una respuesta
      // CON serie (carga completa) repinta siempre: la serie no entra en la
      // huella y puede haber sumado el punto del día.
      var h = huellaDatos(data);
      if (h === ultimaHuella && !vinoSerie) {
        // Un Sync sin cambios no repinta, pero los aportes se piden igual.
        if (typeof aportesViejos !== 'undefined' && aportesViejos) pedirAportesSiFalta();
        return;
      }
      ultimaHuella = h;
      data._completaMs = ultimaCargaCompleta;   // ver pintarCache
      cacheGuardar('ga_cache_data', data);
      render(data);
    }).getPortfolioData(completa ? null : { lite: true });
  }
// Poll adaptativo: cada 60 s con la bolsa de EE.UU. abierta, cada 5 min
// cerrada. De noche pedia datos cada minuto igual que a las 15:00 de un dia de
// rueda — puro gasto de bateria y de cuota para precios congelados (la cripto
// se mueve 24/7, por eso cerrado no es "nunca": es 5 min). La franja se evalua
// en UTC, 13:00-21:30 de lunes a viernes: cubre la rueda de NY completa en
// horario de verano y de invierno sin meterse con zonas horarias.
var POLL_ABIERTO_MS = 60000, POLL_CERRADO_MS = 5 * 60000;
function mercadoAbierto(ahora) {
  var d = new Date(ahora);
  var dia = d.getUTCDay();
  if (dia === 0 || dia === 6) return false;
  var min = d.getUTCHours() * 60 + d.getUTCMinutes();
  return min >= 13 * 60 && min <= 21 * 60 + 30;
}
var ultimoPoll = Date.now();
setInterval(function () {
  if (document.visibilityState !== 'visible') return;
  var intervalo = mercadoAbierto(Date.now()) ? POLL_ABIERTO_MS : POLL_CERRADO_MS;
  if (Date.now() - ultimoPoll < intervalo - 500) return;
  ultimoPoll = Date.now();
  loadData(true);
}, 60000);
document.addEventListener('visibilitychange', function(){ if(document.visibilityState==='visible'){ ultimoPoll = Date.now(); loadData(true);
  // Volver a la app es "abrirla" en iOS, que la mantiene viva dias. Si al
  // volver se re-bloqueo, la revision la hace el desbloqueo.
  if (typeof revisarPush === 'function' && !appBloqueada) revisarPush(); } });
