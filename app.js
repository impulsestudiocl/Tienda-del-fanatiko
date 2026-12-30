// Interfaz de la tienda: catálogo, carrito, checkout y animaciones. Datos y cálculos en tienda.js.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const T = TF.TIENDA;

/* ---------- Google Analytics: solo si la tienda puso su ID ---------- */
if (/^G-[A-Z0-9]+$/.test(T.analytics)) {
  window.dataLayer = [];
  window.gtag = function () { dataLayer.push(arguments); };
  gtag('js', new Date());
  gtag('config', T.analytics);
  document.head.append(Object.assign(document.createElement('script'), { async: true, src: `https://www.googletagmanager.com/gtag/js?id=${T.analytics}` }));
}
const medir = (evento, datos) => window.gtag?.('event', evento, datos);

let carrito = {};
try { carrito = JSON.parse(localStorage.getItem('tf-carrito')) || {}; } catch { carrito = {}; }
const guardar = () => localStorage.setItem('tf-carrito', JSON.stringify(carrito));

/* ---------- catálogo ---------- */
const SIN_FILTROS = { equipo: '', tipo: '', rosada: false, texto: '' };
const POR_BANDA = 9; // productos por club cuando no hay filtros: la lámina grande más ocho
const filtros = { ...SIN_FILTROS };
const productos = (n) => `${n} ${n === 1 ? 'producto' : 'productos'}`;
$('#tipo').insertAdjacentHTML('beforeend', [...new Set(TF.PRODUCTOS.map((p) => p.tipo))].sort((a, b) => a.localeCompare(b, 'es')).map((t) => `<option>${t}</option>`).join(''));

const lamina = (p) => `
  <li class="lamina ${p.destacado ? 'lamina-grande' : ''}">
    <div class="lamina-foto"><img src="${p.img}" alt="" loading="lazy" width="720" height="720"></div>
    <div class="lamina-datos">
      <h3>${p.nombre}</h3>
      ${p.desc ? `<p>${p.desc}</p>` : ''}
      ${p.tallas ? `<select class="talla" aria-label="Talla de ${p.nombre}"><option value="">Elige talla</option>${p.tallas.map((t) => `<option>${t}</option>`).join('')}</select>` : ''}
      <div class="lamina-pie">
        ${p.precio === null ? '<span class="consultar">Consultar precio</span>' : `<span class="precio">${TF.pesos(p.precio)}</span>`}
        <button class="agregar" data-id="${p.id}" aria-label="Agregar ${p.nombre} al carrito">Agregar</button>
      </div>
    </div>
  </li>`;

function pintarCatalogo() {
  const lista = TF.filtrar(filtros);
  const resumen = !Object.values(filtros).some(Boolean);
  const bandas = Object.entries(TF.EQUIPOS).map(([k, e]) => {
    const suyos = lista.filter((p) => p.equipo === k);
    const visibles = resumen ? TF.muestra(suyos, POR_BANDA - (suyos[0]?.destacado ? 0 : 1)) : suyos;
    return suyos.length ? `
      <section class="banda banda-${k}" id="club-${k}">
        <header class="banda-cabeza"><img src="${e.escudo}" alt="" width="104" height="104"><div><h2>${e.nombre}</h2><p>${productos(suyos.length)}</p></div></header>
        <ul class="laminas">${visibles.map(lamina).join('')}</ul>
        ${visibles.length < suyos.length ? `<button class="boton ver-todo" data-ver="${k}">Ver los ${suyos.length} de ${e.nombre}</button>` : ''}
      </section>` : '';
  }).join('');
  $('#grilla').innerHTML = bandas
    ? bandas + '<p class="nota">Si dice «Consultar precio», agrégalo igual: te confirmamos el valor por chat antes de que pagues.</p>'
    : '<div class="sin-resultados"><p>No encontramos productos con esa búsqueda.</p><button class="boton" data-limpiar>Ver todo el catálogo</button></div>';
  $('#cuenta').textContent = productos(lista.length);
  $$('.filtro-club button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.equipo === filtros.equipo));
  $('#tipo').value = filtros.tipo;
  $('#rosada').checked = filtros.rosada;
  if ($('#buscar').value.trim() !== filtros.texto) $('#buscar').value = filtros.texto;
  pintarBotones();
}

// Cambia filtros y, si el usuario ya bajó por el catálogo, lo devuelve al inicio de los resultados.
function filtrar(cambio) {
  Object.assign(filtros, cambio);
  pintarCatalogo();
  const c = $('#catalogo');
  if (c.getBoundingClientRect().top < 0) scrollTo({ top: c.offsetTop - $('.barra').offsetHeight, behavior: 'instant' });
}
$$('.filtro-club button').forEach((b) => b.addEventListener('click', () => filtrar({ equipo: b.dataset.equipo })));
$('#tipo').addEventListener('change', (e) => filtrar({ tipo: e.target.value }));
$('#rosada').addEventListener('change', (e) => filtrar({ rosada: e.target.checked }));
let tBuscar;
$('#buscar').addEventListener('input', (e) => { clearTimeout(tBuscar); tBuscar = setTimeout(() => {
  const texto = e.target.value.trim();
  // Si no hay nada con los otros filtros puestos, busca en todo el catálogo.
  filtrar(TF.filtrar({ ...filtros, texto }).length ? { texto } : { ...SIN_FILTROS, texto });
}, 200); });

// El botón de cada lámina muestra cuántas unidades hay en el carrito.
function pintarBotones() {
  $$('.agregar').forEach((b) => {
    const n = Object.entries(carrito).reduce((s, [k, cant]) => s + (k.split('|')[0] === b.dataset.id ? cant : 0), 0);
    b.textContent = n ? `Agregar otro (${n})` : 'Agregar';
    b.classList.toggle('en-carrito', n > 0);
  });
}

$('#grilla').addEventListener('click', (e) => {
  if (e.target.closest('[data-limpiar]')) return filtrar(SIN_FILTROS);
  const ver = e.target.closest('[data-ver]');
  if (ver) return filtrar({ equipo: ver.dataset.ver });
  const b = e.target.closest('.agregar');
  if (!b) return;
  const talla = $('.talla', b.closest('.lamina'));
  if (talla && !talla.value) { talla.focus(); return avisar('Elige una talla primero'); }
  const clave = b.dataset.id + (talla ? `|${talla.value}` : '');
  carrito[clave] = (carrito[clave] || 0) + 1;
  guardar();
  volarBalon(b);
  const p = TF.PRODUCTOS.find((x) => x.id === b.dataset.id);
  avisar(`${p.nombre}: agregado al carrito`);
  medir('add_to_cart', { currency: 'CLP', value: p.precio ?? 0, items: [{ item_id: p.id, item_name: p.nombre, price: p.precio ?? 0 }] });
  setTimeout(pintarCarrito, quieto ? 0 : 650);
});

/* ---------- portada: elegir equipo ---------- */
const heroImg = $('#hero-img');
$$('.elige button').forEach(({ dataset: { club: k } }) => { new Image().src = `img/bolso-${k}.webp`; });
$$('.elige button').forEach((b) => b.addEventListener('click', async () => {
  const k = b.dataset.club, hero = $('.hero');
  if (hero.dataset.club === k) return;
  hero.dataset.club = k;
  $$('.elige button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  $('#hero-ver').href = `#club-${k}`;
  $('#hero-ver').textContent = { cc: 'Ver lo de Colo-Colo', udech: 'Ver lo de la U', uc: 'Ver lo de la Católica' }[k];
  if (!quieto) await heroImg.animate([{}, { transform: 'translateX(-70%) rotate(-14deg)', opacity: 0 }], { duration: 200, easing: 'ease-in' }).finished;
  if (hero.dataset.club !== k) return; // eligieron otro mientras salía
  heroImg.src = `img/bolso-${k}.webp`;
  heroImg.alt = `Bolso deportivo ${TF.EQUIPOS[k].nombre}`;
  await heroImg.decode().catch(() => {});
  if (!quieto) heroImg.animate([{ transform: 'translateX(70%) rotate(14deg)', opacity: 0 }, {}], { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' });
}));
// El botón lleva a la banda del club aunque haya otro filtro puesto.
$('#hero-ver').addEventListener('click', () => { Object.assign(filtros, SIN_FILTROS); pintarCatalogo(); });

// Un balón sale del botón y "entra" al carrito.
function volarBalon(desde) {
  if (quieto) return;
  const a = desde.getBoundingClientRect(), b = $('#abrir-carrito').getBoundingClientRect();
  const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + b.width - 20, y1 = b.top + b.height / 2;
  const bola = Object.assign(document.createElement('div'), { className: 'vuelo' });
  document.body.append(bola);
  bola.animate([
    { transform: `translate(${x0}px, ${y0}px) rotate(0)` },
    { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 160}px) rotate(360deg) scale(1.3)`, offset: .5 },
    { transform: `translate(${x1}px, ${y1}px) rotate(720deg) scale(.5)` },
  ], { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = () => {
    bola.remove();
    $('#abrir-carrito').animate([{}, { transform: 'translateX(5px) rotate(4deg)' }, { transform: 'translateX(-3px) rotate(-3deg)' }, {}], 320);
  };
}

/* ---------- carrito ---------- */
function pintarCarrito() {
  const lineas = TF.lineas(carrito);
  const n = TF.unidades(carrito);
  const cont = $('#contador');
  if (cont.textContent !== String(n)) { cont.textContent = n; cont.classList.remove('salto'); void cont.offsetWidth; cont.classList.add('salto'); }
  $('#lineas').innerHTML = lineas.map((l) => `
    <li>
      <img src="${l.img}" alt="">
      <div>
        <h3>${l.titulo}</h3>
        <small>${l.precio === null ? 'Precio por confirmar' : `${TF.pesos(l.precio)} c/u`}</small>
        <div class="cant">
          <button data-menos="${l.clave}" aria-label="Quitar uno">−</button>
          <span>${l.cant}</span>
          <button data-mas="${l.clave}" aria-label="Agregar uno">+</button>
        </div>
      </div>
      <div><span class="sub">${l.subtotal === null ? '' : TF.pesos(l.subtotal)}</span><button class="quitar" data-quitar="${l.clave}">Quitar</button></div>
    </li>`).join('');
  $('#vacio').hidden = lineas.length > 0;
  $('#total').textContent = TF.textoTotal(carrito);
  $('#ir-pagar').disabled = !lineas.length;
  pintarBotones();
}

$('#lineas').addEventListener('click', (e) => {
  const d = e.target.dataset;
  if (d.mas) carrito[d.mas]++;
  else if (d.menos) carrito[d.menos]--;
  else if (d.quitar) carrito[d.quitar] = 0;
  else return;
  for (const k in carrito) if (carrito[k] <= 0) delete carrito[k];
  guardar(); pintarCarrito();
});

let antesDelCajon = null;
function cajon(abrir) {
  const c = $('#cajon');
  c.classList.toggle('abierto', abrir);
  if (abrir) $('#aviso').classList.remove('ver'); // tapaba el botón de pagar
  c.inert = !abrir;
  c.setAttribute('aria-hidden', !abrir);
  $('#velo').hidden = !abrir;
  document.body.style.overflow = abrir ? 'hidden' : '';
  if (abrir) { antesDelCajon = document.activeElement; $('#cerrar-carrito').focus(); if (!quieto) $$('#lineas li').forEach((li, i) => li.animate([{ transform: 'translateX(60px)', opacity: 0 }, {}], { duration: 350, delay: 120 + Math.min(i, 8) * 60, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)' })); } else antesDelCajon?.focus();
}
$('#abrir-carrito').addEventListener('click', () => cajon(true));
$('#cerrar-carrito').addEventListener('click', () => cajon(false));
$('#velo').addEventListener('click', () => cajon(false));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#cajon').classList.contains('abierto')) cajon(false); });

/* ---------- checkout ---------- */
const dlg = $('#pago'), form = $('#form-pago');
const opcion = (grupo, k, v, marcado) => `
  <label class="opcion"><input type="radio" name="${grupo}" value="${k}" ${marcado ? 'checked' : ''}>
  <span><b>${v.nombre}</b>${v.detalle ? `<small>${v.detalle}</small>` : ''}</span></label>`;

function pintarPagos() {
  const entrega = form.entrega.value;
  const previo = form.pago?.value;
  const faltan = TF.porConfirmar(carrito);
  const validos = TF.pagos(entrega, T, faltan);
  $('#op-pago').innerHTML = validos.map((k) => opcion('pago', k, TF.PAGO[k], k === (validos.includes(previo) ? previo : validos[0]))).join('')
    + (faltan && T.webpayPrueba ? '<p class="nota-chica">Webpay aparece cuando todos los productos del carrito tienen precio.</p>' : '');
  $('#campo-comuna').hidden = entrega !== 'envio';
  form.comuna.required = entrega === 'envio';
}

$('#ir-pagar').addEventListener('click', () => {
  cajon(false);
  form.hidden = false; $('#listo').hidden = true; $('#error').textContent = '';
  $('#op-entrega').innerHTML = Object.entries(TF.ENTREGA).map(([k, v], i) => opcion('entrega', k, v, i === 0)).join('');
  pintarPagos();
  $('#resumen').innerHTML = `<span>${productos(TF.unidades(carrito))}</span><b>${TF.textoTotal(carrito)}</b>`;
  dlg.showModal();
  form.nombre.focus();
  medir('begin_checkout', { currency: 'CLP', value: TF.total(carrito) });
});
$('#op-entrega').addEventListener('change', pintarPagos);
$$('[data-cerrar]', dlg).forEach((b) => b.addEventListener('click', () => dlg.close()));
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

form.addEventListener('submit', (e) => {
  e.preventDefault();
  $('#error').textContent = '';
  const campos = [form.nombre, form.telefono, form.correo, form.comuna].filter((c) => c.required || c === form.correo);
  campos.forEach((c) => c.setAttribute('aria-invalid', !c.checkValidity()));
  const malo = campos.find((c) => !c.checkValidity());
  if (malo) { $('#error').textContent = { nombre: 'Escribe tu nombre y apellido.', telefono: 'Escribe un teléfono válido, por ejemplo +56 9 1234 5678.', correo: 'Revisa el correo, o déjalo vacío.', comuna: 'Escribe la comuna y dirección de envío.' }[malo.name]; malo.focus(); return; }

  const datos = {
    nombre: form.nombre.value.trim(), telefono: form.telefono.value.trim(), correo: form.correo.value.trim(), comuna: form.comuna.value.trim(),
    entrega: form.entrega.value, pago: form.pago.value, folio: TF.folio(),
  };
  if (datos.pago === 'webpay') abrirWebpay(datos); else terminar(datos);
});

/* ---------- webpay de prueba ---------- */
// Simulación: aquí iría la llamada al servidor que crea la transacción en Transbank y redirige a Webpay.
const wp = $('#webpay');
let intento = 0; // si se anula mientras espera, la respuesta de ese intento se ignora
function abrirWebpay(datos) {
  wp.dataset.paso = 'elige';
  $('#wp-monto').textContent = TF.textoTotal(carrito);
  $('#wp-orden').textContent = datos.folio;
  wp.showModal();
  $$('[data-paga]', wp).forEach((b) => { b.onclick = async () => {
    const este = ++intento;
    wp.dataset.paso = 'espera';
    await new Promise((r) => setTimeout(r, 1600));
    if (este !== intento) return;
    wp.close();
    if (b.dataset.paga === 'si') terminar({ ...datos, medio: $('[name=medio]:checked', wp).value });
    else fallo('Pago rechazado en la prueba. No se cobró nada: intenta de nuevo o elige otra forma de pago.');
  }; });
}
function fallo(t) { $('#error').textContent = t; $('#error').scrollIntoView({ block: 'center' }); }
function anular() { intento++; fallo('Anulaste el pago. No se cobró nada.'); }
wp.addEventListener('cancel', anular);
$('#wp-anular').addEventListener('click', () => { wp.close(); anular(); });

function terminar(datos) {
  const texto = TF.mensaje(carrito, datos);
  const total = TF.textoTotal(carrito);

  $('#folio').textContent = datos.folio;
  const ins = $('#instrucciones');
  if (TF.porConfirmar(carrito)) {
    ins.innerHTML = `<b>Total: ${total}.</b> Envíanos el pedido y te respondemos con el valor final y cómo pagar.`;
  } else if (datos.pago === 'transferencia') {
    const b = T.banco;
    ins.innerHTML = b.cuenta ? `<b>Transfiere ${total}</b> y envía el comprobante con tu número de pedido.
      <dl><dt>Titular</dt><dd>${b.titular}</dd><dt>RUT</dt><dd>${b.rut}</dd><dt>Banco</dt><dd>${b.banco}</dd><dt>Cuenta</dt><dd>${b.cuenta}</dd><dt>Correo</dt><dd>${b.correo}</dd></dl>`
      : `<b>Total: ${total}.</b> Envíanos el pedido y te respondemos con los datos para transferir.`;
  } else if (datos.pago === 'webpay') {
    ins.innerHTML = `<b>Pago de prueba aprobado.</b> No se hizo ningún cobro.
      <dl><dt>Monto</dt><dd>${total}</dd><dt>Tarjeta</dt><dd>${datos.medio}</dd><dt>Orden</dt><dd>${datos.folio}</dd><dt>Fecha</dt><dd>${new Date().toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })}</dd></dl>`;
  } else if (datos.pago === 'link') {
    ins.innerHTML = `<b>Paga ${total} con débito o crédito</b> en el link seguro de pago y luego envíanos el pedido.<p><a class="boton boton-ancho" href="${T.linkPago}" target="_blank" rel="noopener">Pagar ${total}</a></p>`;
  } else {
    ins.innerHTML = `<b>Paga ${total} al retirar</b> en el Local 21 del Mall Pumay, con efectivo, débito o crédito. Te avisamos cuando tu pedido esté listo.`;
  }

  $('#texto-pedido').value = texto;
  const enviar = $('#enviar');
  if (T.whatsapp) {
    enviar.href = `https://wa.me/${T.whatsapp}?text=${encodeURIComponent(texto)}`;
    enviar.textContent = 'Enviar pedido por WhatsApp';
    $('#nota-enviar').textContent = 'Se abre WhatsApp con tu pedido listo para enviar.';
    enviar.onclick = vaciar;
  } else {
    enviar.href = `https://ig.me/m/${T.instagram}`;
    enviar.textContent = 'Copiar pedido y abrir Instagram';
    $('#nota-enviar').textContent = 'Tu pedido se copia; pégalo en el chat de @tiendadelfanatiko.';
    // Si el navegador no deja copiar, el carrito se conserva y el texto queda a la vista para copiarlo a mano.
    enviar.onclick = () => (navigator.clipboard?.writeText(texto) ?? Promise.reject()).then(() => { avisar('Pedido copiado'); vaciar(); }, () => { avisar('No se pudo copiar: selecciona el texto del pedido'); });
  }

  // Copia del pedido en este navegador, para mostrarla en panel.html.
  const pedido = { ...datos, fecha: new Date().toISOString(), estado: 'Nuevo', total, lineas: TF.lineas(carrito).map(({ titulo, cant, subtotal }) => ({ titulo, cant, subtotal })) };
  try { localStorage.setItem('tf-pedidos', JSON.stringify([pedido, ...(TF.leer('tf-pedidos') || [])].slice(0, 50))); } catch { /* sin espacio: el pedido igual se envía por chat */ }
  medir('generate_lead', { currency: 'CLP', value: TF.total(carrito) });

  $('#correo-demo').hidden = !(T.correoPrueba && datos.correo);
  if (datos.correo) {
    const m = TF.correo(pedido);
    $('#correo-texto').textContent = `Para: ${datos.correo}\nAsunto: ${m.asunto}\n\n${m.cuerpo}`;
  }

  form.hidden = true; $('#listo').hidden = false;
  dlg.scrollTop = 0;
  confeti();
}

// El carrito se vacía solo cuando el pedido sale hacia la tienda, para no perderlo si cierran el diálogo.
function vaciar() { carrito = {}; guardar(); pintarCarrito(); }

function confeti(donde = dlg, colores = ['#8ff53f', '#147034', '#e0277f', '#1268b3', '#d3202b'], cantidad = 70) {
  if (quieto) return;
  for (let i = 0; i < cantidad; i++) {
    const c = Object.assign(document.createElement('i'), { className: 'confeti' });
    c.style.cssText = `left:${Math.random() * 100}vw;background:${colores[i % colores.length]};--x:${(Math.random() - .5) * 200}px;animation-duration:${1.8 + Math.random() * 1.8}s;animation-delay:${Math.random() * .4}s`;
    donde.append(c);
    setTimeout(() => c.remove(), 4200);
  }
}

/* ---------- contacto ---------- */
const fc = $('#form-contacto');
fc.addEventListener('submit', async (e) => {
  e.preventDefault();
  const campos = [fc.nombre, fc.mensaje];
  campos.forEach((c) => c.setAttribute('aria-invalid', !c.value.trim()));
  const malo = campos.find((c) => !c.value.trim());
  $('#contacto-error').textContent = malo ? { nombre: 'Escribe tu nombre.', mensaje: 'Escribe tu consulta.' }[malo.name] : '';
  if (malo) return malo.focus();
  const texto = TF.consulta({ nombre: fc.nombre.value.trim(), motivo: fc.motivo.value, mensaje: fc.mensaje.value.trim() });
  medir('generate_lead');
  if (T.whatsapp) return open(`https://wa.me/${T.whatsapp}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
  $('#consulta-texto').value = texto;
  $('#consulta').hidden = false;
  let copiado = true;
  try { await navigator.clipboard.writeText(texto); } catch { copiado = false; }
  $('#consulta-estado').textContent = copiado ? 'Mensaje copiado. Abre el chat y pégalo.' : 'Copia este mensaje y pégalo en el chat.';
  $('#consulta a').focus();
});
if (T.whatsapp) { $('#contacto-canal').textContent = 'WhatsApp'; $('#enviar-consulta').textContent = 'Enviar por WhatsApp'; $('#wa').href = `https://wa.me/${T.whatsapp}`; $('#wa').hidden = false; }

/* ---------- detalles ---------- */
let tAviso;
function avisar(t) {
  const a = $('#aviso');
  a.textContent = t; a.classList.add('ver');
  clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('ver'), 2200);
}

// en celular los filtros se esconden al bajar por el catálogo y vuelven al subir (estilo.css, .baja)
let yAntes = scrollY;
addEventListener('scroll', () => {
  if (Math.abs(scrollY - yAntes) < 8) return;
  document.body.classList.toggle('baja', scrollY > yAntes && scrollY > $('#catalogo').offsetTop + 400);
  yAntes = scrollY;
}, { passive: true });

pintarCatalogo();
pintarCarrito();
