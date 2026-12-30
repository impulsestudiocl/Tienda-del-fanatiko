// Catálogo, datos de la tienda y lógica del carrito. Sin DOM, para poder probarlo con `node --test`.
const TF = {
  TIENDA: {
    nombre: 'Tienda del Fanatiko',
    instagram: 'tiendadelfanatiko',
    direccion: 'Avda. 5 de Abril 33, Local 21, segundo piso, Mall Pumay',
    comuna: 'Maipú, Santiago',
    referencia: 'Frente al metro Plaza de Maipú',
    mapa: 'https://maps.app.goo.gl/yHTptHR22hN3L2ATA',
    // Rellenar con el número real (solo dígitos, con 56) para que los pedidos lleguen por WhatsApp.
    // Vacío: el pedido se copia y se abre el DM de Instagram.
    whatsapp: '',
    // Link de pago de Mercado Pago (o Flow / Webpay) de la tienda. Vacío: se ofrece solo transferencia y pago en tienda.
    linkPago: '',
    // Webpay de demostración: simula el pago y no cobra. Poner false al abrir la tienda a clientes.
    // Para cobrar de verdad hace falta un servidor que cree la transacción en Transbank (la clave no puede ir en la página).
    webpayPrueba: true,
    // Datos de transferencia. Rellenar con los datos reales de la tienda.
    // Sin número de cuenta, el checkout avisa que los datos llegan por chat.
    banco: { titular: 'Tienda del Fanatiko', rut: '', banco: '', cuenta: '', correo: '' },
  },

  EQUIPOS: {
    cc: { escudo: 'img/escudos/cc.svg', nombre: 'Colo-Colo', corto: 'Colo-Colo' },
    udech: { escudo: 'img/escudos/udech.png', nombre: 'Universidad de Chile', corto: 'La U' },
    uc: { escudo: 'img/escudos/uc.svg', nombre: 'Universidad Católica', corto: 'La UC' },
    futbol: { escudo: 'favicon.svg', nombre: 'Arqueros y fútbol', corto: 'Fútbol' },
  },

  PRODUCTOS: typeof require === 'undefined' ? PRODUCTOS : require('./productos.js'),

  ENTREGA: {
    retiro: { nombre: 'Retiro en tienda', detalle: 'Mall Pumay, Maipú. Sin costo.' },
    envio: { nombre: 'Envío a todo Chile', detalle: 'Por courier, envío por pagar al recibir.' },
  },

  PAGO: {
    transferencia: { nombre: 'Transferencia bancaria' },
    webpay: { nombre: 'Webpay (prueba)', detalle: 'Débito, crédito o prepago. Es una demostración: no se cobra.' },
    link: { nombre: 'Tarjeta débito o crédito (link de pago)' },
    tienda: { nombre: 'Pago en tienda al retirar' },
  },

  // Productos que calzan con los filtros; vacío o false = sin filtrar. `texto` busca por palabras, sin tildes ni mayúsculas.
  filtrar({ equipo, tipo, rosada, texto }) {
    const palabras = TF.plano(texto || '').split(/\s+/).filter(Boolean);
    return TF.PRODUCTOS.filter((p) => {
      if ((equipo && p.equipo !== equipo) || (tipo && p.tipo !== tipo) || (rosada && !p.rosada)) return false;
      const todo = TF.plano(`${p.nombre} ${p.tipo} ${TF.EQUIPOS[p.equipo].nombre} ${p.desc || ''}`);
      return palabras.every((w) => todo.includes(w));
    });
  },
  plano: (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(),

  // Muestra variada para la portada del catálogo: un producto de cada tipo y luego se completa hasta n.
  muestra(lista, n) {
    const tipos = new Set();
    const primeros = lista.filter((p) => !tipos.has(p.tipo) && tipos.add(p.tipo));
    return [...primeros, ...lista.filter((p) => !primeros.includes(p))].slice(0, n);
  },

  // carrito: { [clave]: cantidad }, con clave = id o "id|talla". Ignora productos o tallas que ya no existan.
  lineas(carrito) {
    return Object.entries(carrito)
      .map(([clave, cant]) => { const [id, talla] = clave.split('|'); return { clave, talla, cant, p: TF.PRODUCTOS.find((x) => x.id === id) }; })
      .filter(({ p, talla, cant }) => p && cant > 0 && (p.tallas ? p.tallas.includes(talla) : !talla))
      .map(({ p, clave, talla, cant }) => ({ ...p, clave, talla, cant, titulo: p.nombre + (talla ? `, talla ${talla}` : ''), subtotal: p.precio === null ? null : p.precio * cant }));
  },

  // Suma solo lo que tiene precio publicado; `porConfirmar` cuenta las unidades que faltan por valorizar.
  total: (carrito) => TF.lineas(carrito).reduce((s, l) => s + (l.subtotal || 0), 0),
  unidades: (carrito) => TF.lineas(carrito).reduce((s, l) => s + l.cant, 0),
  porConfirmar: (carrito) => TF.lineas(carrito).reduce((s, l) => s + (l.precio === null ? l.cant : 0), 0),
  textoTotal(carrito) {
    const total = TF.total(carrito), n = TF.porConfirmar(carrito);
    if (!n) return TF.pesos(total);
    return total ? `${TF.pesos(total)} + ${n} por confirmar` : 'Por confirmar';
  },

  // Métodos de pago válidos para la entrega elegida. Webpay necesita un monto exacto: no va si hay precios por confirmar.
  pagos(entrega, tienda = TF.TIENDA, porConfirmar = 0) {
    return Object.keys(TF.PAGO).filter((k) => (k !== 'link' || tienda.linkPago) && (k !== 'webpay' || (tienda.webpayPrueba && !porConfirmar)) && (k !== 'tienda' || entrega === 'retiro'));
  },

  // Número de pedido corto y legible, ej. TF-K3F9QX.
  folio: (ms = Date.now()) => 'TF-' + ms.toString(36).toUpperCase().slice(-6),

  mensaje(carrito, { nombre, telefono, entrega, comuna, pago, folio, medio }) {
    const filas = TF.lineas(carrito).map((l) => `• ${l.cant} × ${l.titulo} — ${l.subtotal === null ? 'precio por confirmar' : TF.pesos(l.subtotal)}`);
    return [
      `¡Hola ${TF.TIENDA.nombre}! Quiero hacer este pedido (${folio}):`,
      ...filas,
      `Total: ${TF.textoTotal(carrito)}`,
      `Entrega: ${TF.ENTREGA[entrega].nombre}${entrega === 'envio' ? ` a ${comuna}` : ''}`,
      `Pago: ${pago === 'webpay' ? `Webpay de prueba con ${medio}. SIMULADO, no se cobró: falta pagar` : TF.PAGO[pago].nombre}`,
      `Nombre: ${nombre}`,
      `Teléfono: ${telefono}`,
    ].join('\n');
  },

  pesos: (n) => '$' + String(n).replace(/\B(?=(\d{3})+$)/g, '.'),
};
if (typeof module !== 'undefined') module.exports = TF;
