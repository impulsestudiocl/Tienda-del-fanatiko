const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const TF = require('./tienda.js');

test('carrito: totales e ids desconocidos', () => {
  const c = { 'cc-bufanda': 2, 'cc-peluche': 1, 'no-existe': 3, 'uc-bolso': 0 };
  assert.equal(TF.total(c), 9990 * 2 + 16990);
  assert.equal(TF.unidades(c), 3);
  assert.equal(TF.lineas(c).length, 2);
  assert.equal(TF.total({}), 0);
});

test('pagos según entrega y link configurado', () => {
  const sinLink = { ...TF.TIENDA, linkPago: '', webpayPrueba: false };
  const conLink = { ...TF.TIENDA, linkPago: 'https://mpago.la/x', webpayPrueba: false };
  assert.deepEqual(TF.pagos('retiro', sinLink), ['transferencia', 'tienda']);
  assert.deepEqual(TF.pagos('envio', sinLink), ['transferencia']);
  assert.deepEqual(TF.pagos('envio', conLink), ['transferencia', 'link']);
  const conWebpay = { ...sinLink, webpayPrueba: true };
  assert.deepEqual(TF.pagos('envio', conWebpay), ['transferencia', 'webpay']);
  assert.deepEqual(TF.pagos('envio', conWebpay, 1), ['transferencia']); // sin monto exacto no hay Webpay
});

test('el pedido con Webpay de prueba avisa que no se cobró', () => {
  const m = TF.mensaje({ 'cc-bufanda': 1 }, { nombre: 'Ana', telefono: '1', entrega: 'retiro', pago: 'webpay', medio: 'débito', folio: 'TF-ABC123' });
  assert.match(m, /Webpay de prueba con débito\. SIMULADO, no se cobró/);
});

test('mensaje del pedido', () => {
  const m = TF.mensaje({ 'cc-bufanda': 1, 'udech-sandalias|41/42': 1 }, { nombre: 'Ana', telefono: '+56 9 1111 2222', entrega: 'envio', comuna: 'Temuco', pago: 'transferencia', folio: 'TF-ABC123' });
  assert.match(m, /TF-ABC123/);
  assert.match(m, /1 × Bufanda oficial Colo-Colo — \$9\.990/);
  assert.match(m, /1 × Sandalias de la U, talla 41\/42 — precio por confirmar/);
  assert.match(m, /Total: \$9\.990 \+ 1 por confirmar/);
  assert.match(m, /Envío a todo Chile a Temuco/);
});

test('panel: cambios sobre el catálogo y archivo exportado', () => {
  const nuevo = { id: 'nuevo-1', equipo: 'uc', tipo: 'Calzado', nombre: 'X', precio: 1, img: 'data:image/webp;base64,AA' };
  const r = TF.conCambios(TF.BASE, { editados: { 'cc-bolso': { precio: 5000 }, 'uc-bolso': { oculto: true } }, nuevos: [nuevo] });
  assert.equal(r.length, TF.BASE.length + 1);
  assert.equal(r.find((p) => p.id === 'cc-bolso').precio, 5000);
  assert.equal(r.find((p) => p.id === 'uc-bolso').oculto, true);
  assert.equal(TF.BASE.find((p) => p.id === 'cc-bolso').precio, null); // no toca el original
  const m = { exports: null };
  new Function('module', TF.exportar(r))(m);
  assert.deepEqual(m.exports, r);
  const actual = fs.readFileSync(path.join(__dirname, 'productos.js'), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(TF.exportar(TF.BASE), actual); // sin cambios, el archivo sale idéntico
});

test('correo según estado y entrega', () => {
  const p = { folio: 'TF-1', nombre: 'Ana', entrega: 'retiro', pago: 'webpay', medio: 'débito', total: '$9.990', lineas: [{ titulo: 'Bufanda', cant: 1, subtotal: 9990 }] };
  for (const estado of TF.ESTADOS) assert.match(TF.correo({ ...p, estado }).asunto, /TF-1/);
  assert.match(TF.correo({ ...p, estado: 'Listo' }).cuerpo, /Mall Pumay/);
  assert.match(TF.correo({ ...p, estado: 'Listo', entrega: 'envio', comuna: 'Temuco' }).cuerpo, /en camino a Temuco/);
  assert.match(TF.correo({ ...p, estado: 'Nuevo' }).cuerpo, /no se cobró/);
});

test('formato', () => {
  assert.equal(TF.pesos(9990), '$9.990');
  assert.equal(TF.pesos(124950), '$124.950');
  assert.match(TF.folio(1766200000000), /^TF-[0-9A-Z]{6}$/);
});

test('cada producto tiene imagen, precio y equipo válido', () => {
  for (const p of TF.PRODUCTOS) {
    assert.ok((p.precio === null || p.precio > 0) && p.nombre, p.id);
    assert.ok(p.img.startsWith('data:image/') || fs.existsSync(path.join(__dirname, p.img)), p.img); // data: = foto agregada desde el panel
    assert.ok(TF.EQUIPOS[p.equipo], p.id);
  }
  assert.equal(new Set(TF.PRODUCTOS.map((p) => p.id)).size, TF.PRODUCTOS.length);
});

test('filtros del catálogo', () => {
  assert.equal(TF.filtrar({}).length, TF.PRODUCTOS.length);
  assert.deepEqual(TF.filtrar({ equipo: 'uc', tipo: 'Bolsos y mochilas' }).map((p) => p.id), ['uc-bolso', 'uc-mochila-cross', 'uc-pack']);
  assert.ok(TF.filtrar({ equipo: 'cc', rosada: true }).every((p) => p.rosada && p.equipo === 'cc'));
  assert.equal(TF.filtrar({ equipo: 'uc', tipo: 'Calzado' }).length, 0);
});

test('búsqueda sin tildes y por varias palabras', () => {
  const r = TF.filtrar({ texto: 'TAZON catolica' }).map((p) => p.id);
  assert.ok(r.includes('uc-tazon-medalla') && !r.includes('cc-tazon-medalla'));
  assert.equal(TF.filtrar({ texto: 'zzz' }).length, 0);
});

test('tallas y precios por confirmar en el carrito', () => {
  assert.equal(TF.lineas({ 'fut-legend': 1, 'fut-legend|99': 1, 'cc-bufanda|M': 1 }).length, 0); // sin talla, talla inválida, talla de más
  assert.equal(TF.total({ 'fut-legend|43': 2 }), 79980);
  assert.equal(TF.textoTotal({ 'cc-bolso': 1 }), 'Por confirmar');
  assert.equal(TF.porConfirmar({ 'cc-bolso': 2, 'cc-bufanda': 1 }), 2);
});

test('muestra variada', () => {
  const m = TF.muestra(TF.filtrar({ equipo: 'cc' }), 9);
  assert.equal(m.length, 9);
  assert.equal(new Set(m.map((p) => p.tipo)).size, 9);
  assert.equal(m[0].id, 'cc-bolso');
});

test('versión negocio: 20 productos que existen, con descripción', () => {
  const ids = Object.keys(TF.NEGOCIO);
  assert.equal(ids.length, 20);
  for (const id of ids) assert.ok(TF.BASE.some((x) => x.id === id) && TF.NEGOCIO[id], id);
  assert.equal(TF.BASE.find((x) => x.id === 'udech-cuaderno-10').precio, 22990); // lo citan las descripciones
  assert.equal(TF.BASE.find((x) => x.id === 'cc-cuaderno-10').precio, 22990);
});
