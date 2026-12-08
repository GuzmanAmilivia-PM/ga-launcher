// El tablero del Inicio: la tira de indicadores del escritorio, las
// principales posiciones con su mini-grafico y su logo, y el detalle
// desplegable de cada activo (TradingView + indicadores). Los ayudantes de
// % del dia y ganancia (daychgHtml/gananciaHtml) viven aca porque los usan
// las filas del tablero y las de Posiciones. Hasta el 6/09/2026 todo esto
// vivia dentro de graficos.js; se separo por pantalla, sin cambiar una linea.
// Variacion del dia de mercado (verde/rojo), estilo Binance. Va arriba del
// PRECIO, que es el numero que se movio hoy — pedido de Guzman (17/08/2026).
// Antes estaba arriba del valor total, donde se confundia con la ganancia
// acumulada de la posicion.
function daychgHtml(p) {
  if (p.cambioDia === null || p.cambioDia === undefined || p.cambioDia === '' ||
      !isFinite(Number(p.cambioDia))) {
    // D8: el cash no cotiza y su celda vacia esta bien. Para un valor, en
    // cambio, la celda vacia se lee igual que "no se movio" — y no saber no
    // es lo mismo que no moverse. La marca ocupa el mismo renglon que
    // ocuparia el % del dia (.daystale, hermana de .daychg).
    return esFilaCash(p) ? '' : '<span class="daystale">not priced</span>';
  }
  return pctHtml(Number(p.cambioDia), 2, extHtml(p));
}

// El salto fuera de rueda (8/09/2026), pedido de Guzman: "cuando hay un
// salto grande de pre market o after market deberia aparecer entre parentesis
// al costado de ese %". El backend manda cambioExt (el ultimo precio fuera
// de rueda contra el cierre regular) y sesionExt ('pre' | 'post') solo con el
// mercado cerrado; aca se muestra si el salto llega a EXT_UMBRAL_PCT. Un
// movimiento chico fuera de rueda es ruido y no merece el renglon.
var EXT_UMBRAL_PCT = 1;
function extHtml(p) {
  var x = Number(p.cambioExt);
  if (p.cambioExt === null || p.cambioExt === undefined || !isFinite(x) || Math.abs(x) < EXT_UMBRAL_PCT) return '';
  return ' <span class="dayext">(' + (p.sesionExt === 'pre' ? 'pre' : 'post') + ' ' + signoPct(x, 1) + ')</span>';
}

// Ganancia acumulada de la posicion: precio actual contra el precio medio de
// compra. Va arriba del VALOR, que es la plata que representa. Sin precio de
// compra no se muestra nada: el promedio sale de las hojas de cada cuenta y hay
// posiciones (cripto vieja, cash) que no lo tienen. Un cero ahi diria "no
// ganaste nada", que es una afirmacion, no un dato que falta.
function gananciaHtml(p) {
  var pm = Number(p.precioCompra), pa = Number(p.precioActual);
  if (!isFinite(pm) || pm <= 0 || !isFinite(pa) || pa <= 0) return '';
  return pctHtml((pa / pm - 1) * 100, 2);
}
// La ganancia en DOLARES de una posicion (23/09/2026). Sale del VALOR de la
// fila por la razon de precios —valor x (1 − medio/actual)— y no de
// valor − costo: en una posicion normal es lo mismo (qty x (actual − medio)),
// pero hay filas cuyo costo NO esta en dolares (el fondo de Itau cotiza en
// pesos y su `base` llega en pesos contra un valor en dolares: ver
// calcularKpis) y la resta daria un numero sin sentido. Los dos precios estan
// en la misma moneda, asi que el resultado queda en la del valor. Sin precio
// medio o sin valor, null: la pantalla muestra solo el %.
function gananciaUsd(p) {
  var pm = Number(p && p.precioCompra), pa = Number(p && p.precioActual), v = Number(p && p.valor);
  if (!isFinite(pm) || pm <= 0 || !isFinite(pa) || pa <= 0) return null;
  if (p.valor === null || p.valor === undefined || p.valor === '' || !isFinite(v) || v <= 0) return null;
  return v * (1 - pm / pa);
}
// ---------- La tira de indicadores del escritorio (31/08/2026) ----------
// Sale de comparar con IBKR, Schwab, Fidelity, Sharesight y Snowball:
// NINGUNO abre con un grafico, todos abren con numeros. El cambio del dia en
// DOLARES (no solo en %) y el resultado no realizado aparecen en 7-8 de cada
// 10; hoy la app no tenia ni uno ni otro.
//
// Se calcula con lo que YA viene en el payload — ni una llamada mas.
//
// Dos honestidades que no son decorativas:
// - El cambio del dia SOLO suma las posiciones que tienen variacion. Hoy
//   faltan varias (Finnhub frena por IP; ver la entrada del 31/08 en
//   HISTORIAL.md), y sumar como cero las que no tienen daria un numero
//   MENOR al real presentado como completo. Por eso el subtitulo dice sobre
//   cuantas posiciones se calculo cuando no estan todas.
// - El resultado no realizado solo cuenta las que tienen precio de compra
//   conocido: el fondo de Itau y la liquidez no lo tienen.
// D8 (31/08/2026). Fidelity separa "Today's Change" de "Change in Securities
// Not Priced Today" en vez de meter todo en un numero. Aca no se puede copiar
// literal —de lo que no tiene precio de hoy no sabemos NADA, ni siquiera
// cuanto se movio—, asi que la version honesta es sacarlo del calculo y
// decir cuanta plata quedo afuera.
//
// Dos cosas estaban mal antes, y las dos empujaban el numero para el mismo
// lado:
//
//  1. El PORCENTAJE se dividia por la cartera ENTERA mientras que el monto
//     de arriba solo sumaba lo que si tiene precio. Eso equivale a afirmar
//     que lo no cotizado se movio 0%, que es una afirmacion, no un dato. Con
//     la cartera real hay ~12,7% sin precio de hoy: el porcentaje salia
//     aguado como un 25% menos de lo que de verdad se movio la parte medida.
//  2. El CASH se contaba como "sin dato". El cash no cotiza porque no se
//     mueve, no porque falte informacion. Contarlo hacia que el aviso no
//     pudiera desaparecer nunca — y un aviso que esta siempre encendido se
//     aprende a ignorar.
//
// El cash SI entra en el divisor, y ahi no hay contradiccion: de verdad se
// movio 0%. Lo unico que se saca del calculo es lo que no sabemos.
function calcularKpis(data) {
  var pos = (data && data.posiciones) || [];
  var diaUsd = 0, ayerMedido = 0, conDia = 0;
  var sinPrecio = 0, valorSinPrecio = 0;
  var valorConCosto = 0, costo = 0;
  pos.forEach(function (p) {
    var v = Number(p.valor);
    var cd = Number(p.cambioDia);
    var tieneDia = p.cambioDia !== null && p.cambioDia !== undefined && isFinite(cd);
    if (isFinite(v) && v > 0) {
      if (tieneDia) {
        // v es el valor de HOY: lo de ayer es v / (1 + cd/100).
        var ayer = v / (1 + cd / 100);
        if (isFinite(ayer) && ayer > 0) { diaUsd += v - ayer; ayerMedido += ayer; conDia++; }
      } else if (esFilaCash(p)) {
        ayerMedido += v;   // no se movio: aporta al divisor y nada al cambio
      } else {
        sinPrecio++; valorSinPrecio += v;
      }
    }
    // El cash NO tiene resultado no realizado: es plata, no una posicion
    // comprada a un precio. Excluirlo no es una preferencia de presentacion,
    // es un bug encontrado el 31/08/2026 mirando la pantalla con datos
    // reales: la fila de ITAU llega con `base` en PESOS (cientos de miles)
    // contra un valor en dolares (miles), y esa sola fila daba un resultado
    // no realizado negativo de decenas de miles cuando el real era positivo.
    // El SIGNO estaba dado vuelta, no solo el monto.
    var base = Number(p.base);
    if (isFinite(v) && isFinite(base) && base > 0 && !esFilaCash(p)) {
      valorConCosto += v; costo += base;
    }
  });
  var total = Number(data && data.total);
  return {
    diaUsd: conDia ? diaUsd : null,
    diaPct: (conDia && ayerMedido > 0) ? (diaUsd / ayerMedido * 100) : null,
    conDia: conDia,
    sinPrecio: sinPrecio,
    valorSinPrecio: valorSinPrecio,
    // Sobre la cartera entera, para poder decir "esto es un octavo de lo
    // tuyo" y no solo un monto suelto.
    pctSinPrecio: (isFinite(total) && total > 0) ? (valorSinPrecio / total * 100) : null,
    noRealizado: costo > 0 ? (valorConCosto - costo) : null,
    noRealizadoPct: costo > 0 ? ((valorConCosto - costo) / costo * 100) : null
  };
}

// La nota de lo que quedo afuera, SOLO cuando pesa (24/09/2026). Guzman, al
// ver "Today excludes USD … not priced today (3.1%)": "no es minimalista a no
// ser que sea data importante". Un 3% sin precio casi no mueve el numero de
// hoy —el % ya se mide contra la parte con precio—, y un fondo que nunca
// cotiza en el dia dejaba la nota encendida todos los dias: el aviso que se
// aprende a ignorar. Desde HOY_NOTA_UMBRAL_PCT de la cartera si importa (el
// dia que Finnhub frena, faltaba un octavo). Sin total para medir, se dice.
var HOY_NOTA_UMBRAL_PCT = 10;
function notaSinPrecio(k) {
  if (k.diaUsd === null || !k.sinPrecio) return '';
  if (k.pctSinPrecio !== null && k.pctSinPrecio < HOY_NOTA_UMBRAL_PCT) return '';
  return 'excludes ' + fmt(k.valorSinPrecio) + ' not priced today' +
    (k.pctSinPrecio ? ' (' + k.pctSinPrecio.toFixed(1) + '%)' : '');
}

function pintarKpis(data) {
  var el = document.getElementById('kpiStrip');
  if (!el) return;
  var k = calcularKpis(data);
  function celda(etiqueta, valor, pct, clase, nota) {
    return '<div><p class="kpi-et">' + esc(etiqueta) + '</p><p class="kpi-va' + (clase ? ' ' + clase : '') + '">' +
      valor + (pct ? '<span class="kpi-sec">' + pct + '</span>' : '') + '</p>' +
      (nota ? '<p class="kpi-et" style="margin:5px 0 0;letter-spacing:.04em;text-transform:none">' + esc(nota) + '</p>' : '') +
      '</div>';
  }
  var h = '';
  // 1) Hoy, en dolares Y en porcentaje.
  if (k.diaUsd === null) {
    h += celda('Today', '&mdash;', '', '', 'no daily data yet');
  } else {
    // La nota dice la PLATA que quedo afuera, no cuantas posiciones: seis
    // posiciones chicas y una grande se leen igual contadas, y no son lo
    // mismo. Con la cartera real, "6 of 24 positions" suena menor y en plata
    // es un octavo de todo.
    h += celda('Today', (k.diaUsd >= 0 ? '+' : '−') + fmt(Math.abs(k.diaUsd)),
      k.diaPct === null ? '' : signoPct(k.diaPct, 2),
      k.diaUsd >= 0 ? 'up' : 'down',
      notaSinPrecio(k));
  }
  // 2) El resultado no realizado.
  if (k.noRealizado === null) {
    h += celda('Unrealized', '&mdash;', '', '', 'no cost basis');
  } else {
    h += celda('Unrealized', (k.noRealizado >= 0 ? '+' : '−') + fmt(Math.abs(k.noRealizado)),
      signoPct(k.noRealizadoPct, 1), k.noRealizado >= 0 ? 'up' : 'down');
  }
  // 3) La liquidez, que en el telefono vive en su propia linea.
  h += celda('Cash', fmt(data.liquidez),
    (data.liquidezPct ? (data.liquidezPct * 100).toFixed(1) + '%' : ''));
  el.innerHTML = h;
}

// ---------- El "hoy" del telefono (23/09/2026) ----------
// La auditoria general (punto 11) encontro que el cambio del dia estaba
// calculado y solo se veia desde 1100 px: la tira de arriba vive dentro del
// @media de escritorio. En el telefono va en un renglon como el de Cash, con
// el MISMO calculo (calcularKpis) y las mismas honestidades: sin dato se dice
// que no hay, no se pinta un cero, y lo que no tiene precio de hoy se dice en
// plata. Lleva la hora del dato: el total no decia de cuando era.
function horaDelDato(ms, ahora) {
  var t = Number(ms);
  if (!isFinite(t) || t <= 0) return '';
  var d = new Date(t), h = new Date(ahora || Date.now());
  var hora = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  var mismoDia = d.getFullYear() === h.getFullYear() && d.getMonth() === h.getMonth() && d.getDate() === h.getDate();
  return mismoDia ? hora : (d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' + hora);
}
// "· updating" al lado de la hora (23/09/2026, A6): la misma marca que ya
// tienen Dividendos, Aportes y News ("Data from … · updating"). Solo cuando
// lo que se ve tiene mas de ACTUALIZANDO_VIEJO_MS y hay un pedido en camino
// (loadData, arranque.js): con el sondeo de cada minuto, marcar SIEMPRE
// haria parpadear la palabra sesenta veces por hora sobre datos frescos.
var datosActualizando = false;
var ACTUALIZANDO_VIEJO_MS = 2 * 60000;
function textoHoraDato(ms, actualizando, ahora) {
  var cuando = horaDelDato(ms, ahora);
  var viejo = !cuando || ((ahora || Date.now()) - Number(ms) > ACTUALIZANDO_VIEJO_MS);
  var partes = [];
  if (cuando) partes.push(cuando);
  if (actualizando && viejo) partes.push('updating…');
  return partes.length ? '· ' + partes.join(' · ') : '';
}
// La hora que se muestra es la de los PRECIOS (25/09/2026): la primera
// apertura con el mercado abierto puede venir con los del vigia de hasta 20
// min (preciosDesde, Datos.js del Worker) y el precio en vivo llega en el
// sondeo siguiente. Mientras tanto dice esa hora y "updating", haya o no un
// pedido en camino.
function horaDeLosDatos(d) { return d ? (d.preciosDesde || d.actualizado) : null; }
function pintarHoraDato(d) {
  var hora = document.getElementById('hoyHora');
  if (hora) hora.textContent = textoHoraDato(horaDeLosDatos(d), datosActualizando || !!(d && d.preciosDesde));
}
function pintarHoy(data) {
  var linea = document.getElementById('hoyLinea');
  if (!linea) return;
  var val = document.getElementById('hoyVal');
  var pct = document.getElementById('hoyPct');
  var nota = document.getElementById('hoyNota');
  var k = calcularKpis(data);
  pintarHoraDato(data);
  linea.hidden = false;
  if (k.diaUsd === null) {
    val.textContent = '—'; val.className = '';
    pct.textContent = 'no daily data yet'; pct.className = '';
  } else {
    var clase = k.diaUsd >= 0 ? 'up' : 'down';
    val.textContent = fmtSigno(k.diaUsd); val.className = clase;
    pct.textContent = k.diaPct === null ? '' : signoPct(k.diaPct, 2); pct.className = clase;
  }
  if (nota) {
    var texto = notaSinPrecio(k);
    nota.hidden = !texto;
    nota.textContent = texto ? 'Today ' + texto + '.' : '';
  }
}

// ---------- Detalle desplegable por activo + grafico TradingView ----------
var detalleAbierto = null;
// El widget se incrusta como IFRAME, no como <script> de TradingView.
// Antes su loader corria en ESTE documento, el mismo que guarda en localStorage
// la clave de Binance y el token de la API: cualquier alteracion de ese script
// se las llevaba. La URL de incrustacion directa da exactamente el mismo
// widget (la carga igual su loader, pero del otro lado del iframe).
function crearTvWidget(container, symbol) {
  var cfg = {
    symbol: symbol, width: '100%', height: 180, locale: 'es', dateRange: '12M',
    colorTheme: (esTemaClaro() ? 'light' : 'dark'), isTransparent: true, autosize: false
  };
  var fr = document.createElement('iframe');
  fr.src = 'https://s.tradingview.com/embed-widget/mini-symbol-overview/?locale=en#' +
    encodeURIComponent(JSON.stringify(cfg));
  fr.setAttribute('scrolling', 'no');
  fr.setAttribute('frameborder', '0');
  fr.setAttribute('title', 'Chart for ' + symbol);
  // Sin allow-forms/allow-modals/allow-top-navigation: el widget solo dibuja.
  fr.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups');
  fr.setAttribute('referrerpolicy', 'origin');
  fr.style.cssText = 'width:100%;height:180px;border:0;display:block';
  container.appendChild(fr);
  // Tocar el grafico abre TradingView en ESE ticker (pedido de Guzman,
  // 29/08/2026). El toque no puede llegarle al iframe con intencion nuestra
  // (es de otro origen y va sandboxeado), asi que un ancla transparente
  // cubre el widget entero, logo incluido, y lleva directo al grafico web
  // completo de TradingView. Se probo abrir primero la app nativa via su
  // esquema privado (tradingview://) con este mismo ticker: la app SI abre,
  // pero TradingView no documenta en ningun lado el formato del parametro
  // (probados varios, verificado a mano en el telefono el 29-30/08/2026) y
  // siempre cae en la pantalla general en vez del ticker pedido — mostrar
  // eso es peor que no intentarlo, asi que se saco. El link web es simple,
  // predecible y siempre lleva al ticker correcto.
  var web = 'https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(symbol);
  var a = document.createElement('a');
  a.href = web; // link real: largo-toque, "abrir en pestana" y VoiceOver funcionan solo con el HTML
  a.target = '_blank';
  a.rel = 'noopener';
  a.setAttribute('aria-label', 'Open ' + symbol + ' in TradingView');
  a.style.cssText = 'position:absolute;top:0;left:0;right:0;bottom:0;z-index:1';
  container.style.position = 'relative';
  container.appendChild(a);
}
// UN solo signo menos en el titular del detalle (bucle de mejora, vuelta 2,
// 22/11/2026): el monto sale de fmtSigno con el menos tipografico (U+2212) y
// el % de signoPct con un guion, asi que una perdida se leia "−USD 125,000
// -45.5%", dos signos distintos pegados. Se arregla SOLO aca: signoPct lo usa
// toda la app y muchas pruebas fijan su texto.
function pctDetalle(v, dec) { return String(signoPct(v, dec)).replace(/^-/, '−'); }

// Abrir el detalle de una fila de ABAJO (vuelta 2, 22/11/2026): el resultado
// y la grafica quedaban tapados por la barra inferior (medido en Positions,
// ultima fila: la grafica en y=704-894 de 812). La DECISION es una funcion
// pura para poder probarla sin navegador: recibe posiciones de ventana
// (getBoundingClientRect) y devuelve cuantos px desplazar, 0 si ya se ve.
//   filaTop: arriba de la fila tocada; bloqueTop/bloqueFin: lo que tiene que
//   verse entero (resultado + grafica); arriba/abajo: la zona visible, ya
//   descontada la barra inferior y la franja de arriba.
// Si no se ve entero, la fila va arriba de todo (no "lo justo para que entre
// la grafica"): asi la fila tocada sigue siendo la referencia de lo que se abrio.
function desplazoDetalle(filaTop, bloqueTop, bloqueFin, arriba, abajo) {
  var xs = [filaTop, bloqueTop, bloqueFin, arriba, abajo];
  for (var i = 0; i < xs.length; i++) if (typeof xs[i] !== 'number' || !isFinite(xs[i])) return 0;
  if (bloqueTop >= arriba && bloqueFin <= abajo) return 0;
  return Math.round(filaTop - arriba);
}
// La zona visible de la ventana. Abajo: el borde de arriba de la barra
// inferior cuando esta acostada abajo (telefono); en el escritorio la barra es
// una columna a la izquierda y no tapa nada. Arriba: el relleno del body, que
// es env(safe-area-inset-top) — en la app instalada la hora del iPhone va
// encima del contenido —, mas un respiro de 8 px. No hay encabezados fijos.
function zonaVisibleDetalle() {
  var alto = (typeof window !== 'undefined' && window.innerHeight) || 0;
  if (!alto) return null;
  var abajo = alto, arriba = 0;
  try {
    var nav = document.querySelector('.bottomnav');
    var rn = nav && nav.getBoundingClientRect ? nav.getBoundingClientRect() : null;
    if (rn && rn.height > 0 && rn.top > alto / 2 && rn.top < abajo) abajo = rn.top;
  } catch (e) {}
  try {
    var pt = parseFloat(window.getComputedStyle(document.body).paddingTop);
    if (isFinite(pt) && pt > 0) arriba = pt;
  } catch (e) {}
  return { arriba: arriba + 8, abajo: abajo };
}
// Mide y, si hace falta, desplaza. Suave salvo que el sistema pida menos
// movimiento. Sin getBoundingClientRect (los arneses viejos) no hace nada.
function mostrarDetalleEntero(tr, td) {
  try {
    if (!tr || !tr.getBoundingClientRect || !td || !td.querySelector) return;
    var res = td.querySelector('.detres');
    var tv = td.querySelector('.tvwrap');
    var tvVisible = tv && tv.style.display !== 'none' && tv.getBoundingClientRect;
    var ini = res && res.getBoundingClientRect ? res : (tvVisible ? tv : null);
    var fin = tvVisible ? tv : (res && res.getBoundingClientRect ? res : null);
    if (!ini || !fin) return;
    var z = zonaVisibleDetalle();
    if (!z) return;
    var dy = desplazoDetalle(tr.getBoundingClientRect().top, ini.getBoundingClientRect().top,
      fin.getBoundingClientRect().bottom, z.arriba, z.abajo);
    if (!dy) return;
    var quieto = false;
    try { quieto = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    window.scrollBy({ top: dy, left: 0, behavior: quieto ? 'auto' : 'smooth' });
  } catch (e) {}
}
// Los montos del detalle, aparte del resto (7/12/2026): el ojito los repinta
// con el detalle abierto, sin tocar la grafica ni el formulario de editar.
function detalleResHtml(pos) {
  var pm = Number(pos.precioCompra), pa = Number(pos.precioActual);
  if (!(isFinite(pm) && pm > 0 && isFinite(pa) && pa > 0)) return '';
  var gan = gananciaUsd(pos);
  var res = (pa / pm - 1) * 100;
  return '<span class="detlbl">Result</span><b class="' + (res >= 0 ? 'up' : 'down') + '">' +
    (gan !== null ? esc(fmtSigno(gan)) + ' <span class="detsec">' + pctDetalle(res, 1) + '</span>' : pctDetalle(res, 1)) + '</b>';
}
function detalleGridHtml(pos) {
  var pm = Number(pos.precioCompra);
  var tienePm = isFinite(pm) && pm > 0;
  var base = (pos.base !== undefined && pos.base !== null) ? Number(pos.base) : (tienePm && Number(pos.qty) ? pm * Number(pos.qty) : null);
  return '<span><span class="detlbl">Quantity</span><b>' + esc(fmtCant(pos.qty)) + '</b></span>' +
    '<span><span class="detlbl">Average price</span><b>' + (tienePm ? esc(fmtNum(pm)) : '&mdash;') + '</b></span>' +
    '<span><span class="detlbl">Cost basis</span><b>' + (base ? fmt(base) : '&mdash;') + '</b></span>';
}
// El detalle quedaba como estaba al tocar el ojito: con los montos a la vista
// al ocultar, o en **** al mostrar. Lo llama el ojito (arranque.js).
function repintarDetalle() {
  var d = detalleAbierto;
  if (!d || !d.pos || !d.det.parentNode) return;
  var res = d.det.querySelector('.detres'), grid = d.det.querySelector('.detgrid');
  if (res) res.innerHTML = detalleResHtml(d.pos);
  if (grid) grid.innerHTML = detalleGridHtml(d.pos);
}
function toggleDetalle(tr, pos) {
  var mismo = detalleAbierto && detalleAbierto.tr === tr;
  if (detalleAbierto && detalleAbierto.det.parentNode) detalleAbierto.det.parentNode.removeChild(detalleAbierto.det);
  detalleAbierto = null;
  if (mismo) return;
  var det = document.createElement('tr');
  det.className = 'detrow';
  var td = document.createElement('td');
  td.colSpan = tr.children.length;
  var symU = String(pos.symbol || '').toUpperCase();
  // Editable = posicion de PRECIO MANUAL dentro de la pagina de SU cuenta
  // (V16, 29/08/2026): sin proveedor vivo (gfTicker vacio), sin cotizacion
  // cripto, y con la cuenta conocida — hoy, el fondo de Itau. Nacio con el
  // corte a D1: la celda de la planilla que Guzman editaba dejo de llegar.
  // Las criptos de Binance tambien pueden editar SOLO el precio de compra
  // (9/09/2026): lo comprado por Convert o con tarjeta no figura en el
  // historial spot que lee la app, y sin precio medio no hay % de ganancia.
  // El precio actual de una cripto sigue viniendo del mercado.
  var editable = !!pos.cuenta && !pos.gfTicker && symU !== 'USDT' && symU !== 'LIQUIDEZ';
  var soloCompra = !!pos.cripto;
  // La cantidad y la ganancia en DOLARES (23/09/2026, auditoria general,
  // punto 13): el detalle decia precio medio, costo y un %, y no cuanto
  // tenes ni cuanta plata va ganada — lo primero que muestra un broker.
  //
  // EL ORDEN (21/11/2026, bucle de mejora: "lo principal en grande y la
  // grafica en el centro optico"): el Result era el cuarto dato de la grilla,
  // a 15 px, y la grafica quedaba despues de los indicadores, ~620 px abajo —
  // fuera de la primera pantalla del telefono. Ahora: (1) el Result como
  // titular, (2) la grafica, (3) la grilla con los otros tres datos, (4)
  // editar precios, (5) los indicadores enteros, sin plegar. Son los MISMOS
  // datos: solo cambio el orden y el tamano. Sin precio medio no hay titular
  // (no se pinta uno vacio) y la grafica queda primera.
  var html = '';
  var resHtml = detalleResHtml(pos);
  if (resHtml) html += '<div class="detres">' + resHtml + '</div>';
  html += '<div class="tvwrap"></div>';
  html += '<div class="detgrid">' + detalleGridHtml(pos) + '</div>';
  if (editable) {
    html += '<div class="detedit">' +
      '<button type="button" class="detedit-abrir">' + (soloCompra ? 'Set buy price' : 'Edit prices') + '</button>' +
      '<div class="detedit-form" hidden>' +
      (soloCompra ? '' : '<label><span class="detlbl">Current price</span><input class="detedit-pa" type="number" inputmode="decimal" step="any" min="0"></label>') +
      '<label><span class="detlbl">Buy price (last lot)</span><input class="detedit-pc" type="number" inputmode="decimal" step="any" min="0"></label>' +
      '<div class="detedit-botones"><button type="button" class="detedit-guardar">Save</button><button type="button" class="detedit-cerrar">Cancel</button></div>' +
      '<p class="detedit-msg"></p>' +
      '</div></div>';
  }
  html += '<div class="detfund"></div>';
  td.innerHTML = html;
  det.appendChild(td);
  tr.parentNode.insertBefore(det, tr.nextSibling);
  if (editable) wireEditPrecios(td, pos);
  if (symU && symU !== 'USDT' && symU !== 'ITAU') {
    crearTvWidget(td.querySelector('.tvwrap'), pos.cripto ? ('BINANCE:' + symU + 'USDT') : symU);
  } else {
    td.querySelector('.tvwrap').style.display = 'none';
  }
  detalleAbierto = { tr: tr, det: det, pos: pos };
  cargarFundamentales(symU, td.querySelector('.detfund'));
  // Solo al ABRIR (cerrar sale arriba, por `mismo`). Despues de los
  // indicadores: si vienen de lo guardado ya estan pintados, pero van debajo
  // de la grafica y no mueven lo que se mide.
  mostrarDetalleEntero(tr, td);
}

// El formulario de editar precios de una posicion MANUAL (V16, 29/08/2026).
// El permiso de escribir lo decide el backend (posicion_editar rechaza toda
// posicion con proveedor vivo): aca solo se muestra el formulario cuando
// tiene sentido y se pinta la respuesta tal cual.
function wireEditPrecios(td, pos) {
  var abrir = td.querySelector('.detedit-abrir');
  var form = td.querySelector('.detedit-form');
  var inPa = td.querySelector('.detedit-pa');
  var inPc = td.querySelector('.detedit-pc');
  var msg = td.querySelector('.detedit-msg');
  var btn = td.querySelector('.detedit-guardar');
  var cerrar = td.querySelector('.detedit-cerrar');
  if (!abrir || !form || !btn) return;
  abrir.onclick = function () {
    form.hidden = !form.hidden;
    if (!form.hidden) {
      if (inPa && Number(pos.precioActual) > 0) inPa.value = Number(pos.precioActual);
      if (inPc && Number(pos.precioCompra) > 0) inPc.value = Number(pos.precioCompra);
    }
  };
  if (cerrar) cerrar.onclick = function () { form.hidden = true; if (msg) msg.textContent = ''; };
  btn.onclick = function () {
    var pa2 = inPa && inPa.value !== '' ? Number(inPa.value) : null;
    var pc2 = inPc && inPc.value !== '' ? Number(inPc.value) : null;
    if (pa2 === null && pc2 === null) { if (msg) msg.textContent = 'Enter at least one price.'; return; }
    btn.disabled = true;
    if (msg) msg.textContent = 'Saving...';
    google.script.run.withSuccessHandler(function (r) {
      btn.disabled = false;
      if (!r || !r.ok) { if (msg) msg.textContent = msgBackend(r) || 'Could not save.'; return; }
      // El resultado va al aviso FLOTANTE (9/10/2026, auditoria, resto de
      // A2): se escribia en esta fila y la linea de abajo repinta la tabla de
      // la cuenta, asi que el mensaje se iba en el mismo instante.
      if (msg) msg.textContent = '';
      if (typeof avisoFlotante === 'function') {
        avisoFlotante('&#10003; ' + (esc((r.mensajes || []).join(' ')) || 'Prices saved.'), true);
      }
      // La cuenta abierta se refresca con los numeros nuevos; la funcion
      // vive en vistas.js (ambito global compartido, cargado antes).
      if (typeof recargarCuentaAbierta === 'function') recargarCuentaAbierta();
    }).withFailureHandler(function () {
      btn.disabled = false;
      if (msg) msg.textContent = 'Network error: could not save.';
    }).editarPrecioManual({ cuenta: pos.cuenta, symbol: pos.symbol, precioActual: pa2, precioCompra: pc2 });
  };
}

// ---------- Indicadores del detalle (V14) ----------
// Los numeros duros de la posicion, con el multiplo que le corresponde a su
// tipo de activo y comparado contra SU PROPIA mediana historica. El backend
// (fn 'fundamentales') decide QUE indicadores tienen sentido para cada clase
// y manda los textos resueltos: aca solo se pinta.
//
// Cache en memoria por simbolo: el detalle se abre y se cierra todo el tiempo
// y los fundamentales no cambian en una sesion. El backend ademas cachea 6 h.
var fundCache = {};
// Y una copia EN EL TELEFONO (bucle de mejora, vuelta 2, 22/11/2026): la de
// memoria muere al cerrar la app, asi que cada vez que se reabria el detalle
// mostraba "Loading indicators..." de nuevo. Ahora se pinta enseguida la
// ultima respuesta sana y se pide lo fresco igual, por detras (el patron de
// REND_CACHE en rendimiento.js y de ga_cache_acc en vistas.js).
// UNA sola clave con una LISTA adentro, la mas reciente primero: GA_CACHES
// (paneles.js) es una lista fija que recorre el borrado de emergencia, y una
// clave por simbolo quedaria viva despues de "Olvide mi clave". Lista y no
// mapa: un objeto pone primero las claves numericas (un ticker como "7203") y
// el orden de "mas reciente" se perderia. Con TOPE, para no llenar el
// almacenamiento con cada simbolo que se mira en la Watchlist.
// Se lee localStorage directo y no con cacheLeer: esa vive en paneles.js, que
// carga despues (aca se usaria igual solo en tiempo de ejecucion, pero asi
// el bloque se prueba solo).
var FUND_CACHE = 'ga_cache_fund';
var FUND_TOPE = 40;
function fundSana(r) { return !!(r && typeof r === 'object' && r.ok !== false && !r.error); }
function fundGuardados() {
  try {
    var j = JSON.parse(localStorage.getItem(FUND_CACHE) || 'null');
    return (j && Array.isArray(j.data)) ? j.data : [];
  } catch (e) { return []; }
}
function fundGuardadoDe(symbol) {
  var l = fundGuardados();
  for (var i = 0; i < l.length; i++) {
    if (l[i] && l[i].s === symbol && fundSana(l[i].data)) return l[i].data;
  }
  return null;
}
function fundGuardar(symbol, r) {
  try {
    var l = fundGuardados().filter(function (e) { return e && e.s !== symbol; });
    l.unshift({ s: symbol, t: Date.now(), data: r });
    if (l.length > FUND_TOPE) l = l.slice(0, FUND_TOPE);
    localStorage.setItem(FUND_CACHE, JSON.stringify({ t: Date.now(), data: l }));
  } catch (e) {}
}
function cargarFundamentales(symbol, caja) {
  if (!symbol || !caja) return;
  // De quien es la caja AHORA (7/12/2026). La ficha de la Watchlist de
  // escritorio usa siempre la misma: sin esto, la respuesta tardia de un simbolo
  // que ya no esta elegido pintaba sus indicadores bajo el nombre de otro. Va
  // antes de los retornos por cache: elegir uno guardado tambien la reclama.
  caja._fundDe = symbol;
  if (fundCache[symbol]) { pintarFundamentales(fundCache[symbol], caja); return; }
  var guardado = fundGuardadoDe(symbol);
  if (guardado) pintarFundamentales(guardado, caja);
  else caja.innerHTML = '<p class="detfund-cargando">Loading indicators...</p>';
  google.script.run.withSuccessHandler(function (r) {
    if (fundSana(r)) {
      fundCache[symbol] = r;
      fundGuardar(symbol, r);
    } else if (guardado) {
      // Un ok:false (o una respuesta vacia) con algo guardado NO pisa nada:
      // ni lo guardado ni lo que ya esta pintado.
      fundCache[symbol] = guardado;
      return;
    } else if (r) {
      fundCache[symbol] = r;
    }
    // El detalle pudo cerrarse mientras el pedido viajaba: sin este chequeo
    // se escribiria sobre un nodo que ya no esta en la pagina.
    if (caja.parentNode && caja._fundDe === symbol) pintarFundamentales(r, caja);
  }).withFailureHandler(function (err) {
    // Sin red, lo guardado que ya se pinto se queda; el error solo se dice
    // cuando no habia nada que mostrar.
    if (guardado) return;
    if (caja.parentNode && caja._fundDe === symbol) caja.innerHTML = '<p class="detfund-cargando">' + esc(msgErr(err, 'The indicators')) + '</p>';
  }).getFundamentales({ symbol: symbol });
}

function pintarFundamentales(r, caja) {
  if (!r) { caja.innerHTML = ''; return; }
  var h = '';
  if (r.ok === false) {
    // Un simbolo sin cobertura no es un error de la app: se dice y punto.
    h = '<p class="detfund-cargando">' + esc(msgBackend(r)) + '</p>';
    caja.innerHTML = h;
    return;
  }
  // La ficha CURADA de un ETF (14/09/2026): datos cargados a mano en el
  // Worker (EtfValuacion.js), asi que SIEMPRE se dice de cuando son y de
  // donde salieron, y una ficha vieja se atenua en vez de leerse como actual.
  // Primero que multiplo manda para ESTE fondo y por que: es lo que Guzman
  // pidio ("analizado caso a caso"), y lo que ningun proveedor da.
  var etf = r.etf || null;
  var viejo = !!(etf && etf.viejo);
  if (etf) {
    h += '<p class="detfund-tit">What to read here</p>' +
      '<p class="detfund-nota' + (viejo ? ' detfund-viejo' : '') + '"><b>' + esc(etf.manda) + '.</b> ' + esc(etf.porque) + '</p>' +
      '<p class="detfund-asof">as of ' + esc(fechaDia(etf.asOf)) + ', source ' + esc(etf.fuente) +
      (viejo ? ' · <b>' + esc(etf.dias) + ' days old</b>' : '') + '</p>';
  }
  var ind = r.indicadores || [];
  // De CUANDO son los multiplos de una accion (24/11/2026). El proveedor no
  // siempre tiene el ultimo balance: el PER de ASML salia de balances al
  // 28/06 con el tercer trimestre publicado hacia 41 dias, y la ficha lo
  // mostraba como el de hoy. El Worker manda hasta que balance llegan
  // (datosAl) y si ya se publico uno posterior (atrasado): entonces el aviso
  // va ARRIBA de la tabla y la tabla se atenua, igual que la ficha vieja de
  // un ETF. El numero no se corrige a mano: se dice de cuando es.
  var atrasado = !etf && r.atrasado === true && !!r.datosAl && !!(r.ultimoBalance && r.ultimoBalance.periodo);
  if (atrasado) {
    h += '<p class="detfund-aviso"><b>Out of date.</b> These ratios use financial statements through ' + esc(fechaDia(r.datosAl)) +
      '. The quarter ended ' + esc(fechaDia(r.ultimoBalance.periodo)) + ' has already been reported and the data provider has not loaded it yet.</p>';
  }
  if (ind.length) {
    h += '<div class="detfund-tabla' + ((viejo || atrasado) ? ' detfund-viejo' : '') + '">';
    ind.forEach(function (i) {
      h += '<div class="detfund-fila"><span>' + esc(i.nombre) + '</span><b>' + esc(i.valor) + '</b>' +
        (i.contexto ? '<em>' + esc(i.contexto) + '</em>' : '') + '</div>';
    });
    h += '</div>';
    if (!etf && r.datosAl && !atrasado) {
      h += '<p class="detfund-asof">financial statements through ' + esc(fechaDia(r.datosAl)) + ', source Finnhub</p>';
    }
  }
  var e = r.estimaciones || {};
  var pr = e.proximoReporte;
  if (e.forwardPE || pr || e.consenso) {
    h += '<p class="detfund-tit">Looking forward</p><div class="detfund-tabla">';
    if (e.forwardPE) {
      // El PER a futuro no trae fecha y en muchas acciones no se mueve con el
      // precio: el proveedor lo recalcula cada tanto. El Worker anota desde
      // cuando no cambia; se dice cuando lleva dias igual (forwardQuieto) y se
      // marca cuando es anterior al ultimo balance (forwardVencido).
      var fw = e.forwardPEG ? 'forward PEG ' + esc(e.forwardPEG) : '';
      var fwFecha = '';
      if (e.forwardDesde && (e.forwardQuieto || e.forwardVencido)) {
        fwFecha = 'unchanged since ' + (e.forwardDesdeExacto === false ? 'at least ' : '') + esc(fechaDia(e.forwardDesde));
        if (e.forwardVencido) {
          fwFecha = 'Out of date: ' + fwFecha + ', before the last earnings report' +
            (e.ultimoReporte ? ' (' + esc(fechaDia(e.ultimoReporte)) + ')' : '');
        }
      }
      h += '<div class="detfund-fila"><span>Forward P/E</span><b' + (e.forwardVencido ? ' class="detfund-viejo"' : '') + '>' + esc(e.forwardPE) + '</b>' +
        (fw ? '<em>' + fw + '</em>' : '') +
        (fwFecha ? '<em' + (e.forwardVencido ? ' class="detfund-alerta"' : '') + '>' + fwFecha + '</em>' : '') + '</div>';
    }
    if (pr) {
      var det = [];
      if (pr.epsEstimado) det.push('EPS ' + pr.epsEstimado + ' expected');
      if (pr.ventasEstimadas) det.push('revenue ' + pr.ventasEstimadas);
      h += '<div class="detfund-fila"><span>Next earnings</span><b>' + esc(fechaDia(pr.fecha)) +
        (pr.cuando ? ' <em style="display:inline">(' + esc(pr.cuando) + ')</em>' : '') + '</b>' +
        (det.length ? '<em>' + esc(det.join(' · ')) + '</em>' : '') + '</div>';
    }
    if (e.consenso) {
      var c = e.consenso;
      h += '<div class="detfund-fila"><span>Analyst consensus</span><b>' + c.compra + ' buy · ' + c.mantener + ' hold · ' + c.venta + ' sell</b>' +
        '<em>' + (c.periodo ? 'as of ' + esc(fechaDia(c.periodo)) + ' · ' : '') + 'what other analysts publish, not a suggestion from this app</em></div>';
    }
    h += '</div>';
  }
  // Las tenencias principales del ETF, con fecha y fuente: para ver cuanto del
  // fondo son tres nombres (SMH: NVDA ~22%). Sin top cargado se dice cuantas
  // tenencias tiene y que el top no esta, no se inventa una lista.
  if (etf && etf.tenencias) {
    var ten = etf.tenencias;
    if (ten.top && ten.top.length) {
      h += '<p class="detfund-tit">Top holdings</p><div class="detfund-tabla' + (viejo ? ' detfund-viejo' : '') + '">';
      ten.top.forEach(function (x) {
        h += '<div class="detfund-fila"><span>' + esc(x.s) + '</span><b>' + esc(Number(x.peso).toFixed(2)) + '%</b></div>';
      });
      h += '</div><p class="detfund-asof">' + (ten.top10Pct !== null && ten.top10Pct !== undefined ? 'top 10 = ' + esc(ten.top10Pct) + '% · ' : '') +
        esc(ten.total) + ' holdings · as of ' + esc(fechaDia(ten.fecha)) + ', source ' + esc(ten.fuente) + '</p>';
    } else if (ten.total) {
      h += '<p class="detfund-asof">' + esc(ten.total) + ' holdings (as of ' + esc(fechaDia(ten.fecha)) + ', source ' + esc(ten.fuente) + ') · top holdings not loaded</p>';
    }
  }
  (r.notas || []).forEach(function (n) {
    h += '<p class="detfund-nota">' + esc(n) + '</p>';
  });
  caja.innerHTML = h;
  // El panel cambio de alto: la tarjeta que lo contiene tiene que seguirlo.
  if (typeof ajustarAlturaDeck === 'function') ajustarAlturaDeck();
}
// ---------- Principales posiciones (Inicio) ----------
var holdingsExpanded = false;
var lastHoldings = [];
// Las filas pintadas ({symbol, tr}), para poder actualizar EN EL LUGAR. Las
// cabeceras de seccion se fueron el 13/09/2026 con los rotulos ETFs/Stocks.
var holdFilas = [];
// Tipo visual de una posicion; TIPO_LABELS (vistas.js) le pone el nombre.
function tipoDe(h) {
return (h.tipo === 'accion' || h.tipo === 'etf' || h.tipo === 'cripto' || h.tipo === 'cash') ? h.tipo : (h.cripto ? 'cripto' : 'accion');
}
// Agrupado por tipo (referencia de Guzman, 18/08/2026: la lista de mercado de
// TradingView): las secciones separan acciones de ETFs y cripto. Dentro de
// cada grupo se conserva el orden que ya viene (valor descendente).
//
// Los ETFs van PRIMERO desde el 22/08/2026 (pedido de Guzman). Tiene sentido
// con su cartera: los dos ETFs mas grandes (VOO y QQQ) pesan mas que
// cualquier accion suelta, asi que lo primero que se ve es lo que mas pesa.
function ordenarPorTipo(list) {
var orden = ['etf', 'accion', 'cripto'];
var out = [];
orden.forEach(function (t) { list.forEach(function (h) { if (tipoDe(h) === t) out.push(h); }); });
list.forEach(function (h) { if (orden.indexOf(tipoDe(h)) === -1) out.push(h); });
return out;
}
// La fila se arma en UN solo lugar, la use quien la use (crear o actualizar):
// test-posiciones verifica aca que cada porcentaje quede en su columna.
// Sin columna de cantidad (pedido de Guzman): la cantidad vive en el detalle.
// ---------- Mini-grafico por posicion (V6) ----------
// Los cierres del ultimo mes por simbolo llegan en el payload COMPLETO
// (data.sparks); el poll de 60 s no los trae, porque un mes de cierres no
// cambia en 60 segundos. Por eso una respuesta sin el dato NO borra el que
// ya estaba — mismo criterio defensivo que el indice y la serie del grupo.
var sparksPorSym = {};
function aplicarSparks(data) {
var s = data && data.sparks;
// Un objeto VACIO tambien se ignora: el backend manda {} cuando no pudo leer
// los cierres guardados, y pisar con vacio
// borraria dibujos que siguen siendo validos. Auditoria del 22/08/2026.
if (!s || typeof s !== 'object' || !Object.keys(s).length) return;
sparksPorSym = s;
}
// Un <svg> escrito a mano: dibujar 7 lineas de 24 puntos no justifica una
// libreria (regla R2), y una <polyline> es exactamente eso.
// 64x28 desde el 22/08/2026: al sacar las columnas de monto y ganancia sobro
// ancho, y el dibujo de 46x20 quedaba chico para lo que ahora es el dato
// principal de la fila junto al precio. El alto tambien sube — la escala usa
// todo el alto disponible, asi que un mini-grafico mas alto DISTINGUE mejor
// los movimientos chicos, no solo se ve mas grande.
var SPARK_W = 80, SPARK_H = 32;
// Cada relleno necesita su propio degradado: dos <svg> con el MISMO id de
// gradiente se pisan (el navegador usa el primero que encuentra) y el segundo
// saldria pintado del color del primero — verde bajo una linea roja.
var _sparkId = 0;
// w/h opcionales: la tabla de posiciones usa el tamano chico de siempre, y la
// mini de Evolucion pide uno ancho y bajo. Misma funcion para las dos — el
// dibujo ya estaba probado y no tiene sentido tener dos.
//
// `opts.area` rellena debajo de la linea. En la TABLA no va: siete filas con
// relleno la vuelven pesada.
//
// LOS PUNTOS POR VALOR SE SACARON (23/08/2026). El pedido original fue por el
// rango 1S, que se veia "facetado, tipo montana con quiebres duros" — y la
// causa eran los DATOS, no el dibujo: el historico guarda un valor por dia, o
// sea 7 puntos y 6 tramos rectos por semana. Se intento marcarlos con un
// circulo para que el codo se leyera como dato y no como defecto. No funciono:
// "saca los puntitos esos". Lo que SI resolvio el problema fue achicar el
// dibujo — de 305 unidades de ancho a 100 (EVO_W), el tramo de una semana pasa
// de 50px a 16 y el codo se disimula solo. Si algun dia vuelve a aparecer
// facetado, la palanca es el TAMANO, no marcar los puntos: ya se probo y se
// descarto. (Decia "a 87", que es el ancho MEDIDO de la celda en pantalla, no
// el del dibujo; con 87 la cuenta de al lado no cierra. Auditoria del
// 23/08/2026.)
function sparkSvg(serie, w, h, dicePct, opts) {
if (!serie || serie.length < 2) return '';
var o = opts || {};
var W = w || SPARK_W, H = h || SPARK_H;
// Un mes plano (o un solo precio repetido) se dibuja como una raya al medio,
// no como una division por cero.
var pad = 2, alto = H - pad * 2, ancho = W - pad * 2;
// `opts.xs` = la FECHA de cada valor, y con ella el eje horizontal se reparte
// por TIEMPO y no por posicion en la lista (13/09/2026). Sin esto la mini de
// Evolucion mentia en YTD: el historico guarda 8 cierres MENSUALES hasta julio
// y uno DIARIO desde agosto, asi que siete meses (+25%) se apretaban en el
// primer sexto del ancho —el "escalon gigante"— y las ultimas seis semanas,
// casi planas, se estiraban por todo el resto. El grafico grande nunca tuvo el
// problema porque su eje X siempre fue la fecha. Los cierres por posicion NO
// mandan xs: son dias seguidos, donde repartir por indice da lo mismo.
var xsDato = (o.xs && o.xs.length === serie.length) ? o.xs : null;
// MENOS PUNTOS DE LOS QUE HAY, a proposito (13/09/2026, Guzman: "para YTD no
// deberia marcar todos los puntos... tanto punto no suma, resta"). Estos
// dibujos miden ~60px EN PANTALLA: con 24 cierres —o los 47 del YTD— cada
// tramo cae a 2px y el conjunto se lee como ruido, no como una tendencia. El
// que llama pasa el cupo porque es el unico que sabe cuanto mide su celda.
//
// LTTB, el mismo del grafico grande: ELIGE PUNTOS REALES (cada valor dibujado
// es plata que tuviste de verdad ese dia, no un promedio inventado) y conserva
// los picos, que es lo que "uno cada N" se saltea. El primero y el ultimo
// nunca se tocan. Si por lo que sea no esta cargado, se dibuja todo: menos
// lindo, nunca mal.
// Sin cupo pedido, sale del tamano del dibujo: ~6 unidades por tramo. Las
// filas de posiciones (80 de ancho) pasan de 24 cierres a 13, y la watchlist
// (64) a 11 — que es la captura que mando Guzman: los serruchos de VOO, QQQ y
// SMH eran 24 tramos de menos de 3px en una celda de 66px. Seis y no cuatro
// como el grafico grande porque estas celdas se dibujan MAS CHICAS de lo que
// dice su viewBox (se estiran con preserveAspectRatio="none").
var cupo = (o.cupo >= 3) ? o.cupo : Math.max(3, Math.round(W / 6));
if (serie.length > cupo) {
  // CON FECHAS, equidistantes EN EL CALENDARIO (13/09/2026, Guzman: "al final
  // pone varios puntos... unos 12 puntos maximo, equidistantes en fecha"). LTTB
  // reparte por DETALLE, no por tiempo: como el historico tiene 8 cierres
  // mensuales hasta julio y uno diario desde agosto, amontonaba casi todos los
  // puntos elegidos en el ultimo mes. Ahora se parte el periodo en tramos
  // iguales y se toma el cierre MAS CERCANO a cada marca — sigue siendo un
  // valor real que tuviste ese dia, nunca un promedio. Si dos marcas caen sobre
  // el mismo cierre (donde hay un solo dato al mes) se dibuja una vez sola:
  // mejor menos puntos que repetir uno y fingir una densidad que no existe.
  if (xsDato) {
    var _x0 = Number(xsDato[0]), _x1 = Number(xsDato[serie.length - 1]);
    var _sv = [], _sx = [], _ult = -1;
    for (var _i = 0; _i < cupo; _i++) {
      var _meta = _x0 + ((_x1 - _x0) * _i) / (cupo - 1);
      var _mejor = 0, _dist = Infinity;
      for (var _k = 0; _k < serie.length; _k++) {
        var _d = Math.abs(Number(xsDato[_k]) - _meta);
        if (_d < _dist) { _dist = _d; _mejor = _k; }
      }
      // Los dos extremos se clavan: el ultimo es el valor de HOY y el primero
      // la base, y de esos dos sale el % que se lee al lado del dibujo.
      if (_i === cupo - 1) _mejor = serie.length - 1;
      if (_i === 0) _mejor = 0;
      if (_mejor === _ult) continue;
      _ult = _mejor;
      _sv.push(serie[_mejor]); _sx.push(xsDato[_mejor]);
    }
    serie = _sv; xsDato = _sx;
  } else if (typeof submuestrearLTTB === 'function') {
    // Sin fechas —los cierres por posicion, que son dias seguidos y ya estan
    // parejos— sigue LTTB, que ademas conserva los picos del mes.
    var _pares = submuestrearLTTB(serie.map(function (v, i) {
      return { x: i, y: v };
    }), cupo);
    serie = _pares.map(function (q) { return q.y; });
  }
}
// La escala vertical se mide sobre lo que SE DIBUJA (despues del submuestreo):
// si se midiera sobre la serie entera y LTTB dejara afuera el maximo, la linea
// nunca llegaria al borde de arriba y el dibujo perderia alto sin razon.
var min = serie[0], max = serie[0];
for (var i = 1; i < serie.length; i++) { if (serie[i] < min) min = serie[i]; if (serie[i] > max) max = serie[i]; }
var rango = max - min;
var xIni = xsDato ? Number(xsDato[0]) : 0;
var xSpan = xsDato ? (Number(xsDato[serie.length - 1]) - xIni) : 0;
// Fechas iguales, al reves o no numericas: se vuelve al reparto por indice en
// vez de dibujar una division por cero.
if (!(xSpan > 0)) xsDato = null;
var pts = [], xs = [];
for (var j = 0; j < serie.length; j++) {
var x = xsDato ? pad + ((Number(xsDato[j]) - xIni) / xSpan) * ancho
              : pad + (j * ancho) / (serie.length - 1);
var y = pad + (rango === 0 ? alto / 2 : alto - ((serie[j] - min) / rango) * alto);
xs.push(x);
pts.push(x.toFixed(1) + ',' + y.toFixed(1));
}
// El color sale del TEMA, no de un hexadecimal fijo: la app tiene tema claro y
// ahi el verde es #0f9d58 (el #22c55e del tema oscuro sobre fondo blanco da
// 2,3:1 de contraste, por debajo del minimo). Va como clase porque un
// stroke="var(--green)" en el ATRIBUTO no lo resuelve el navegador.
var sube = serie[serie.length - 1] >= serie[0];
var pct = serie[0] ? ((serie[serie.length - 1] / serie[0] - 1) * 100) : 0;
// El texto para lectores de pantalla no es adorno: la columna se llama "Mes" y
// sin esto anuncia siete celdas VACIAS — promete un dato y no lo entrega.
var dicho = (pct >= 0 ? '+' : '') + pct.toFixed(1) + '% ' + (dicePct || 'this month');
// El relleno baja hasta el borde de abajo (H), no hasta H-pad: apoyado en el
// piso de la tarjeta parece un area, flotando 2px parece un error.
var relleno = '';
if (o.area) {
var gid = 'sparkfill' + (++_sparkId);
relleno = '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
'<stop offset="0" stop-color="currentColor" stop-opacity=".26"/>' +
'<stop offset="1" stop-color="currentColor" stop-opacity="0"/>' +
'</linearGradient></defs>' +
'<path class="sparkarea" fill="url(#' + gid + ')" d="M' + pts.join(' L') +
' L' + xs[xs.length - 1].toFixed(1) + ',' + H + ' L' + xs[0].toFixed(1) + ',' + H + ' Z"/>';
}
return '<svg class="spark ' + (sube ? 'sube' : 'baja') + '" width="' + W + '" height="' + H +
// El viewBox tiene que ser el MISMO W/H con el que se calcularon los puntos.
// Quedo en SPARK_W/SPARK_H al generalizar la funcion y la mini de Evolucion
// —que dibuja en 300x44— salia recortada: se veia un pedacito de linea y el
// resto afuera del cuadro. Lo agarro una captura de Guzman, no una prueba.
// preserveAspectRatio="none" para que la linea ocupe TODO el ancho: una
// sparkline se estira a proposito, no se centra con bordes vacios.
'" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + dicho + '">' +
relleno + '<polyline points="' + pts.join(' ') + '"/></svg>';
}
function sparkDe(h) {
var s = sparksPorSym[String(h && h.symbol || '').toUpperCase()];
return sparkSvg(s);
}
// Logos de verdad en vez de las iniciales (pedido de Guzman, 22/08/2026: "en
// TradingView se ve mejor... y me gustaria que aparezcan los logos asi").
//
// Las dos fuentes van POR TICKER, no por dominio. Es la propiedad importante:
// el ticker ES la identidad del activo, asi que un logo o carga el correcto o
// no carga nada. La primera version usaba Clearbit, que pide el DOMINIO de la
// empresa: obligaba a mantener una tabla adivinada a mano y, peor, un dominio
// mal adivinado habria mostrado el logo de OTRA empresa al lado de plata de
// verdad — un error que no se ve como error. (Ademas Clearbit ya no responde:
// verificado el 22/08/2026, no devuelve nada.)
//
// Cobertura medida contra la cartera real ese dia: 16 de 19 acciones/ETFs, y
// 4 de 6 criptos. Lo que no esta en ninguna de las dos (NA9 en Xetra, TEP en
// Paris, MPT) se queda con las iniciales de siempre — que es el
// comportamiento anterior, no una falla. Desde el 9/09/2026 las criptos
// salen de CoinCap, que cubre las seis (probado ticker por ticker).
function logoUrl(h) {
var sym = String(h.symbol || '').toUpperCase();
if (tipoDe(h) === 'cash') return null;
// Un logo declarado por el backend GANA sobre el servicio por ticker
// (27/08/2026). El servicio acierta en la mayoria, pero busca por ticker y un
// ticker se REUSA: para SPCX (SpaceX, que salio a bolsa el 12/06/2026)
// devolvia el logo de la gestora que lo tenia antes — un logo ajeno al lado
// de un simbolo se lee como si fuera el suyo.
if (h.logo) return h.logo;
// Cripto: los iconos de CoinCap, por ticker en minusculas (9/09/2026). El set
// anterior (cdn.jsdelivr.net) no tenia a RUNE ni a POL; a la tarde se probo
// el servidor de Binance (bin.bnbstatic.com) y contesta 403 a TODOS los
// tickers —salio publicado y Guzman vio las seis criptos sin imagen—. CoinCap
// da 200 image/png a las ocho probadas (BTC, ETH, BNB, SOL, RUNE, POL, THETA,
// USDT); un ticker que no tiene se cae a las iniciales.
if (tipoDe(h) === 'cripto') return 'https://assets.coincap.io/assets/icons/' + encodeURIComponent(sym.toLowerCase()) + '@2x.png';
return 'https://assets.parqet.com/logos/symbol/' + encodeURIComponent(sym);
}
// Si el logo no carga (dominio sin logo, cripto fuera del set, sin red), se
// cae a las iniciales de siempre — nunca queda un hueco vacio.
// Y se le avisa al service worker (5/12/2026): desde hoy los logos quedan
// guardados en el telefono (sw.js, LOGOS) y el no puede distinguir un logo de
// un error — la respuesta de esos servidores le llega cerrada. El aviso borra
// la copia, asi la proxima vez se vuelve a pedir en vez de quedar rota.
function _sinLogo(img) {
img.style.display = 'none';
if (img.nextElementSibling) img.nextElementSibling.style.display = 'flex';
try {
  var sw = navigator.serviceWorker && navigator.serviceWorker.controller;
  if (sw && img.src) sw.postMessage({ logoRoto: img.src });
} catch (e) {}
}
// Engancha el fallback de cada logo recien pintado. Va por JS y no por un
// atributo `onerror` en el HTML porque la politica de contenido no permite
// codigo inline: con el atributo, el navegador lo BLOQUEA y el circulo queda
// vacio. Se llama despues de escribir cada tabla.
function engancharLogos(contenedor) {
if (!contenedor || !contenedor.querySelectorAll) return;
var imgs = contenedor.querySelectorAll('img.holdlogo');
for (var i = 0; i < imgs.length; i++) {
  var img = imgs[i];
  if (img._enganchado) continue;
  img._enganchado = true;
  img.onerror = function () { _sinLogo(this); };
  // Un logo que ya fallo antes de que llegaramos a engancharlo (viene del
  // cache del navegador) no vuelve a disparar onerror: se mira el estado.
  if (img.complete && img.naturalWidth === 0) _sinLogo(img);
}
}
// La celda de identidad (logo + simbolo + descripcion) se arma en UN solo
// lugar: la usan la tarjeta del Inicio (aca abajo) y la pantalla Posiciones
// (renderPosiciones, vistas.js). Devuelve el contenido, sin el <td>: cada
// tabla pone el suyo.
// `descHtml` (opcional, YA escapado por quien lo manda): reemplaza el nombre
// en el renglon de abajo. El detalle de cuenta pone ahi el valor y la
// ganancia (8/09/2026).
function celdaInstrumentoHtml(h, descHtml) {
var sym = String(h.symbol || '');
var inic = sym.length <= 3 ? sym : sym.slice(0, 2);
var logo = logoUrl(h);
// El `onerror` NO va inline: la politica de contenido de la app no permite
// codigo dentro del HTML (script-src sin unsafe-inline), asi que ese handler
// nunca corria y un logo que no existe dejaba el circulo VACIO en vez de caer a
// las iniciales. Se engancha desde JS, en engancharLogos(). Auditoria del
// 24/08/2026.
var avatar = logo
  ? '<img src="' + esc(logo) + '" alt="" loading="lazy" class="holdlogo"><span class="holdinit" style="display:none">' + esc(inic) + '</span>'
  : esc(inic);
return '<span class="holdcell"><span class="holdav ' + tipoDe(h) + '">' + avatar + '</span><span class="holdid"><span class="sym">' + esc(sym) + '</span><span class="desc' + (descHtml ? ' accval' : '') + '">' + (descHtml || esc(h.nombre || '')) + '</span></span></span>';
}
function filaHoldingHtml(h) {
var pctDisplay = (h.pct * 100).toFixed(1) + '%';
return '<td>' + celdaInstrumentoHtml(h) + '</td>' +
'<td class="col-spark">' + sparkDe(h) + '</td>' +
'<td class="col-precio">' + daychgHtml(h) + esc(fmtNum(h.precioActual)) + '</td>' +
// Pedido de Guzman (22/08/2026), en dos pasos: primero se saco el monto en
// dolares y despues la ganancia acumulada. Esta tabla queda como una lista de
// mercado —simbolo, tendencia del mes, precio con su variacion del dia— y no
// como un estado de cuenta. Los dos datos que salieron siguen estando en el
// detalle de cada cuenta (vistas.js), que NO se toco, y la ganancia por
// posicion tambien en el desplegable de la fila.
'<td class="holdpct col-pct">' + pctDisplay + '</td>';
}
// ---------- Reparto de Principales posiciones ----------
// (Este encabezado es el marcador de fin de bloque de test-posiciones.js. Antes
// el marcador era la línea `var HOLD_ETFS = 3;`, o sea que el VALOR era parte
// del delimitador: mutar el tope para probar la cobertura no ponía asserts en
// rojo, mataba el arnés entero con "no se encontró el bloque" — y una
// verificación que aborta no verifica nada. Auditoría del 24/08/2026.)
var HOLD_ETFS = 3;
var HOLD_ACCIONES = 5;
// El valor llega como número del Worker, pero el orden de esta tarjeta es
// justo lo que ya falló una vez (el caso SMH), así que no se confía: un valor
// que no se pueda leer como número vale 0 y queda ÚLTIMO, en vez de empatar
// con todos y dejar el orden librado a quién llegó primero.
function numeroValor(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.,-]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
  return isFinite(n) ? n : 0;
}
function porValor(a, b) { return numeroValor(b.valor) - numeroValor(a.valor); }
function _masGrandes(list, tipo, cuantos) {
  return list.filter(function (h) { return tipoDe(h) === tipo; }).sort(porValor).slice(0, cuantos);
}
/**
 * Qué muestra la tarjeta (pedido de Guzmán, 24/08/2026, en dos pasos):
 *   - plegada: sus 3 ETFs más grandes;
 *   - "Ver más": esos 3 ETFs más sus 5 acciones más grandes. Nada más.
 *
 * Los dos números son fijos a propósito: la tarjeta mide siempre lo mismo. Con
 * "todos los ETFs" alcanzó con que el backend mandara más posiciones para que
 * apareciera un cuarto (IWM) que Guzmán no quería ver ahí.
 *
 * Y se elige por VALOR, nunca por posición en la lista. El agrupado por tipo
 * (ETFs primero, pedido del 22/08) es de PRESENTACIÓN: cuando el corte se hacía
 * contando filas sobre esa lista ya agrupada, la pantalla mostraba SMH —la más
 * chica de todas, 4,1% de la cartera— y escondía META (5,6%) y GOOG (4,4%),
 * solo porque SMH es un ETF y los ETFs van arriba.
 *
 * NI CRIPTO NI CASH entran acá (decisión de Guzmán, 25/08/2026, confirmada
 * cuando se le preguntó). Queda excluido por partida doble y a propósito: el
 * Worker ya saca el cash del payload (`_esPosicionCash`) y este reparto elige
 * SOLO entre 'etf' y 'accion', así que un cash que se le escapara al backend
 * tampoco entraría. Ojo con el comentario que había acá antes, que decía que la
 * cripto "se ve entera en Portafolio": ERA FALSO. Portafolio es una torta con
 * su leyenda, no una lista de posiciones. Desde el 25/08/2026 la cartera entera
 * (cripto incluida, cash no) se lista en la pantalla Posiciones, que se abre
 * tocando el título de esta tarjeta (renderPosiciones, vistas.js) — esta
 * tarjeta del Inicio sigue siendo SOLO el recorte 3 ETFs + 5 acciones.
 */
function repartoHoldings(list) {
  var todos = (list || []).slice();
  var etfs = _masGrandes(todos, 'etf', HOLD_ETFS);
  var acciones = _masGrandes(todos, 'accion', HOLD_ACCIONES);
  // Sin ETFs, plegada no puede quedar vacía: se muestran las acciones.
  var plegados = etfs.length ? etfs : acciones;
  // Los visibles se llevan POR REFERENCIA, no por símbolo. Cuando esto era un
  // mapa indexado por `symbol`, dos posiciones con el mismo símbolo (una dentro
  // del recorte y otra fuera) marcaban la misma clave y escondían las dos —y
  // con varias posiciones sin símbolo, todas caían en la clave "UNDEFINED" y la
  // tabla plegada quedaba SIN UNA SOLA FILA, solo el botón. Hoy el Worker
  // fusiona por símbolo, así que no se dispara; el modo de falla era
  // desproporcionado y esto además es más simple. Auditoría del 25/08/2026.
  return { lista: etfs.concat(acciones), visibles: plegados };
}
// `ordenarPorTipo` reordena pero conserva los mismos objetos, así que comparar
// por referencia sigue siendo válido después de ordenar.
function claseFila(h, visibles, corte) {
  var oculta = !holdingsExpanded && visibles.indexOf(h) === -1;
  return (oculta ? 'hidden-row ' : '') + (corte ? 'corte-grupo ' : '') + 'asset-row';
}
// Dónde cambia el tipo, mirando SOLO las filas que se ven (14/09/2026, pedido
// de Guzmán: "que haya una doble línea entre etfs y acciones"). Devuelve los
// índices que ABREN un grupo nuevo, así la línea va arriba de la primera
// acción y no abajo del último ETF: plegada la tarjeta, cuando las acciones
// no se muestran, no queda una raya suelta cerrando la tabla.
//
// Reemplaza a los rótulos ETFs/Stocks que se fueron el 13/09: el corte que
// marcaban sigue estando, pero sin gastar dos renglones de la primera
// pantalla en decir lo que el propio símbolo ya dice.
function cortesDeGrupo(lista, visibles) {
  var out = {}, previo = null;
  lista.forEach(function (h, i) {
    if (!holdingsExpanded && visibles.indexOf(h) === -1) return;
    var t = tipoDe(h);
    if (previo !== null && t !== previo) out[i] = true;
    previo = t;
  });
  return out;
}
// Si expandir falla, el botón vuelve a su texto normal y el detalle queda en la
// consola: antes escribía `ERR <mensaje de excepción>` ENCIMA del botón, que le
// deja al usuario un texto que no significa nada y además rompe el control.
function toggleHoldings() {
  try { holdingsExpanded = !holdingsExpanded; renderHoldings(lastHoldings); }
  catch (e) {
    if (window.console && console.error) console.error('toggleHoldings', e);
    var b = document.getElementById('holdMoreBtn');
    if (b) b.textContent = holdingsExpanded ? 'See less' : 'See more';
  }
}
function renderHoldings(list) {
var el = document.getElementById('holdingsList');
var btn = document.getElementById('holdMoreBtn');
if (btn && !btn._wired) { btn._wired = true; btn.addEventListener('click', toggleHoldings); }
lastHoldings = list || [];
if (!list || !list.length) { holdFilas = []; el.innerHTML = '<tr><td colspan="4" class="newsempty">No positions.</td></tr>'; if (btn) btn.style.display = 'none'; return; }
// Qué entra en la tabla y qué queda detrás del boton (ver repartoHoldings):
// los ETFs siempre, y las 5 no-ETF mas grandes al expandir.
var reparto = repartoHoldings(list);
var visibles = reparto.visibles;
var lista = ordenarPorTipo(reparto.lista);
// El corte de "sin posiciones" se repite DESPUES del reparto. Si la cartera
// trajera solo cripto y/o cash, arriba pasa (la lista no está vacía) pero el
// reparto sí queda vacío, y la tarjeta terminaba siendo un rectángulo en blanco
// bajo el título, sin el mensaje que existe justo para eso. Auditoría del
// 25/08/2026.
if (!lista.length) { holdFilas = []; el.innerHTML = '<tr><td colspan="4" class="newsempty">No positions.</td></tr>'; if (btn) btn.style.display = 'none'; return; }
// Actualizacion EN EL LUGAR (R4): si la tabla ya muestra estos simbolos en
// este orden, se refrescan las celdas de cada fila sin vaciar el tbody.
// Vaciarlo en cada poll cerraba el detalle abierto (y recargaba su grafico
// de TradingView) para pintar casi lo mismo. Si cambian los simbolos o el
// orden (una compra, un sorpasso por valor), se reconstruye como siempre.
var enLugar = holdFilas.length === lista.length && holdFilas.every(function (f, i) { return f.symbol === lista[i].symbol && f.tr.parentNode === el; });
if (!enLugar) { el.innerHTML = ''; holdFilas = []; }
// SIN cabeceras de seccion (13/09/2026, pedido de Guzman: "no es necesario
// que diga stocks etf"). Rotulaban lo que el propio simbolo ya dice —nadie
// necesita que le aclaren que VOO es un ETF— y costaban dos renglones de la
// PRIMERA pantalla, que es justo lo que el rediseno sin marcos habia
// recuperado. El ORDEN no cambia: el reparto sigue poniendo los ETFs antes
// que las acciones.
// Y desde el 14/09/2026 ese corte se VE, sin gastar renglones: una DOBLE
// LINEA donde terminan los ETFs (cortesDeGrupo + .corte-grupo). Es el mismo
// limite que marcaban los rotulos, dicho con una raya en vez de una palabra.
// La pantalla Positions completa SI las conserva: alla aparece Crypto, y con
// tres grupos el rotulo deja de ser una obviedad.
var cortes = cortesDeGrupo(lista, visibles);
lista.forEach(function (h, idx) {
var tr = enLugar ? holdFilas[idx].tr : document.createElement('tr');
tr.className = claseFila(h, visibles, cortes[idx]);
// La fila que no cambio no se toca (7/12/2026): cada sondeo reescribia las
// ocho, con su <img>, para dejar lo mismo. Se compara contra el HTML GENERADO
// la vez anterior y no contra el del DOM: engancharLogos lo muta (un logo roto
// pasa a iniciales). El clic si se renueva siempre: lleva los datos nuevos.
var filaHtml = filaHoldingHtml(h);
if (!enLugar || holdFilas[idx].html !== filaHtml) { tr.innerHTML = filaHtml; engancharLogos(tr); }
tr.onclick = function () { toggleDetalle(tr, h); };
if (typeof hacerTocable === 'function' && !enLugar) hacerTocable(tr);
if (enLugar) holdFilas[idx].html = filaHtml;
else { el.appendChild(tr); holdFilas.push({ symbol: h.symbol, tr: tr, html: filaHtml }); }
});
if (btn) {
// El botón dice "See more", sin número. Antes decía `Ver todas (N)`, y las dos
// mitades mentían: no son TODAS (la cripto y el cash nunca entran, y de las
// acciones solo van las 5 más grandes) y N era el tamaño del recorte, no el de
// la cartera — con 12 posiciones el botón anunciaba 8. Un número al lado de la
// palabra "todas" es exactamente el número inventado que este proyecto decidió
// no mostrar. Texto elegido por Guzmán el 25/08/2026.
var cuantasOcultas = lista.length - visibles.length;
if (cuantasOcultas > 0) { btn.style.display = 'block'; btn.textContent = holdingsExpanded ? 'See less' : 'See more'; }
else { btn.style.display = 'none'; }
}
}

// ---------- Indices del Inicio (5/12/2026) ----------
// Pedido de Guzman: "en la pantalla de home, donde esta positions deberia
// tener opcion positions / indices y en indices que aparezca SP500, NASDAQ,
// dow jones, por defecto tienen que estar en indices".
// La tarjeta tiene dos pestanas (sus dos titulos). Nace en Indices y recuerda
// la que se eligio. Los tres indices los manda el servidor (accion `indices`,
// de Yahoo): valor, cambio del dia y el mes de cierres para el mini-grafico.
// Lo ultimo visto se guarda y se pinta al abrir, con su hora al pie: son
// datos de mercado, no de la cartera (no van a GA_CACHES).
var HOME_MODO_KEY = 'ga_home_modo';
var INDICES_CACHE_KEY = 'ga_indices';
var INDICES_REFRESCO_MS = 60000;
var indicesUlt = null, indicesPedidoEn = 0, indicesPidiendo = false;
function homeModo() {
  try { return localStorage.getItem(HOME_MODO_KEY) === 'posiciones' ? 'posiciones' : 'indices'; } catch (e) { return 'indices'; }
}
function pintarHomeModo() {
  var m = homeModo();
  var idx = document.getElementById('homeIdx'), pos = document.getElementById('homePos');
  if (idx) idx.style.display = m === 'indices' ? '' : 'none';
  if (pos) pos.style.display = m === 'posiciones' ? '' : 'none';
  var ti = document.getElementById('idxTitulo'), tp = document.getElementById('posTitulo');
  if (ti) { ti.classList.toggle('hm-activa', m === 'indices'); ti.setAttribute('aria-pressed', m === 'indices' ? 'true' : 'false'); }
  if (tp) {
    tp.classList.toggle('hm-activa', m === 'posiciones');
    tp.setAttribute('aria-pressed', m === 'posiciones' ? 'true' : 'false');
    tp.setAttribute('title', m === 'posiciones' ? 'See all positions' : 'Show your positions');
  }
}
function setHomeModo(m) {
  try { localStorage.setItem(HOME_MODO_KEY, m === 'posiciones' ? 'posiciones' : 'indices'); } catch (e) {}
  pintarHomeModo();
  if (homeModo() === 'indices') cargarIndices();
  else if (holdEnEspera && typeof renderHoldings === 'function') { holdEnEspera = false; renderHoldings(lastHoldings); }
}
// Con Indices elegida, la tabla de Positions esta escondida: render() no la
// arma, deja los datos anotados y se pinta al cambiar de pestana (7/12/2026).
var holdEnEspera = false;
function dejarHoldingsEnEspera(list) {
  if (homeModo() === 'posiciones') return false;
  lastHoldings = list || [];
  holdEnEspera = true;
  return true;
}
// La insignia de cada indice (7/12/2026, pedido de Guzman): un indice no tiene
// logo por ticker como una accion, asi que se dibuja aca, sin bajar nada: 500 y
// 30 son cuantas empresas tiene. Uno que no este en la tabla va con sus letras.
var INDICE_INSIGNIA = { SPX: { txt: '500', clase: 'ind-spx' }, IXIC: { txt: '100', clase: 'ind-ixic' }, DJI: { txt: '30', clase: 'ind-dji' } };
function insigniaIndiceHtml(sym) {
  var i = INDICE_INSIGNIA[sym];
  return '<span class="holdav indice' + (i ? ' ' + i.clase : '') + '" aria-hidden="true">' + esc(i ? i.txt : (sym.length <= 3 ? sym : sym.slice(0, 2))) + '</span>';
}
function filaIndiceHtml(x) {
  var sym = String(x.symbol || '');
  var pct = (x.cambioPct === null || x.cambioPct === undefined || x.cambioPct === '') ? NaN : Number(x.cambioPct);
  var chg = (x.cambio === null || x.cambio === undefined || x.cambio === '') ? NaN : Number(x.cambio);
  return '<td><span class="holdcell">' + insigniaIndiceHtml(sym) +
    '<span class="holdid"><span class="sym">' + esc(x.nombre || sym) + '</span><span class="desc">' + esc(sym) + '</span></span></span></td>' +
    '<td class="col-spark">' + sparkSvg(x.serie) + '</td>' +
    // Sin % no se inventa un 0: se dice que no hay dato, como en una posicion.
    '<td class="col-precio">' + (isFinite(pct) ? pctHtml(pct, 2) : '<span class="daystale">not priced</span>') + esc(fmtNum(x.precio)) + '</td>' +
    '<td class="holdpct col-pct">' + (isFinite(chg) ? esc((chg > 0 ? '+' : '') + fmtNum(chg)) : '') + '</td>';
}
// La hora del dato, al pie: lo guardado de ayer no puede pasar por lo de hoy.
function indicesNota(cuando) {
  var d = new Date(Number(cuando));
  if (!cuando || isNaN(d.getTime())) return '';
  var hoy = new Date();
  var mismoDia = d.getFullYear() === hoy.getFullYear() && d.getMonth() === hoy.getMonth() && d.getDate() === hoy.getDate();
  var hora = horaTxt(d);
  var meses = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return 'As of ' + (mismoDia ? '' : meses[d.getMonth()] + ' ' + d.getDate() + ', ') + hora + '. May be delayed.';
}
function renderIndices(res) {
  var el = document.getElementById('idxList');
  if (!el) return;
  var nota = document.getElementById('idxNota');
  var lista = (res && res.indices) || [];
  if (!lista.length) {
    el.innerHTML = '<tr><td colspan="4" class="newsempty">Indices not available right now.</td></tr>';
    if (nota) nota.textContent = '';
    return;
  }
  el.innerHTML = lista.map(function (x) { return '<tr class="asset-row idx-row">' + filaIndiceHtml(x) + '</tr>'; }).join('');
  if (nota) nota.textContent = indicesNota(res.cuando);
}
// Se piden solo con el Inicio y la pestana Indices a la vista (al volver al
// Inicio los pide setView, si ya paso el minuto), con clave, y a lo sumo una
// vez por minuto (render() llama aca en cada pasada).
function cargarIndices(forzar) {
  if (homeModo() !== 'indices') return;
  if (typeof currentView !== 'undefined' && currentView !== 'inicio') return;
  if (typeof getApiToken === 'function' && !getApiToken()) return;
  var ahora = Date.now();
  if (indicesPidiendo || (!forzar && ahora - indicesPedidoEn < INDICES_REFRESCO_MS)) return;
  indicesPidiendo = true; indicesPedidoEn = ahora;
  google.script.run.withSuccessHandler(function (res) {
    indicesPidiendo = false;
    // Un fallo no borra lo que ya se ve: queda lo ultimo, con su hora.
    if (!res || res.ok === false || !res.indices || !res.indices.length) { if (!indicesUlt) renderIndices(null); return; }
    indicesUlt = res;
    try { localStorage.setItem(INDICES_CACHE_KEY, JSON.stringify(res)); } catch (e) {}
    renderIndices(res);
  }).withFailureHandler(function () {
    indicesPidiendo = false;
    if (!indicesUlt) renderIndices(null);
  }).getIndices();
}
(function () {
  try {
    var c = JSON.parse(localStorage.getItem(INDICES_CACHE_KEY) || 'null');
    if (c && c.indices && c.indices.length) { indicesUlt = c; renderIndices(c); }
  } catch (e) {}
  // Todo el enganche va en un try: si algo aca tira (un navegador raro, una
  // pagina sin esta tarjeta), no puede llevarse puesto el resto del archivo.
  try {
    pintarHomeModo();
    var ti = document.getElementById('idxTitulo');
    if (!ti) return;
    ti.addEventListener('click', function () { setHomeModo('indices'); });
    ti.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setHomeModo('indices'); } });
  } catch (e) {}
})();
// ---------- fin de los indices del Inicio ----------
