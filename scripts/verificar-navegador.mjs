// La app en un navegador de verdad, contra el Worker de verdad corriendo en
// esta maquina con datos INVENTADOS (23/12/2026).
//
//   node scripts/verificar-navegador.mjs            # todo; capturas en .verify/
//   node scripts/verificar-navegador.mjs --visible  # viendo el navegador
//
// Por que: los arneses de test/ corren en Node con un DOM de juguete. No ven
// una pantalla en blanco, algo que la politica de contenido bloquea, un service
// worker que no arranca ni un numero que se sale de la pantalla.
//
// Pide el repo ga-portfolio-worker al lado (o GA_WORKER) con `npm ci` hecho, y
// Playwright (no es dependencia de este repo: `npm i -g playwright`).
// NUNCA llama a produccion: los pedidos al Worker se desvian al local y todo
// otro servidor queda cortado.
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoWorker = process.env.GA_WORKER || path.join(raiz, '..', 'ga-portfolio-worker');
const capturas = path.join(raiz, '.verify');
const APP = 'http://localhost:8788/';
const PUERTO_WORKER = 8797;
const WORKER = 'http://localhost:' + PUERTO_WORKER;
const PRODUCCION = 'https://ga-portfolio-worker.ga-portfolio.workers.dev';
const VISTAS = ['inicio', 'portafolio', 'posiciones', 'analisis', 'rendanual', 'exposicion', 'libro',
  'watchlist', 'noticias', 'trade', 'cash', 'ga', 'config', 'diseno', 'seguridad', 'ia', 'buscar'];
const PANTALLAS = {
  telefono: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  escritorio: { viewport: { width: 1440, height: 900 } }
};

function cargarPlaywright() {
  const lugares = [raiz, () => execSync('npm root -g', { encoding: 'utf8' }).trim()];
  for (const l of lugares) {
    try { return createRequire(path.join(typeof l === 'function' ? l() : l, 'x.js'))('playwright'); } catch (e) {}
  }
  console.error('Falta Playwright: npm i -g playwright && npx playwright install chromium');
  process.exit(1);
}

let fallas = 0;
function ok(cond, msg) { console.log((cond ? '  ok    ' : '  FALLA ') + msg); if (!cond) fallas++; }

const responde = (url) => fetch(url).then((r) => r.ok, () => false);
async function esperar(url, que, proceso) {
  for (let i = 0; i < 90; i++) {
    if (proceso.exitCode !== null) break;
    if (await responde(url)) return;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('No arranco ' + que);
}
const procesos = [];
async function levantar(que, url, args, cwd) {
  if (await responde(url)) throw new Error('Ya hay algo en ' + url + ': cerralo, para no probar contra otra cosa');
  const p = spawn(process.execPath, args, { cwd, stdio: ['ignore', 'ignore', 'inherit'] });
  procesos.push(p);
  await esperar(url, que, p);
}

const pedir = (fn, args) => fetch(WORKER, { method: 'POST', body: JSON.stringify({ token: 'local', fn, args }) }).then((r) => r.json());

/** Una pagina con la API desviada al Worker local, y todo lo que salga mal anotado. */
async function abrir(navegador, pantalla, guardado) {
  const contexto = await navegador.newContext({ ...pantalla, timezoneId: 'America/Montevideo', locale: 'en-US' });
  const errores = [];
  await contexto.route((url) => url.origin !== new URL(APP).origin, async (ruta) => {
    const pedido = ruta.request();
    if (!pedido.url().startsWith(PRODUCCION)) return ruta.abort();
    try {
      const r = await fetch(WORKER, { method: pedido.method(), body: pedido.postData() || undefined });
      await ruta.fulfill({ status: r.status, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: await r.text() });
    } catch (e) { await ruta.abort().catch(() => {}); }
  });
  await contexto.addInitScript((datos) => {
    for (const k in datos) if (localStorage.getItem(k) === null) localStorage.setItem(k, datos[k]);
    document.addEventListener('securitypolicyviolation', (e) =>
      console.error('CSP bloqueo ' + e.effectiveDirective + ': ' + e.blockedURI));
  }, guardado);
  const pagina = await contexto.newPage();
  pagina.on('pageerror', (e) => errores.push(String(e)));
  pagina.on('console', (m) => {
    // Los servidores ajenos (logos, TradingView) los cortamos nosotros.
    if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errores.push(m.text());
  });
  return { contexto, pagina, errores };
}

// Lo que se ve y se sale de la pantalla por la derecha, sin contar lo que vive
// adentro de algo que se desliza o recorta a proposito.
function desbordados() {
  const ancho = document.documentElement.clientWidth;
  const recortado = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (getComputedStyle(p).overflowX !== 'visible') return true;
    }
    return false;
  };
  return [...document.querySelectorAll('[id^="view-"] *')].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.right > ancho + 1 && r.left < ancho && el.checkVisibility({ opacityProperty: true }) && !recortado(el);
  }).slice(0, 3).map((el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '.' + el.className));
}

async function recorrer(navegador, nombre, total) {
  console.log('\n' + nombre);
  const { contexto, pagina, errores } = await abrir(navegador, PANTALLAS[nombre], { ga_token: 'local' });
  await pagina.goto(APP);
  const esperado = 'USD ' + Math.round(total).toLocaleString('en-US').split(',')[0];
  const visto = await pagina.waitForFunction((t) => {
    const s = document.getElementById('total').textContent;
    return s.startsWith(t) && s;
  }, esperado, { timeout: 30000 }).then((h) => h.jsonValue(), () => pagina.textContent('#total'));
  ok(visto.startsWith(esperado), 'el Inicio muestra el total del Worker (' + visto + ')');
  ok(!errores.length, 'arranca sin errores' + (errores.length ? ' — ' + errores.join(' | ') : ''));
  for (const vista of VISTAS) {
    const antes = errores.length;
    await pagina.evaluate((v) => window.setView(v), vista).catch((e) => errores.push(e.message.split('\n')[0]));
    await pagina.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await pagina.waitForTimeout(400);
    const seVe = await pagina.locator('#view-' + vista).evaluate((e) => e.checkVisibility() && e.innerText.trim().length > 0);
    const afuera = await pagina.evaluate(desbordados);
    const nuevos = errores.slice(antes);
    ok(seVe && !nuevos.length && !afuera.length, vista + (seVe ? '' : ' — en blanco') +
      (nuevos.length ? ' — ' + nuevos.join(' | ') : '') + (afuera.length ? ' — se sale: ' + afuera.join(', ') : ''));
    await pagina.screenshot({ path: path.join(capturas, nombre + '-' + vista + '.png'), fullPage: true });
  }
  await contexto.close();
}

async function sinSenal(navegador) {
  console.log('\nsin señal');
  const { contexto, pagina } = await abrir(navegador, PANTALLAS.telefono, { ga_token: 'local' });
  await pagina.goto(APP);
  await pagina.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await pagina.waitForFunction(() => /^USD \d/.test(document.getElementById('total').textContent) && localStorage.getItem('ga_cache_data'));
  await contexto.setOffline(true);
  await pagina.reload();
  ok(await pagina.waitForFunction(() => /^USD \d/.test(document.getElementById('total').textContent), null, { timeout: 10000 }).then(() => true, () => false),
    'abre desde el service worker y pinta lo ultimo guardado');
  await contexto.close();
}

async function bloqueo(navegador) {
  console.log('\nclave y bloqueo');
  let a = await abrir(navegador, PANTALLAS.telefono, { ga_token: 'mala' });
  await a.pagina.goto(APP);
  ok(await a.pagina.locator('#splashToken').waitFor({ timeout: 15000 }).then(() => true, () => false), 'con una clave que no sirve, la pide de nuevo');
  await a.contexto.close();
  // El camino con bloqueo es distinto y ya se rompio una vez: con el PIN puesto
  // no puede verse nada de la cartera.
  a = await abrir(navegador, PANTALLAS.telefono, { ga_token: 'local', ga_sec: JSON.stringify({ pin: 'x', sal: 'eA' }) });
  await a.pagina.goto(APP);
  const pide = await a.pagina.locator('#splashLock').waitFor({ timeout: 15000 }).then(() => true, () => false);
  await a.pagina.waitForTimeout(1500);
  ok(pide && await a.pagina.locator('#splash').isVisible() && !a.errores.length,
    'con PIN, la pantalla de bloqueo tapa la app' + (a.errores.length ? ' — ' + a.errores.join(' | ') : ''));
  await a.contexto.close();
}

let navegador;
try {
  if (!existsSync(path.join(repoWorker, 'scripts', 'local.mjs'))) {
    throw new Error('No encuentro scripts/local.mjs en ' + repoWorker + ': cloná ga-portfolio-worker al lado o apuntá GA_WORKER');
  }
  rmSync(capturas, { recursive: true, force: true });
  mkdirSync(capturas, { recursive: true });
  const { chromium } = cargarPlaywright();
  await levantar('la app', APP, ['servidor-local.js'], raiz);
  await levantar('el Worker local', WORKER, ['scripts/local.mjs', '--puerto', String(PUERTO_WORKER)], repoWorker);
  const { data } = await pedir('portfolio');
  const opciones = { headless: !process.argv.includes('--visible') };
  navegador = await chromium.launch(opciones).catch(() => chromium.launch({ ...opciones, channel: 'chrome' }));
  for (const nombre of Object.keys(PANTALLAS)) await recorrer(navegador, nombre, data.total);
  await sinSenal(navegador);
  await bloqueo(navegador);
} catch (e) {
  ok(false, e.message);
} finally {
  if (navegador) await navegador.close();
  procesos.forEach((p) => p.kill());
}
console.log('\n===== ' + (fallas ? fallas + ' fallas' : 'todo bien') + ' · capturas en .verify/ =====');
process.exit(fallas ? 1 : 0);
