// Las fechas de la app, en un solo formato (7/12/2026).
require('./_ruta');
var total = 0, fallas = 0;
function ok(c, m) { total++; if (!c) { fallas++; console.log('  FALLA: ' + m); } else console.log('  ok: ' + m); }
ok(fechaDia('2026-12-07') === 'Dec 7, 2026', 'AAAA-MM-DD no se corre un dia');
ok(fechaDia('2026-12-07T01:00:00Z') === 'Dec 7, 2026', 'con hora pegada, el dia escrito');
ok(fechaDia(new Date(2026, 0, 31, 23, 59).getTime()) === 'Jan 31, 2026', 'milisegundos, en hora local');
ok(fechaDia(null) === '' && fechaDia('') === '' && fechaDia(undefined) === '', 'sin fecha, nada');
ok(fechaDia('Q3 2026') === 'Q3 2026' && fechaDia('2026-13-01') === '2026-13-01', 'lo que no es fecha vuelve como vino');
ok(fechaHora(new Date(2026, 11, 7, 9, 5).getTime()) === 'Dec 7, 9:05 AM', 'con hora');
ok(horaTxt(new Date(2026, 1, 1, 0, 0)) === '12:00 AM' && horaTxt(new Date(2026, 1, 1, 12, 30)) === '12:30 PM' && horaTxt(new Date(2026, 1, 1, 23, 1)) === '11:01 PM', 'medianoche, mediodia y noche');
console.log('\n' + total + ' asserts, ' + fallas + ' fallas');
process.exit(fallas ? 1 : 0);
