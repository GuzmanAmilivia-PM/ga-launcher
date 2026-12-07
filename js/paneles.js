// Deck deslizable, cache local, dividendos y aportes
// ---------- Torta: alternar por cuenta / por tipo ----------
// active-acento, no active-compra: este selector no es un compra/venta y
// usaba prestada la clase verde de Trades — salía SIEMPRE verde sin importar
// la paleta elegida (reporte de Guzmán, 26/08/2026, con captura).
// Desde el 21/11/2026 son dos burbujas (.ranpill) al pie de la tarjeta, y cual
// esta encendida lo marca renderPortafolio (vistas.js) con .active a partir
// de pieModo: aca ya no se toca ninguna clase. active-acento sobre una
// .ranpill no pintaba nada y quedaba de basura. Lo que sigue valiendo de
// aquella historia: NUNCA active-compra en este selector.
document.getElementById('pieCuentaBtn').onclick = function () {
pieModo = 'cuenta';
renderPortafolio();
};
document.getElementById('pieTipoBtn').onclick = function () {
pieModo = 'tipo';
renderPortafolio();
};

// ---------- Tarjeta deslizable: Evolución / Dividendos / Aportes ----------
var sweepIdx = 0, divCargado = false, apoCargado = false, dispCargado = false;
// La tarjeta mide lo que mide EL PANEL ACTIVO, no el mas alto de los tres.
// Los paneles van lado a lado (flex), asi que sin esto la tarjeta tomaba la
// altura del mas alto: apenas Dividendos se llenaba, la Evolucion quedaba con
// un vacio gigante abajo para siempre.
function ajustarAlturaDeck() {
var wrap = document.getElementById('sweepWrap');
var paneles = document.querySelectorAll('#sweepDeck .sweeppanel');
if (!wrap || !paneles.length || !paneles[sweepIdx]) return;
var alto = paneles[sweepIdx].offsetHeight;
if (alto > 0) wrap.style.height = alto + 'px';
}
function sweepGo(i) {
sweepIdx = Math.max(0, Math.min(document.querySelectorAll('#sweepDeck .sweeppanel').length - 1, i));
document.getElementById('sweepDeck').style.transform = 'translateX(-' + (sweepIdx * 100) + '%)';
document.querySelectorAll('.sweepdots .sdot').forEach(function (d, j) { d.classList.toggle('active', j === sweepIdx); });
if (sweepIdx === 1 && !divCargado) cargarDividendos(false);
if (sweepIdx === 2 && !apoCargado) cargarAportes();
if (sweepIdx === 3 && !dispCargado) cargarDisponible();
ajustarAlturaDeck();
// El panel puede seguir creciendo mientras carga (spinner -> datos): se
// reajusta un toque despues por las dudas.
setTimeout(ajustarAlturaDeck, 350);
}
document.querySelectorAll('.sweepdots .sdot').forEach(function (d) {
d.addEventListener('click', function () { sweepGo(parseInt(d.getAttribute('data-sw'), 10)); });
});
// ¿El ultimo gesto sobre el carrusel fue un deslizamiento? Lo consulta quien
// tenga un onclick GRANDE adentro del deck. Antes no hacia falta: el unico
// control era un boton chico en un rincon. Desde que el area del grafico ES el
// control (v94), deslizar hacia Dividendos arrancando el dedo sobre el grafico
// puede llegar como clic y plegarlo de paso. Auditoria del 23/08/2026.
var huboSwipe = false;
(function () {
var wrap = document.getElementById('sweepWrap');
if (!wrap) return;
var x0 = null, y0 = null;
// Un dedo que arranca pegado al borde izquierdo es el del menu (vistas.js,
// 'El menu con el dedo', 24/09/2026): el carrusel no se mueve con el.
wrap.addEventListener('touchstart', function (e) {
if (typeof MENU_BORDE_PX !== 'undefined' && e.touches[0].clientX <= MENU_BORDE_PX) { x0 = null; return; }
x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
}, { passive: true });
wrap.addEventListener('touchend', function (e) {
if (x0 === null) return;
var dx = e.changedTouches[0].clientX - x0;
var dy = e.changedTouches[0].clientY - y0;
x0 = null;
// El umbral para "esto fue un arrastre" es mas bajo que el del cambio de
// tarjeta a proposito: un dedo que se movio 20px no queria hacer clic,
// aunque no haya llegado a cambiar de panel.
if (Math.abs(dx) > 20 || Math.abs(dy) > 20) {
  huboSwipe = true;
  setTimeout(function () { huboSwipe = false; }, 400);
}
if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) sweepGo(sweepIdx + (dx < 0 ? 1 : -1));
}, { passive: true });
})();

// --- Modo escritorio: los tres paneles a la vista (31/08/2026) ------------
// En el telefono, Dividendos y Aportes se piden reciEn cuando el dedo llega
// a su panel (sweepGo). En pantalla ancha el carrusel se despliega por CSS y
// los tres se ven de una: sin ese gesto, dos de los tres se quedarian para
// siempre en "Swipe to load...". O sea que el desplegado visual y la carga
// tienen que viajar juntos, o la pantalla queda peor que antes.
//
// El umbral es el MISMO 1100px del @media, escrito una sola vez acA y
// consultado con matchMedia: dos numeros iguales en dos archivos distintos
// se despegan al primer retoque, y el sIntoma serIa justamente este —
// paneles visibles y vacIos.
var ESCRITORIO_MIN_PX = 1100;
function esEscritorio() {
  try { return window.matchMedia('(min-width: ' + ESCRITORIO_MIN_PX + 'px)').matches; }
  catch (e) { return false; }   // navegador sin matchMedia: se comporta como telefono
}
function cargarPanelesDeEscritorio() {
  if (!esEscritorio()) return;
  // Sin clave guardada no se pide NADA (3/09/2026). El arranque normal ya lo
  // sabia (arranque.js muestra la pantalla de clave y no llama a loadData),
  // pero esta carga corria igual: los tres pedidos volvian con 'auth' y la
  // pantalla de clave le decia "The saved passcode no longer works" a alguien
  // que nunca guardo ninguna. Visto en una ventana ancha con el navegador
  // limpio. Cuando la clave se guarda, lockBtn (nucleo.js) vuelve a llamar.
  if (typeof getApiToken === 'function' && !getApiToken()) return;
  if (!divCargado && typeof cargarDividendos === 'function') cargarDividendos(false);
  if (!apoCargado && typeof cargarAportes === 'function') cargarAportes();
  if (!dispCargado) cargarDisponible();
  // La asignacion (D4): en el telefono se pide al entrar a Portfolio; en el
  // tablero esta a la vista desde el arranque, asi que hay que pedirla.
  if (typeof anaCargado !== 'undefined' && !anaCargado && typeof cargarAnalisis === 'function') {
    cargarAnalisis(false);
  }
}
// Al arrancar, y tambien si la ventana se agranda despues (pasar de una
// ventana angosta a pantalla completa es lo mismo que llegar deslizando).
(function () {
  try {
    var mq = window.matchMedia('(min-width: ' + ESCRITORIO_MIN_PX + 'px)');
    var alCambiar = function () { cargarPanelesDeEscritorio(); };
    if (mq.addEventListener) mq.addEventListener('change', alCambiar);
    else if (mq.addListener) mq.addListener(alCambiar);   // Safari viejo
  } catch (e) {}
})();

// ---------- El menu de la izquierda se esconde (5/12/2026) ----------
// Pedido de Guzman mirando la Watchlist en la PC: "el menu de la izquierda
// tendria que poder minimizarse hacia la izquierda y que no se vea, con un
// boton". Es una clase en <html> (menu-oculto) y todo lo demas es CSS dentro
// del @media de escritorio: en el telefono la clase no hace nada. Se recuerda
// en este navegador. Es una preferencia, no un dato de la cartera: no va a
// GA_CACHES.
var MENU_OCULTO_KEY = 'ga_menu_oculto';
function menuOculto() {
  try { return localStorage.getItem(MENU_OCULTO_KEY) === '1'; } catch (e) { return false; }
}
function pintarMenuLateral() {
  var oculto = menuOculto();
  try { document.documentElement.classList.toggle('menu-oculto', oculto); } catch (e) {}
  var b = document.getElementById('latToggle');
  if (!b) return;
  var txt = oculto ? 'Show menu' : 'Hide menu';
  b.setAttribute('aria-label', txt);
  b.setAttribute('title', txt);
  b.setAttribute('aria-expanded', oculto ? 'false' : 'true');
}
function alternarMenuLateral() {
  try { localStorage.setItem(MENU_OCULTO_KEY, menuOculto() ? '0' : '1'); } catch (e) {}
  pintarMenuLateral();
  // Los graficos propios miden su caja al dibujarse: con 208 px mas (o menos)
  // de ancho hay que avisarles, igual que si se hubiera estirado la ventana.
  try { window.dispatchEvent(new window.Event('resize')); } catch (e) {}
}
pintarMenuLateral();
(function () {
  var b = document.getElementById('latToggle');
  if (b) b.onclick = alternarMenuLateral;
})();
// ---------- fin del menu que se esconde ----------

var MESES_CORTOS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Cache local de los paneles lentos (dividendos y aportes): consultar los
// brokers tarda varios segundos, asi que se pinta al instante lo ultimo visto
// y se refresca por atras. Mismo criterio que pintarCache() en el arranque.
// GA_CACHES: TODAS las claves de cache local con datos del portafolio. El
// borrado de emergencia (seguridad.js) la recorre; una clave nueva que no se
// anote aca queda viva despues de "Olvide mi clave".
var GA_CACHES = ['ga_cache_data', 'ga_cache_div', 'ga_cache_apo', 'ga_cache_ops', 'ga_cache_ana', 'ga_cache_wl', 'ga_cache_news', 'ga_cache_disp', 'ga_cache_btg', 'ga_cache_ran',
  'ga_cache_rend_IB', 'ga_cache_rend_CS', 'ga_cache_rend_BNB',
  // El detalle de cada cuenta (21/11/2026): UNA clave con un mapa por cuenta
  // adentro, justamente para que esta lista fija la alcance (ver vistas.js).
  'ga_cache_acc',
  // Los indicadores del detalle (22/11/2026): UNA clave con la lista de los
  // ultimos simbolos adentro, con tope (ver cargarFundamentales, tablero.js).
  'ga_cache_fund'];
function cacheLeer(clave) {
try {
var j = JSON.parse(localStorage.getItem(clave) || 'null');
return (j && j.data) ? j : null;
} catch (e) { return null; }
}
function cacheGuardar(clave, data) {
try { localStorage.setItem(clave, JSON.stringify({ t: Date.now(), data: data })); } catch (e) {}
}
function marcaActualizando(id, cuando, cola) {
var el = document.getElementById(id);
if (!el) return;
el.innerHTML = '<p class="newsempty">Data from ' + fechaCortaMs(cuando) +
' &middot; ' + (cola || 'updating...') + '</p>';
el.style.display = '';
}
function limpiarMarca(id) {
var el = document.getElementById(id);
if (el) { el.style.display = 'none'; el.innerHTML = ''; }
}
/**
 * Panel que se pinta desde el cache local y se refresca por atras.
 * Dividendos y aportes eran la misma funcion copiada, y ya habian divergido
 * (dividendos respetaba el boton de refrescar y aportes no).
 */
function cargarConCache(cfg) {
var guardado = cacheLeer(cfg.clave);
var cache = cfg.forzar ? null : guardado;
if (cache) {
cfg.render(cache.data);
marcaActualizando(cfg.avisoId, cache.t);
} else {
if (cfg.limpiar) cfg.limpiar();
document.getElementById(cfg.bodyId).innerHTML = '<p class="loadingtxt">' + cfg.cargando + '</p>';
}
ajustarAlturaDeck();
// Lo guardado se queda —o vuelve, si el boton de refrescar lo habia sacado—
// con la marca "could not update" (9/10/2026, auditoria). Antes solo un fallo
// de RED lo respetaba: una respuesta {ok:false} del Worker (la app de
// facturacion que no contesta, un broker caido) pasaba como exito y el
// render pisaba con el mensaje de error los meses que ya se veian.
function quedaLoGuardado() {
if (!guardado) return false;
if (!cache) cfg.render(guardado.data);
marcaActualizando(cfg.avisoId, guardado.t, 'could not update');
ajustarAlturaDeck();
return true;
}
cfg.pedir(function (r) {
if (!(r && r.ok) && quedaLoGuardado()) return;
limpiarMarca(cfg.avisoId);
if (r && r.ok) cacheGuardar(cfg.clave, r);
cfg.render(r);
// El panel cambio de altura (spinner -> tabla): la tarjeta lo sigue.
ajustarAlturaDeck();
}, function (err) {
limpiarMarca(cfg.avisoId);
// Con datos ya pintados, un fallo de red no borra la pantalla.
if (quedaLoGuardado()) return;
if (cfg.alFallar) cfg.alFallar(err);
document.getElementById(cfg.bodyId).innerHTML =
'<p class="newsempty">' + esc(msgErr(err, 'This screen')) + '</p>';
ajustarAlturaDeck();
});
}

// ---------- R1: agregados que llegan con el dashboard ----------
// El payload completo puede traer `extras` (dividendos, aportes y analisis ya
// calculados, si el cache del servidor estaba caliente). Se guardan en los
// caches locales, se pintan los paneles aunque esten fuera de pantalla y se
// marcan como cargados: el primer deslizado a Dividendos o Aportes y la
// tarjeta de analisis aparecen SIN su propia llamada al backend. Si extras no
// vino (cache frio o backend viejo), cada panel se pide aparte como siempre.
// Solo se acepta un payload sano (ok:true): un error no pisa datos buenos.
function aplicarExtras(ex) {
try {
if (ex.dividendos && ex.dividendos.ok) {
cacheGuardar('ga_cache_div', ex.dividendos);
renderDividendos(ex.dividendos);
limpiarMarca('divCacheAviso');
divCargado = true;
}
if (ex.aportes && ex.aportes.ok) {
cacheGuardar('ga_cache_apo', ex.aportes);
renderAportes(ex.aportes);
limpiarMarca('apoCacheAviso');
apoCargado = true;
}
if (ex.analisis && ex.analisis.ok) {
cacheGuardar('ga_cache_ana', ex.analisis);
// Las MISMAS tres pantallas que pinta cargarAnalisis, no solo la tarjeta:
// antes esto marcaba anaCargado sin setear anaUltima ni pintar el detalle,
// y entrar a Analysis en el telefono quedaba con los spinners del HTML para
// siempre — cargarAnalisisDetalle veia anaCargado=true (no pide) y
// anaUltima=null (no pinta). Auditoria 31/08/2026.
anaUltima = ex.analisis;
renderAnalisis(ex.analisis);
renderAnalisisDetalle(ex.analisis);
renderAsignacionTablero(ex.analisis);
limpiarMarca('anaCacheAviso');
anaCargado = true;
}
ajustarAlturaDeck();
} catch (e) { try { console.error('aplicarExtras:', e); } catch (e2) {} }
}

var divChartInstance = null, divDatos = null, divError = '';
function cargarDividendos(forzar) {
divCargado = true;
cargarConCache({
clave: 'ga_cache_div',
avisoId: 'divCacheAviso',
bodyId: 'divBody',
cargando: 'Reading dividends from your brokers...',
forzar: !!forzar,
limpiar: function () {
['divStats', 'divChartBox'].forEach(function (id) { document.getElementById(id).style.display = 'none'; });
document.getElementById('divDetalle').innerHTML = '';
document.getElementById('divDetalle').removeAttribute('data-mes');
},
render: function (r) { divError = ''; renderDividendos(r); },
// El modal de dividendos tambien dice que fallo (24/09/2026, auditoria A15):
// se quedaba en "Reading dividends..." mientras estuviera abierto.
alFallar: function (err) { divCargado = false; divError = msgErr(err, 'The dividends'); if (typeof renderDivModal === 'function') renderDivModal(); },
pedir: function (ok, fail) {
google.script.run.withSuccessHandler(ok).withFailureHandler(fail).getDividendos({ forzar: !!forzar });
}
});
}
// Vista estilo resumen de ingresos del broker: estimado anual grande,
// promedio mensual con su línea, y barras por mes (lleno = cobrado,
// gris = a cobrar). Tocar una barra abre el detalle del mes.
function renderDividendos(r) {
var body = document.getElementById('divBody');
if (!r || !r.ok) {
divCargado = false;
body.innerHTML = '<p class="newsempty">' + esc(msgBackend(r)) + '</p>';
return;
}
divDatos = r;
var totalAnio = Math.round(((r.totalCobrado || 0) + (r.totalProximo || 0)) * 100) / 100;
document.getElementById('divStats').style.display = '';
document.getElementById('divTotalAnio').textContent = fmtUsd(totalAnio);
// El promedio mensual ya no se ESCRIBE (9/09/2026, Guzmán: "mucha info
// duplicada": volvía abajo como US$/mo), pero sigue siendo la línea celeste
// del gráfico. En v191 se borró esta variable junto con el texto y el gráfico
// murió en silencio con un ReferenceError: Guzmán vio "Swipe to load..." y
// una tarjeta vacía. Ningún arnés ejecutaba renderDividendos entera.
var prom = Math.round(totalAnio / 12 * 100) / 100;
// Desde entonces test-dividendos-render.js corre la función completa.
document.getElementById('divPromedio').innerHTML =
'Received: ' + esc(fmtUsd(r.totalCobrado)) + ' &middot; Upcoming: ' + esc(fmtUsd(r.totalProximo));
document.getElementById('divChartBox').style.display = '';
// La proyección se pide recién acá: es una segunda llamada al backend y no
// tiene sentido gastarla si el panel de dividendos ni siquiera cargó.
cargarProyeccion();
// Y si YA se habia pedido, se vuelve a pintar con el divDatos recien llegado
// (06/09/2026). cargarProyeccion() sale por su bandera a la segunda vuelta,
// asi que al tocar Refresh las barras de arriba se actualizaban y el panel de
// abajo se quedaba con los numeros del payload ANTERIOR — las dos mitades del
// mismo dato contradiciendose en la misma pantalla, que es justo lo que el
// panel por periodo venia a evitar calculando sobre divDatos.detalle.
// No cuesta una llamada: renderProyeccion sin argumento reusa lo ya pedido.
if (proyUltimo) renderProyeccion();
var cobrados = (r.meses || []).map(function (m) { return m.cobrado || 0; });
var proximos = (r.meses || []).map(function (m) { return m.proximo || 0; });
var t = temaChart();
if (divChartInstance) divChartInstance.destroy();
divChartInstance = new Chart(document.getElementById('divChart'), {
type: 'bar',
data: {
labels: MESES_CORTOS,
datasets: [
{ label: 'Received', data: cobrados, backgroundColor: '#5b8def', stack: 'd', borderRadius: 3 },
{ label: 'Upcoming', data: proximos, backgroundColor: 'rgba(144,160,184,.45)', stack: 'd', borderRadius: 3 },
{ label: 'Average', type: 'line', data: MESES_CORTOS.map(function () { return prom; }), borderColor: '#38bdf8', borderWidth: 1.5, pointRadius: 0 }
]
},
options: {
responsive: true,
maintainAspectRatio: false,
onClick: function (evt, els) { if (els && els.length) mostrarDetalleDiv(els[0].index + 1); },
plugins: { legend: { display: false } },
scales: {
x: { stacked: true, grid: { display: false }, ticks: { color: t.tick, font: { size: 10 } } },
y: { stacked: true, grid: { color: t.grid }, ticks: { color: t.tick, font: { size: 10 }, callback: function (v) { return montosOcultos ? '' : v; } } }
}
}
});
var html = '';
(r.avisos || []).forEach(function (a) { html += '<p class="newsempty" style="font-size:12px">&#9888; ' + esc(a) + '</p>'; });
body.innerHTML = html;
renderDivModal(); // si la ventana ampliada está abierta, se actualiza sola
}
function mostrarDetalleDiv(mes) {
var box = document.getElementById('divDetalle');
if (box.getAttribute('data-mes') === String(mes)) {
box.innerHTML = '';
box.removeAttribute('data-mes');
return;
}
box.setAttribute('data-mes', String(mes));
var det = (divDatos && divDatos.detalle && divDatos.detalle[mes]) || [];
var filas = det.map(function (d) {
var etiqueta = d.estado === 'proximo' ? (d.estimado ? ' <span class="desc">~ estimated</span>' : ' <span class="desc">upcoming</span>') : '';
// nombrePlataforma como en el modal: antes "Interactive Brokers" no se
// acortaba a IBKR en el panel chico (inconsistencia cazada en E6).
return esc(nombrePlataforma(d.broker)) + ' &middot; <span class="sym">' + esc(d.symbol || 'CASH') + '</span> &middot; ' + esc(fmtUsd(d.monto)) + etiqueta;
}).join('<br>');
box.innerHTML = '<div class="divdetbox"><b>' + MESES_CORTOS[mes - 1] + ' ' + esc((divDatos && divDatos.anio) || '') + '</b><br>' + (filas || '<span class="desc">No activity that month</span>') + '</div>';
ajustarAlturaDeck();
}
document.getElementById('divRefreshBtn').onclick = function () { cargarDividendos(true); };

// ---------- D5: ingreso proyectado a 12 meses ----------
// Va DEBAJO del año calendario y separado por una línea a propósito: arriba
// está lo cobrado y por cobrar de ESTE año; acá, lo que viene. Son dos
// números parecidos que responden preguntas distintas.
var proyCargado = false;
function cargarProyeccion() {
if (proyCargado) return;
proyCargado = true;
google.script.run
.withSuccessHandler(renderProyeccion)
.withFailureHandler(function () {
// Sin proyección el panel de dividendos sigue completo, así que el
// bloque se esconde en vez de gritar un error por algo secundario.
proyCargado = false;
var el = document.getElementById('proyBloque');
if (el) el.style.display = 'none';
})
.getDividendosProyectados({});
}
// El periodo elegido y si la lista por activo esta desplegada. Los dos viven
// afuera del render porque sobreviven a un re-dibujo (pedido de Guzman,
// 01/09/2026: "deberia ser algo que despliegue si quiero saber mas, no de una
// y por defecto deberia estar lo del proximo mes y poder elegir hasta fin de
// ano"). Arranca en 'mes' y con la lista PLEGADA.
var proyPeriodo = 'mes';       // 'mes' | 'anio'
var proyAbierto = false;
var proyUltimo = null;

// Los meses que abarca el periodo, dentro del ano calendario que conoce
// divDatos. Devuelve null cuando el periodo cae FUERA de esa ventana, que es
// el caso real de diciembre: "el proximo mes" es enero del ano que viene y de
// eso no tenemos ni un dato. Un cero ahi diria "no cobras nada", que es una
// afirmacion y no un dato que falta.
function proyRango(periodo) {
  var mesActual = new Date().getMonth() + 1;   // zona del dispositivo, como el resto del panel
  // "Rest of year" arranca en el mes EN CURSO (06/09/2026). Arrancaba en el
  // siguiente, asi que un dividendo del 20 de septiembre todavia sin cobrar no
  // estaba en NINGUNO de los dos periodos — y el panel se llama "Upcoming
  // income". Solo entran las filas con estado `proximo`, que por definicion
  // son las que faltan cobrar: lo ya cobrado de este mes sigue afuera.
  if (periodo === 'anio') return { desde: mesActual, hasta: 12 };
  // "Next month" SI es el mes que viene, literal: es lo que pidio Guzman.
  var desde = mesActual + 1;
  if (desde > 12) return null;                 // diciembre: el proximo mes ya es otro ano
  return { desde: desde, hasta: desde };
}

// Lo que se cobra en ese rango, por simbolo. Sale de `divDatos.detalle`, el
// MISMO dato que pinta las barras grises del grafico de arriba y el detalle
// que se abre al tocar una barra — no de una segunda cuenta paralela que
// podria discrepar con lo que ya se ve en pantalla.
function proyDelRango(rango) {
  var out = { total: 0, porSimbolo: [], hayEstimado: false, pagos: 0 };
  if (!rango || !divDatos || !divDatos.detalle) return out;
  var acum = {};
  for (var m = rango.desde; m <= rango.hasta; m++) {
    (divDatos.detalle[m] || []).forEach(function (d) {
      if (d.estado !== 'proximo') return;      // lo ya cobrado no es "lo que viene"
      var s = String(d.symbol || 'CASH').toUpperCase();
      // Un mismo simbolo puede venir de dos brokers: se suman, no se listan
      // dos veces (la fila dice el activo, no la cuenta).
      if (!acum[s]) acum[s] = { symbol: s, monto: 0, estimado: false };
      acum[s].monto += Number(d.monto) || 0;
      if (d.estimado) { acum[s].estimado = true; out.hayEstimado = true; }
      out.total += Number(d.monto) || 0;
      out.pagos++;
    });
  }
  out.total = Math.round(out.total * 100) / 100;
  out.porSimbolo = Object.keys(acum).map(function (k) { return acum[k]; })
    .sort(function (a, b) { return b.monto - a.monto; });
  return out;
}

function renderProyeccion(r) {
if (r) proyUltimo = r;
r = proyUltimo;
var el = document.getElementById('proyBloque');
if (!el) return;
if (!r || !r.ok || !r.lista || !r.lista.length) { el.style.display = 'none'; return; }

// Nombre por simbolo: `detalle` trae el monto pero no el nombre, y la lista
// de la proyeccion trae el nombre. Se cruzan por simbolo.
var nombreDe = {};
r.lista.forEach(function (x) { nombreDe[String(x.symbol).toUpperCase()] = x.nombre || ''; });

var rango = proyRango(proyPeriodo);
var dat = proyDelRango(rango);
var etiquetaPeriodo = proyPeriodo === 'mes'
  ? (rango ? MESES_CORTOS[rango.desde - 1] : '')
  : (rango ? MESES_CORTOS[rango.desde - 1] + '&ndash;' + MESES_CORTOS[11] : '');

var h = '<div class="proybox">';
h += '<p class="lbl">Upcoming income</p>';
h += '<div class="proyper">' +
  '<button type="button" class="tipobtn' + (proyPeriodo === 'mes' ? ' active-acento' : '') + '" data-proyper="mes">Next month</button>' +
  '<button type="button" class="tipobtn' + (proyPeriodo === 'anio' ? ' active-acento' : '') + '" data-proyper="anio">Rest of year</button>' +
  '</div>';

if (!rango) {
  // Diciembre. Se dice, no se pinta un cero.
  h += '<p class="proyvacio">Next month falls in ' + ((new Date().getFullYear()) + 1) +
    ', and the schedule only runs to the end of ' + esc(divDatos && divDatos.anio ? divDatos.anio : 'this year') + '.</p>';
} else {
  h += '<div class="proyfila"><span class="proybig">' + esc(fmtUsd(dat.total)) + '</span>' +
    '<span class="proyyield">' + etiquetaPeriodo +
    (dat.pagos ? ' &middot; ' + dat.pagos + ' payment' + (dat.pagos === 1 ? '' : 's') : '') +
    '</span></div>';
  if (!dat.pagos) {
    h += '<p class="proyvacio">No payments scheduled for this period.</p>';
  }
}

// El ritmo anual queda como linea CHICA y aparte (decision de Guzman). Es el
// unico que da el rendimiento sobre la cartera, y se calcula con OTRO metodo
// —las tasas anunciadas— asi que puede no coincidir con la suma de los meses
// de arriba. Por eso dice de donde sale en vez de quedar como un tercer
// numero suelto que se lee como si fuera la misma cuenta.
h += '<p class="proyrate">Annual run-rate: <b>' + esc(fmtUsd(r.anual)) + '</b> &middot; ' +
  esc(fmtUsd(r.mensual)) + '/mo' +
  // anaPct solo entiende 0 o 1 decimal: con 0 el 0,70% de la cartera se
  // redondearia a "1%", que es otra cosa.
  (typeof r.yieldCartera === 'number' ? ' &middot; ' + esc(anaPct(r.yieldCartera / 100, 1)) + ' of portfolio' : '') +
  (r.pctAnunciado > 0 ? ' &middot; before tax' : '') +
  '</p>';

// La lista por activo, PLEGADA por defecto. Es un <button> de verdad (no un
// div con onclick) para que llegue por teclado y lo anuncie un lector de
// pantalla, y lleva aria-expanded como el resto de los desplegables.
if (rango && dat.porSimbolo.length) {
  h += '<button type="button" class="proytoggle" id="proyToggle" aria-expanded="' + (proyAbierto ? 'true' : 'false') + '">' +
    '<span class="proyflecha">' + (proyAbierto ? '&#9662;' : '&#9656;') + '</span> Per asset' +
    '<span class="proycuenta">' + dat.porSimbolo.length + '</span></button>';
  h += '<div class="proylista"' + (proyAbierto ? '' : ' style="display:none"') + '>';
  dat.porSimbolo.forEach(function (x) {
    h += '<div class="proyrow">' +
      '<span class="psym">' + esc(x.symbol) + (x.estimado ? '<span class="pparcial">~</span>' : '') + '</span>' +
      '<span class="pnom">' + esc(nombreDe[x.symbol] || '') + '</span>' +
      '<span class="pmonto">' + esc(fmtUsd(x.monto)) + '</span>' +
      '</div>';
  });
  h += '</div>';
}

// La nota larga (cobertura, % anunciado, "cadencia, no fecha anunciada") se
// sacó el 9/09/2026 a pedido de Guzmán: "comentarios que nunca voy a leer".
// La marca ~ en cada fila sigue; y lo único permanente —que las tasas
// anunciadas son antes de impuestos— va como dos palabras en el run-rate.

h += '</div>';
el.innerHTML = h;
el.style.display = '';

// Los manejadores se enganchan desde JS, nunca con onclick inline: la
// politica de contenido los bloquea y quedarian como codigo muerto que falla
// en silencio (regla dura de CLAUDE.md, ya pasó con el respaldo de los logos).
var botones = el.querySelectorAll('[data-proyper]');
for (var i = 0; i < botones.length; i++) {
botones[i].addEventListener('click', function () {
  var p = this.getAttribute('data-proyper');
  if (p === proyPeriodo) return;
  proyPeriodo = p;
  renderProyeccion();          // sin argumento: reusa proyUltimo
});
}
var tog = document.getElementById('proyToggle');
if (tog) tog.addEventListener('click', function () { proyAbierto = !proyAbierto; renderProyeccion(); });

if (typeof ajustarAlturaDeck === 'function') ajustarAlturaDeck();
}

// ---------- Dividendos ampliados: cuánto viene de cada app ----------
var divChartBigInstance = null;
function abrirDivModal() {
document.getElementById('divModal').style.display = 'flex';
if (!divDatos && !divCargado) cargarDividendos(false);
renderDivModal();
}
function cerrarDivModal() {
document.getElementById('divModal').style.display = 'none';
document.getElementById('divModalDetalle').innerHTML = '';
document.getElementById('divModalDetalle').removeAttribute('data-mes');
}
function renderDivModal() {
if (document.getElementById('divModal').style.display === 'none') return;
var brokersBox = document.getElementById('divModalBrokers');
if (!divDatos) { brokersBox.innerHTML = divError ? '<p class="newsempty">' + esc(divError) + '</p>' : '<p class="loadingtxt">Reading dividends...</p>'; return; }
var r = divDatos;
var totalAnio = Math.round(((r.totalCobrado || 0) + (r.totalProximo || 0)) * 100) / 100;
document.getElementById('divModalTotales').innerHTML =
'Estimated this year: <b>' + esc(fmtUsd(totalAnio)) + '</b> &middot; Received: ' + esc(fmtUsd(r.totalCobrado)) + ' &middot; Upcoming: ' + esc(fmtUsd(r.totalProximo));
var brokers = Object.keys(r.porBroker || {});
brokersBox.innerHTML = brokers.length ? brokers.map(function (b, i) {
var pb = r.porBroker[b];
var tot = Math.round((pb.cobrado + pb.proximo) * 100) / 100;
return '<div class="apostat"><span><span class="dot" style="display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:7px;background:' + coloresPie()[i % PIE_COLORS.length] + '"></span>' + esc(nombrePlataforma(b)) + '<span class="desc" style="margin-left:8px">received ' + esc(fmtUsd(pb.cobrado)) + ' &middot; upcoming ' + esc(fmtUsd(pb.proximo)) + '</span></span><b>' + esc(fmtUsd(tot)) + '</b></div>';
}).join('') : '<p class="newsempty">No data by broker yet.</p>';
var t = temaChart();
if (divChartBigInstance) divChartBigInstance.destroy();
divChartBigInstance = new Chart(document.getElementById('divChartBig'), {
type: 'bar',
data: {
labels: MESES_CORTOS,
datasets: brokers.map(function (b, i) {
var pb = r.porBroker[b];
return {
label: nombrePlataforma(b),
data: pb.meses.map(function (mm) { return Math.round((mm.cobrado + mm.proximo) * 100) / 100; }),
backgroundColor: coloresPie()[i % PIE_COLORS.length],
stack: 'b',
borderRadius: 3
};
})
},
options: {
responsive: true,
maintainAspectRatio: false,
onClick: function (evt, els) { if (els && els.length) mostrarDetalleDivModal(els[0].index + 1); },
plugins: { legend: { display: true, labels: { color: t.tick, boxWidth: 10, font: { size: 11 } } } },
scales: {
x: { stacked: true, grid: { display: false }, ticks: { color: t.tick, font: { size: 10 } } },
y: { stacked: true, grid: { color: t.grid }, ticks: { color: t.tick, font: { size: 10 }, callback: function (v) { return montosOcultos ? '' : v; } } }
}
}
});
}
function mostrarDetalleDivModal(mes) {
var box = document.getElementById('divModalDetalle');
if (box.getAttribute('data-mes') === String(mes)) {
box.innerHTML = '';
box.removeAttribute('data-mes');
return;
}
box.setAttribute('data-mes', String(mes));
var det = (divDatos && divDatos.detalle && divDatos.detalle[mes]) || [];
var filas = det.map(function (d) {
var etiqueta = d.estado === 'proximo' ? (d.estimado ? ' <span class="desc">~ estimated</span>' : ' <span class="desc">upcoming</span>') : '';
return esc(nombrePlataforma(d.broker)) + ' &middot; <span class="sym">' + esc(d.symbol || 'CASH') + '</span> &middot; ' + esc(fmtUsd(d.monto)) + etiqueta;
}).join('<br>');
box.innerHTML = '<div class="divdetbox"><b>' + MESES_CORTOS[mes - 1] + ' ' + esc((divDatos && divDatos.anio) || '') + '</b><br>' + (filas || '<span class="desc">No activity that month</span>') + '</div>';
}
document.getElementById('divExpandBtn').onclick = abrirDivModal;
document.getElementById('divModalClose').onclick = cerrarDivModal;

// La copia local de menos de media hora alcanza (7/12/2026): se pinta y no se
// pide. No vale si despues se registro algo: toda accion de Guzman que termina
// en loadData() (deposito, retiro, operacion, Sync) la marca vieja. La marca
// va tambien DENTRO de la copia ('viejo'), por si la app se cierra antes de
// volver a pedir; la respuesta buena la pisa entera (cacheGuardar).
var APORTES_FRESCOS_MS = 30 * 60 * 1000;
var aportesViejos = false;
function invalidarAportes() {
aportesViejos = true;
var c = cacheLeer('ga_cache_apo');
if (!c) return;
c.viejo = true;
try { localStorage.setItem('ga_cache_apo', JSON.stringify(c)); } catch (e) {}
}
function aportesFrescos() {
var c = aportesViejos ? null : cacheLeer('ga_cache_apo');
if (!c || c.viejo || !c.data.ok) return null;
var edad = Date.now() - Number(c.t);
return (edad >= 0 && edad < APORTES_FRESCOS_MS) ? c : null;
}
function cargarAportes(forzar) {
apoCargado = true;
var fresco = forzar ? null : aportesFrescos();
if (fresco) {
aportesFallo = false;
renderAportes(fresco.data);
limpiarMarca('apoCacheAviso');
ajustarAlturaDeck();
return;
}
aportesViejos = false;
cargarConCache({
clave: 'ga_cache_apo',
avisoId: 'apoCacheAviso',
bodyId: 'apoBody',
cargando: 'Calculating this year\u2019s contributions...',
forzar: !!forzar,
// La columna Invested de Available to invest tambien se entera de que los
// aportes fallaron (9/10/2026, auditoria): quedaba en "…" (cargando) para
// siempre. renderAportes la repinta cuando llegan bien.
render: function (r) { aportesFallo = !(r && r.ok); renderAportes(r); if (aportesFallo) repintarDisponible(); },
// Sin la lista de aportes el mapa de calor y la nota del grafico decian
// "Loading your deposits..." para siempre (24/09/2026, auditoria A15):
// ahora dicen que no se pudo. Se reintenta en el proximo repintado.
alFallar: function () { apoCargado = false; aportesFallo = true; if (typeof renderMapaCalor === 'function') renderMapaCalor(); repintarDisponible(); },
pedir: function (ok, fail) {
google.script.run.withSuccessHandler(ok).withFailureHandler(fail).getAportes();
}
});
}
function renderAportes(r) {
var body = document.getElementById('apoBody');
if (!r || !r.ok) {
apoCargado = false;
body.innerHTML = '<p class="newsempty">' + esc(msgBackend(r)) + '</p>';
return;
}
document.getElementById('apoAnio').textContent = r.anio;
// La lista de aportes queda guardada en graficos.js porque la comparacion
// del grupo (htmlComparacion -> comparacionGrupo) la necesita mas abajo.
try { aplicarAportes(r); } catch (e) {}
// La columna Invested de Available to invest sale de esta misma lista.
aportesRecibidos = true;
repintarDisponible();
// Y la tarjeta "Este año vs el mercado" (Portafolio) se repinta: hasta que los
// aportes no llegan NO se dibuja, porque sin los flujos el numero seria el
// cambio bruto del patrimonio. Si ya estabas parado en Portafolio, aparece
// sola en cuanto llegan.
try { if (typeof renderAnual === 'function') renderAnual(); } catch (e) {}
// El mapa de calor tiene la misma espera desde el 23/09/2026 (sin aportes no
// descuenta nada): cuando llegan, se dibuja.
try { if (typeof renderMapaCalor === 'function') renderMapaCalor(); } catch (e) {}
var html = '';
html += '<div class="apostat"><span>Went into your apps</span><b>' + esc(fmtUsdEnt(r.aportes)) + '</b></div>';
html += '<div class="apostat"><span>Came out of your apps</span><b>' + esc(fmtUsdEnt(r.retiros)) + '</b></div>';
html += '<div class="apostat"><span>Net this year</span><b>' + esc(fmtUsdEnt(r.neto)) + '</b></div>';
// OJO — ac&aacute; NO va "rendimiento = total &minus; inicio &minus; neto". Ese
// numero se mostro y era FALSO (reporte de Guzman, 17/08/2026): una
// transferencia de Itau/BTG (que estan DENTRO del total) hacia IBKR cuenta
// como deposito para el broker sin que el patrimonio haya cambiado — la plata
// solo se mudo de bolsillo — y cada transferencia interna restaba rendimiento
// de mentira, hasta dar "perdidas" en un a&ntilde;o ganador. El rendimiento
// real vive en htmlComparacion(): solo las apps, contra sus propios aportes.
html += htmlComparacion();
html += htmlCrecimientoTotal(r);
(r.avisos || []).forEach(function (a) { html += '<p class="newsempty" style="font-size:12px">&#9888; ' + esc(a) + '</p>'; });
body.innerHTML = html;
}

/**
 * Tu porcentaje contra el del S&P 500, sobre las cuentas cuyos aportes se
 * conocen de verdad. Vive acá y no en el gráfico de Evolución porque el
 * patrimonio TOTAL incluye Itaú y BTG, cuyos aportes no están cargados: ahí el
 * rendimiento salía inflado (17/08/2026, reporte de Guzmán).
 * La cuenta la hace comparacionGrupo() en graficos.js; acá solo se pinta.
 */
function htmlComparacion() {
var c;
try { c = comparacionGrupo(); } catch (e) { return ''; }
if (!c) return '';
var h = '<p class="lbl" style="margin-top:14px">' + esc(c.nombre || 'Accounts with known contributions') + '</p>';
if (c.pocos) {
// Un guion sin explicacion no sirve: hay que decir que esto recien arranca.
h += '<p class="capnota">History starts today: the first number appears tomorrow.</p>';
return h;
}
function pct(v, esNum) {
if (v === null || !isFinite(v)) return '<p class="capval">&mdash;</p>';
return '<p class="capval ' + (v >= 0 ? 'up' : 'down') + '">' + signoPct(v, 1) + '</p>';
}
// El rendimiento en plata: lo que las apps valen hoy menos su capital (el
// valor con el que arrancó la medición más lo que entró después).
// El signo adelante en los dos sentidos (9/10/2026): una perdida decia "US$ -320".
var rendUsd = Math.round(c.valor - c.capital);
h += '<div class="apostat"><span>Return</span><b class="' + (rendUsd >= 0 ? 'up' : 'down') + '">' + esc(mask((rendUsd >= 0 ? '+' : '−') + 'US$ ' + Math.abs(rendUsd).toLocaleString('en-US'))) + '</b></div>';
h += '<div class="caprow">';
h += '<div><p class="lbl">Returned</p>' + pct(c.pct) + '</div>';
h += '<div><p class="lbl">The portfolio</p>' + pct(c.twrPct) + '</div>';
h += '<div><p class="lbl">' + esc(c.idxNombre || 'Index') + '</p>' + pct(c.idxPct) + '</div>';
h += '</div>';
// Solo lo que hace falta para leer los tres números (9/09/2026, Guzmán:
// "comentarios que nunca voy a leer"): desde cuándo, sobre cuánto, y que
// los bancos quedan afuera.
h += '<p class="capnota">Since ' + fechaCortaMs(c.desde) + ', over ' +
esc(fmtUsdEnt(c.capital)) + ' of capital. Banks (Ita\u00fa, BTG) are not included.</p>';
return h;
}

/**
 * El portafolio ENTERO sin el efecto de los aportes (8/09/2026), pedido de
 * Guzmán: "el % de crecimiento SIN aportes ytd, y que guarde cada año el valor
 * cierre de ese número". Lo calcula el backend (Bench.crecimientoSinAportes:
 * la misma cuenta que "the portfolio" del grupo, pero con TODAS las cuentas y
 * TODOS los flujos, bancos incluidos) y viaja en getAportes como
 * `crecimiento`; los años cerrados vienen en `cierresAnuales`, guardados en
 * la base por el cron. Acá solo se pinta.
 */
function htmlCrecimientoTotal(r) {
var c = r && r.crecimiento;
var anios = (r && r.cierresAnuales) || [];
var pasados = anios.filter(function (a) { return Number(a.anio) < Number(r.anio); });
if (!c && !pasados.length) return '';
var h = '<p class="lbl" style="margin-top:14px">Whole portfolio, without contributions</p>';
if (c && c.pocos) {
h += '<p class="capnota">Needs two days of history in the year: the first number appears tomorrow.</p>';
} else if (c && c.pct !== null && isFinite(Number(c.pct))) {
h += '<div class="caprow">';
h += '<div><p class="lbl">' + esc(r.anio) + ' so far</p><p class="capval ' + (c.pct >= 0 ? 'up' : 'down') + '">' + signoPct(Number(c.pct), 1) + '</p></div>';
h += '<div><p class="lbl">Started at</p><p class="capval">' + esc(mask(fmtUsdEnt(c.base))) + '</p></div>';
h += '<div><p class="lbl">Now</p><p class="capval">' + esc(mask(fmtUsdEnt(c.valor))) + '</p></div>';
h += '</div>';
h += '<p class="capnota">Since ' + fechaCortaMs(c.desde) + ', all accounts, net of deposits and withdrawals (' + esc(mask(fmtUsdEnt(c.aportes))) + ' net this year).</p>';
}
pasados.forEach(function (a) {
var pct = Number(a.pct);
h += '<div class="apostat"><span>' + esc(a.anio) + '</span><b class="' + (pct >= 0 ? 'up' : 'down') + '">' + (isFinite(pct) ? signoPct(pct, 1) : '&mdash;') + ' &middot; ' + esc(mask(fmtUsdEnt(a.valor))) + '</b></div>';
});
return h;
}

// ---------- Available to invest (7/10/2026) ----------
// Pedido de Guzman: en el carrusel, cuanto le queda libre cada mes para
// invertir. Lo calcula su OTRA app, la de facturacion (neto en mano + IVA
// recuperado - gastos personales y de vivienda, a la cotizacion de su año), y
// el Worker lo trae por adentro de Cloudflare (fn facturacion_disponible). Al
// lado, lo que de verdad entro a la cartera ese mes: aportes menos retiros de
// TODAS las cuentas (`total`). `grupo` dejaria afuera lo que queda en BTG
// esperando ir a un broker, que tambien es plata apartada para invertir.
var dispUltimo = null, aportesRecibidos = false;
function cargarDisponible(forzar) {
dispCargado = true;
// La columna Invested sale de los aportes: si no se pidieron, se piden.
if (!apoCargado && typeof cargarAportes === 'function') cargarAportes();
cargarConCache({
clave: 'ga_cache_disp',
avisoId: 'dispCacheAviso',
bodyId: 'dispBody',
cargando: 'Reading your billing app...',
forzar: !!forzar,
render: renderDisponible,
alFallar: function () { dispCargado = false; },
pedir: function (ok, fail) {
google.script.run.withSuccessHandler(ok).withFailureHandler(fail).getDisponibleFacturacion();
}
});
}
/**
 * Aportes netos por mes del año ({mes: usd}), solo de los meses que la lista
 * cubre entera: un mes que empieza antes de `aportesDesde` no se puede
 * afirmar y queda afuera (sale "—", no un cero que mienta).
 */
function aportadoPorMes(anio) {
var out = {};
for (var m = 1; m <= 12; m++) {
  if (aportesDesde && new Date(anio, m - 1, 1).getTime() < aportesDesde) continue;
  out[m] = 0;
}
var pref = String(anio) + '-';
aportesLista.forEach(function (r) {
  var f = String(r.fecha || '');
  if (f.slice(0, 5) !== pref) return;
  var mes = parseInt(f.slice(5, 7), 10);
  var v = aporteTotalDelDia(r);
  if (mes in out && isFinite(v)) out[mes] += v;
});
return out;
}
function celdaDisp(v, estimado) {
if (v === null || v === undefined) return '<b class="dispv">&mdash;</b>';
return '<b class="dispv' + (v < 0 ? ' down' : '') + '">' + (estimado ? '&asymp;' : '') + esc(fmtUsdEnt(v)) + '</b>';
}
// Repinta la tarjeta con lo ultimo que tiene (los aportes cambiaron de estado).
function repintarDisponible() {
try { if (dispUltimo) renderDisponible(); } catch (e) {}
}
// El mini-grafico de Available to invest (bucle de mejora, vuelta 2,
// 22/11/2026), con el estilo de las barras de Performance (ranBarras): un par
// por mes, del mas viejo al mas nuevo, libre en el acento e invertido en gris,
// las dos sobre la misma escala y con el cero en la misma linea (un mes en
// negativo cuelga). Sin numeros encima, a proposito: las columnas reparten el
// ancho (flex con base 0), asi que 12 meses entran a 375 px por construccion,
// no por suerte; los montos estan arriba y en la tabla plegada. Un mes que la
// lista de aportes no cubre (o que todavia carga) va sin barra gris: no se
// dibuja un cero que mienta.
function dispBarras(cron, puesto) {
var max = 0, min = 0;
function num(v) { return typeof v === 'number' && isFinite(v); }
cron.forEach(function (m) {
  [m.usd, puesto ? puesto[m.mes] : undefined].forEach(function (v) {
    if (num(v)) { if (v > max) max = v; if (v < min) min = v; }
  });
});
var span = (max - min) || 1;
var cero = (0 - min) / span * 100;
function barra(v, clase) {
  if (!num(v)) return '<span class="dispslot"></span>';
  var alto = Math.max(Math.abs(v) / span * 100, 2);
  // Acotada a la caja: con el alto minimo, un valor chico junto al borde no se sale.
  var base = v >= 0 ? Math.min(cero, 100 - alto) : Math.max(0, cero - alto);
  return '<span class="dispslot"><i class="dispbar ' + clase + '" style="bottom:' + base.toFixed(1) + '%;height:' + alto.toFixed(1) + '%"></i></span>';
}
var h = '<div class="dispplot" aria-hidden="true">';
cron.forEach(function (m) {
  h += '<div class="dispcol' + (m.estimado ? ' aprox' : '') + '"><div class="disparea">' +
    barra(m.usd, 'libre') + barra(puesto ? puesto[m.mes] : undefined, 'inv') +
    '<u class="dispcero" style="bottom:' + cero.toFixed(1) + '%"></u></div>' +
    '<b>' + MESES_CORTOS[m.mes - 1].charAt(0) + '</b></div>';
});
return h + '</div>';
}
function renderDisponible(r) {
var body = document.getElementById('dispBody');
if (!body) return;
// Solo una respuesta SANA pasa a ser "lo ultimo" (9/10/2026): un {ok:false}
// no pisa los meses que ya se veian (cargarConCache los conserva con
// "could not update"); sin nada guardado, se dice el error.
if (r !== undefined && r && r.ok) dispUltimo = r;
if (r !== undefined && !(r && r.ok) && !dispUltimo) {
dispCargado = false;
body.innerHTML = '<p class="newsempty">' + esc(msgBackend(r)) + '</p>';
return;
}
r = dispUltimo;
if (!r) return;
document.getElementById('dispAnio').textContent = r.anio;
var meses = (r.meses || []).slice().reverse();   // el mes en curso arriba
if (!meses.length) {
body.innerHTML = '<p class="newsempty">No billing loaded for ' + esc(r.anio) + ' yet.</p>';
return;
}
// Mientras los aportes no llegan, la columna dice que esta cargando; si
// FALLARON, lo dice con "—" y una linea (9/10/2026, auditoria): el "…" de
// cargando quedaba para siempre.
var puesto = aportesRecibidos ? aportadoPorMes(r.anio) : null;
var sinAportes = !puesto && typeof aportesFallo !== 'undefined' && aportesFallo;
var vacia = sinAportes ? '<b class="dispv">&mdash;</b>' : '<b class="dispv">&hellip;</b>';
var totLibre = 0, totPuesto = 0, hayPuesto = false, hayEstimado = false;
var h = '<div class="disprow disphead"><span></span><span>Free</span><span>Invested</span></div>';
meses.forEach(function (m) {
  totLibre += m.usd;
  if (m.estimado) hayEstimado = true;
  var p = puesto ? puesto[m.mes] : undefined;
  if (p !== undefined) { totPuesto += p; hayPuesto = true; }
  h += '<div class="disprow"><span>' + MESES_CORTOS[m.mes - 1] + '</span>' + celdaDisp(m.usd, m.estimado) +
    (puesto ? celdaDisp(p, false) : vacia) + '</div>';
});
h += '<div class="disprow disptot"><span>' + esc(r.anio) + '</span>' + celdaDisp(totLibre, hayEstimado) +
  (puesto ? celdaDisp(hayPuesto ? totPuesto : null, false) : vacia) + '</div>';
// La cotizacion con punto decimal, como el resto de la app en ingles (decia
// "40,25 pesos per dollar").
h += '<p class="capnota">Free: what your billing app says is left after taxes and personal and housing expenses, at ' +
  esc(Number(r.cotizacionUsd).toLocaleString('en-US', { maximumFractionDigits: 2 })) + ' pesos per dollar. Invested: deposits minus withdrawals, all accounts.</p>';
// Otra jerarquia, mismos numeros (bucle de mejora, vuelta 2, 22/11/2026: "no
// quiere pantallas tipo Excel"). Lo grande es lo LIBRE DEL AÑO: el titulo de
// la tarjeta ya dice el año, y la pregunta que contesta es si lo que fue
// quedando libre termino en la cartera; por eso al lado, mas chico, lo
// invertido del año. Debajo las barras mes a mes (el mismo par, sin numeros,
// para que 12 meses entren siempre) y la tabla de siempre plegada, con la nota
// del tipo de cambio adentro. El punto de color de cada etiqueta es la leyenda.
var o = '<div class="disphero"><div class="dispmain"><p class="lbl"><i class="dispdot libre"></i>Free in ' + esc(r.anio) + '</p>' +
  '<b class="dispbig' + (totLibre < 0 ? ' down' : '') + '">' + (hayEstimado ? '&asymp;' : '') + esc(fmtUsdEnt(totLibre)) + '</b></div>' +
  '<div class="dispside"><span><i class="dispdot inv"></i>Invested</span>' +
  (puesto ? celdaDisp(hayPuesto ? totPuesto : null, false) : vacia) + '</div></div>';
o += dispBarras(meses.slice().reverse(), puesto);
if (sinAportes) o += '<p class="capnota">Your deposits could not be loaded, so Invested is blank for now.</p>';
o += '<details class="rannota dispnota"><summary>Month by month</summary>' + h + '</details>';
body.innerHTML = o;
// La tarjeta vive en el carrusel, que tiene alto fijo y overflow oculto: al
// abrir o cerrar la tabla hay que volver a medirlo, o queda cortada.
var det = body.querySelector('details.dispnota');
if (det) det.addEventListener('toggle', ajustarAlturaDeck);
ajustarAlturaDeck();
}

// Sincronización automática: al abrir la app (y al volver a ella) lee Binance
// en silencio y aplica solo los cambios seguros. Con >=2 posiciones "cerradas"
// (probable billetera Earn fuera de la vista de la clave) NO aplica y avisa.
// Cualquier fallo es silencioso: queda siempre el camino manual en view-bnb.
var BNB_AUTO_MIN_MS = 30 * 60 * 1000;
// El temporizador del aviso OK se guarda (24/09/2026, auditoria A15): un OK
// que se borra a los 8 s, seguido de un error (la recarga que falla
// enseguida), borraba el ERROR a los 8 s, y quedaban datos viejos sin aviso.
// Cada aviso nuevo cancela el temporizador del anterior.
var avisoInicioTimer = null;
function avisoInicio(msg, esOk) {
var el = document.getElementById('autoAviso');
if (!el) return;
clearTimeout(avisoInicioTimer);
avisoInicioTimer = null;
el.innerHTML = '<div class="tmsg ' + (esOk ? 'ok' : 'err') + '">' + msg + '</div>';
el.style.display = '';
if (esOk) avisoInicioTimer = setTimeout(function () { avisoInicioTimer = null; el.style.display = 'none'; el.innerHTML = ''; }, 8000);
}
