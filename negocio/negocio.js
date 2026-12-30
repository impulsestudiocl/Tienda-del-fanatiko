// Versión Negocio: catálogo de 20 productos y pago de cada uno con Webpay de prueba. Sin carrito.
TF.PRODUCTOS = TF.BASE; // esta versión no usa los cambios del panel
const elegidos = Object.entries(TF.NEGOCIO).map(([id, desc]) => ({ ...TF.BASE.find((p) => p.id === id), desc }));

const lamina = (p) => `
  <li class="lamina">
    <div class="lamina-foto"><img src="../${p.img}" alt="" loading="lazy" width="720" height="720"></div>
    <div class="lamina-datos">
      <h3>${p.nombre}</h3>
      <p>${p.desc}</p>
      <div class="lamina-pie">
        ${p.precio === null ? '<span class="consultar">Consultar precio</span>' : `<span class="precio">${TF.pesos(p.precio)}</span>`}
        ${p.precio === null || !T.webpayPrueba
    ? `<a class="agregar" href="contacto.html#${p.id}" aria-label="Consultar por ${p.nombre}">Consultar</a>`
    : `<button class="agregar" data-id="${p.id}" aria-label="Comprar ${p.nombre}">Comprar</button>`}
      </div>
    </div>
  </li>`;

/* ---------- inicio y catálogo ---------- */
if ($('#destacados')) $('#destacados').innerHTML = ['cc-peluche', 'udech-bufanda-reversible', 'uc-bolso', 'fut-reusch-aqua'].map((id) => lamina(elegidos.find((p) => p.id === id))).join('');
if ($('#catalogo')) {
  $('#catalogo').innerHTML = Object.entries(TF.EQUIPOS).map(([k, e]) => `
    <section class="banda banda-${k}" id="${k}">
      <header class="banda-cabeza"><img src="../${e.escudo}" alt="" width="104" height="104"><h2>${e.nombre}</h2></header>
      <ul class="laminas">${elegidos.filter((p) => p.equipo === k).map(lamina).join('')}</ul>
    </section>`).join('');
  // Las secciones recién existen ahora, así que el salto a #cc, #udech o #uc se hace a mano.
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
}

// Las láminas entran una vez al aparecer.
if (!quieto) {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    e.target.classList.replace('espera', 'entra');
  }), { rootMargin: '0px 0px -8%' });
  $$('.lamina, .banda-cabeza').forEach((el) => { el.classList.add('espera'); io.observe(el); });
}

/* ---------- contacto: llega con el producto escrito ---------- */
const consultado = fc && elegidos.find((p) => p.id === location.hash.slice(1));
if (consultado) fc.mensaje.value = `Quiero saber el precio y el stock de: ${consultado.nombre}.`;

/* ---------- compra de un producto ---------- */
document.body.insertAdjacentHTML('beforeend', `
<dialog class="pago" id="pago" aria-labelledby="pago-titulo">
  <form class="campos" id="form-pago" novalidate>
    <header><h2 id="pago-titulo">Comprar</h2><button type="button" class="cerrar" data-cerrar aria-label="Cerrar">×</button></header>
    <div class="pago-cuerpo">
      <div class="compra-item" id="compra-item"></div>
      <fieldset>
        <legend>Tus datos</legend>
        <label id="campo-talla">Talla<select name="talla"></select></label>
        <label>Nombre y apellido<input name="nombre" required autocomplete="name" minlength="3"></label>
        <label>Teléfono<input name="telefono" required type="tel" autocomplete="tel" placeholder="+56 9 1234 5678" pattern="[+0-9 ]{8,16}"></label>
      </fieldset>
      <fieldset>
        <legend>Entrega</legend>
        <div class="opciones">${Object.entries(TF.ENTREGA).map(([k, v], i) => `
          <label class="opcion"><input type="radio" name="entrega" value="${k}" ${i ? '' : 'checked'}><span><b>${v.nombre}</b><small>${v.detalle}</small></span></label>`).join('')}
        </div>
        <label id="campo-comuna" hidden>Comuna y dirección de envío<input name="comuna" autocomplete="street-address"></label>
      </fieldset>
      <p class="error" id="error" role="alert"></p>
    </div>
    <footer><button class="boton boton-ancho" type="submit">Pagar con Webpay (prueba)</button></footer>
  </form>
  <section class="listo" id="listo" hidden>
    <h2>Pedido <span id="folio"></span></h2>
    <div id="instrucciones"></div>
    <label>Tu pedido<textarea id="texto-pedido" readonly rows="6"></textarea></label>
    <a class="boton boton-ancho" id="enviar" target="_blank" rel="noopener"></a>
    <button class="boton boton-linea boton-ancho" type="button" data-cerrar>Seguir mirando</button>
  </section>
</dialog>`);
const dlg = $('#pago'), form = $('#form-pago');
let item;
const fallo = (t) => { $('#error').textContent = t; $('#error').scrollIntoView({ block: 'center' }); };

document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-id]');
  if (!b) return;
  item = elegidos.find((p) => p.id === b.dataset.id);
  form.hidden = false; $('#listo').hidden = true; $('#error').textContent = '';
  $('#compra-item').innerHTML = `<img src="../${item.img}" alt="" width="76" height="76"><b>${item.nombre}</b><span class="precio">${TF.pesos(item.precio)}</span>`;
  $('#campo-talla').hidden = !item.tallas;
  form.talla.innerHTML = item.tallas ? `<option value="">Elige talla</option>${item.tallas.map((t) => `<option>${t}</option>`).join('')}` : '';
  form.talla.required = !!item.tallas;
  $$('[aria-invalid]', form).forEach((c) => c.removeAttribute('aria-invalid'));
  dlg.showModal();
  medir('begin_checkout', { currency: 'CLP', value: item.precio, items: [{ item_id: item.id, item_name: item.nombre, price: item.precio }] });
});
$$('[data-cerrar]', dlg).forEach((b) => b.addEventListener('click', () => dlg.close()));
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
$$('[name=entrega]', form).forEach((r) => r.addEventListener('change', () => {
  form.comuna.required = form.entrega.value === 'envio';
  $('#campo-comuna').hidden = !form.comuna.required;
}));

form.addEventListener('submit', (e) => {
  e.preventDefault();
  $('#error').textContent = '';
  const campos = [form.talla, form.nombre, form.telefono, form.comuna].filter((c) => c.required);
  campos.forEach((c) => c.setAttribute('aria-invalid', !c.checkValidity()));
  const malo = campos.find((c) => !c.checkValidity());
  if (malo) { $('#error').textContent = { talla: 'Elige una talla.', nombre: 'Escribe tu nombre y apellido.', telefono: 'Escribe un teléfono válido, por ejemplo +56 9 1234 5678.', comuna: 'Escribe la comuna y dirección de envío.' }[malo.name]; malo.focus(); return; }
  const datos = { nombre: form.nombre.value.trim(), telefono: form.telefono.value.trim(), comuna: form.comuna.value.trim(), entrega: form.entrega.value, pago: 'webpay', folio: TF.folio() };
  abrirWebpay({ total: TF.pesos(item.precio), folio: datos.folio, listo: (medio) => terminar({ ...datos, medio }), fallo });
});

function terminar(datos) {
  const texto = TF.mensaje({ [item.id + (item.tallas ? `|${form.talla.value}` : '')]: 1 }, datos);
  $('#folio').textContent = datos.folio;
  $('#instrucciones').innerHTML = `<b>Pago de prueba aprobado.</b> No se hizo ningún cobro.
    <dl><dt>Monto</dt><dd>${TF.pesos(item.precio)}</dd><dt>Tarjeta</dt><dd>${datos.medio}</dd></dl>`;
  $('#texto-pedido').value = texto;
  const enviar = $('#enviar');
  enviar.href = T.whatsapp ? `https://wa.me/${T.whatsapp}?text=${encodeURIComponent(texto)}` : `https://ig.me/m/${T.instagram}`;
  enviar.textContent = T.whatsapp ? 'Enviar pedido por WhatsApp' : 'Copiar pedido y abrir Instagram';
  enviar.onclick = T.whatsapp ? null : () => { (navigator.clipboard?.writeText(texto) ?? Promise.reject()).then(() => avisar('Pedido copiado'), () => avisar('No se pudo copiar: selecciona el texto del pedido')); };
  medir('generate_lead', { currency: 'CLP', value: item.precio });
  form.hidden = true; $('#listo').hidden = false;
  dlg.scrollTop = 0;
}
