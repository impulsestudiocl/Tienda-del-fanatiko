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
    // Muestra en la confirmación cómo se vería el correo automático. No envía nada: para enviarlo hace falta un servidor.
    correoPrueba: true,
    // ID de Google Analytics de la tienda (G-XXXXXXXXXX). Vacío: no se carga nada de Google Analytics.
    analytics: '',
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

  BASE: typeof require === 'undefined' ? PRODUCTOS : require('./productos.js'),

  // Selección de 20 productos para negocio/, con la descripción que se muestra ahí (datos de las publicaciones de la tienda).
  NEGOCIO: {
    'cc-bufanda': 'Bufanda oficial de Colo-Colo.',
    'cc-peluche': 'Mide 26 cm.',
    'cc-lonchera-correa': 'Producto oficial, con correa.',
    'cc-llavero-libertadores': 'Con la Copa Libertadores.',
    'cc-cuaderno': 'También hay pack de 10 por $22.990.',
    'cc-cuaderno-10': 'Diez cuadernos, más barato que por unidad.',
    'udech-ne-plano-1': 'New Era original. Visera plana.',
    'udech-ne-curvo-5': 'New Era original. Visera curva.',
    'udech-bufanda-reversible': 'Diseño reversible, para el estadio.',
    'udech-peluche': 'Peluche oficial de la U.',
    'udech-lonchera-correa': 'Producto oficial, con correa.',
    'udech-cuaderno': 'También hay pack de 10 por $22.990.',
    'uc-bolso': 'Celeste, con la cruz y las letras CDUC. Resistente y ligero.',
    'uc-tazon-medalla': '350 ml, en caja.',
    'uc-termo': 'Acero inoxidable.',
    'fut-reusch-aqua': 'Palma Reusch Grip Aqua, para atajar con lluvia.',
    'fut-legea-azul': 'Para niños y adultos, del 4 al 11.',
    'fut-phantom-gx': 'Nike original, planta FG/MG.',
    'fut-lotto': 'Tallas de niño, del 27 al 33.',
    'fut-pelota-cafu': 'Bote bajo, para futbolito.',
  },

  // Catálogo con los cambios hechos en panel.html: { editados: { id: { precio, nombre, oculto } }, nuevos: [producto] }.
  conCambios: (base, c) => [...base, ...(c?.nuevos || [])].map((p) => ({ ...p, ...c?.editados?.[p.id] })),
  leer(clave) { try { return JSON.parse(localStorage.getItem(clave)); } catch { return null; } },

  // Texto de productos.js listo para reemplazar el archivo publicado.
  exportar(lista) {
    const valor = (v) => (Array.isArray(v) ? `[${v.map((x) => JSON.stringify(x)).join(', ')}]` : JSON.stringify(v));
    return `// Catálogo armado desde las publicaciones de Instagram (diciembre 2026).
// precio: el que la tienda publicó desde 2025. null = se muestra "Consultar precio" y se confirma por chat.
// tallas: si existe, el cliente debe elegir una antes de agregar.
const PRODUCTOS = [
${lista.map((p) => `  { ${Object.entries(p).map(([k, v]) => `${k}: ${valor(v)}`).join(', ')} },`).join('\n')}
];
if (typeof module !== 'undefined') module.exports = PRODUCTOS;
`;
  },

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

  filas: (lineas) => lineas.map((l) => `• ${l.cant} × ${l.titulo} — ${l.subtotal === null ? 'precio por confirmar' : TF.pesos(l.subtotal)}`),
  textoPago: (pago, medio) => (pago === 'webpay' ? `Webpay de prueba con ${medio}. SIMULADO, no se cobró: falta pagar` : TF.PAGO[pago].nombre),

  consulta: ({ nombre, motivo, mensaje }) => `¡Hola ${TF.TIENDA.nombre}! Soy ${nombre}.\nConsulta: ${motivo}\n\n${mensaje}`,

  ESTADOS: ['Nuevo', 'Pagado', 'Listo', 'Entregado', 'Anulado'],

  // Correo que recibiría el cliente según el estado del pedido. Solo arma el texto.
  correo(p) {
    const T = TF.TIENDA;
    const [asunto, texto] = {
      Nuevo: [`Recibimos tu pedido ${p.folio}`, 'Recibimos tu pedido. Te confirmamos stock y valor final por chat.'],
      Pagado: [`Pago confirmado del pedido ${p.folio}`, 'Confirmamos el pago de tu pedido y lo estamos preparando.'],
      Listo: p.entrega === 'retiro'
        ? [`Tu pedido ${p.folio} está listo para retirar`, `Ya puedes retirar tu pedido en ${T.direccion}, ${T.comuna}.`]
        : [`Despachamos tu pedido ${p.folio}`, `Tu pedido va en camino a ${p.comuna}. El envío se paga al recibir.`],
      Entregado: [`Entregamos tu pedido ${p.folio}`, 'Tu pedido fue entregado. ¡Gracias por comprar con nosotros!'],
      Anulado: [`Anulamos tu pedido ${p.folio}`, 'Tu pedido quedó anulado.'],
    }[p.estado];
    return {
      asunto,
      cuerpo: [`Hola ${p.nombre}:`, '', texto, '', ...TF.filas(p.lineas), `Total: ${p.total}`, `Entrega: ${TF.ENTREGA[p.entrega].nombre}`,
        `Pago: ${TF.textoPago(p.pago, p.medio)}`, '', `¿Dudas? Escríbenos por Instagram: @${T.instagram}`, T.nombre].join('\n'),
    };
  },

  mensaje(carrito, { nombre, telefono, entrega, comuna, pago, folio, medio, correo }) {
    return [
      `¡Hola ${TF.TIENDA.nombre}! Quiero hacer este pedido (${folio}):`,
      ...TF.filas(TF.lineas(carrito)),
      `Total: ${TF.textoTotal(carrito)}`,
      `Entrega: ${TF.ENTREGA[entrega].nombre}${entrega === 'envio' ? ` a ${comuna}` : ''}`,
      `Pago: ${TF.textoPago(pago, medio)}`,
      `Nombre: ${nombre}`,
      `Teléfono: ${telefono}`,
      ...(correo ? [`Correo: ${correo}`] : []),
    ].join('\n');
  },

  pesos: (n) => '$' + String(n).replace(/\B(?=(\d{3})+$)/g, '.'),
};
// Los cambios del panel viven en el navegador donde se hicieron; el resto ve el catálogo publicado.
TF.PRODUCTOS = TF.conCambios(TF.BASE, typeof document === 'undefined' ? null : TF.leer('tf-panel')).filter((p) => !p.oculto);
if (typeof module !== 'undefined') module.exports = TF;
