// Lo que comparten la tienda completa, negocio/ y landing/: Analytics, avisos, contacto y Webpay de prueba.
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

/* ---------- avisos ---------- */
let tAviso;
function avisar(t) {
  const a = $('#aviso');
  a.textContent = t; a.classList.add('ver');
  clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('ver'), 2200);
}

/* ---------- contacto ---------- */
const fc = $('#form-contacto');
fc?.addEventListener('submit', async (e) => {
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
if (T.whatsapp) {
  if (fc) { $('#contacto-canal').textContent = 'WhatsApp'; $('#enviar-consulta').textContent = 'Enviar por WhatsApp'; }
  $$('.wa').forEach((a) => { a.href = `https://wa.me/${T.whatsapp}`; a.hidden = false; });
}

/* ---------- webpay de prueba ---------- */
// Simulación: aquí iría la llamada al servidor que crea la transacción en Transbank y redirige a Webpay.
const HTML_WEBPAY = `<dialog class="pago webpay" id="webpay" aria-labelledby="wp-titulo">
  <header>
    <h2 id="wp-titulo">Webpay</h2>
    <b class="wp-prueba">Prueba</b>
  </header>
  <p class="wp-nota">Demostración: no se cobra nada ni se piden datos de tarjeta.</p>
  <dl class="wp-orden"><dt>Comercio</dt><dd>Tienda del Fanatiko</dd><dt>Orden</dt><dd id="wp-orden"></dd><dt>Total</dt><dd id="wp-monto"></dd></dl>
  <div class="wp-elige">
    <fieldset>
      <legend>¿Con qué tarjeta pagas?</legend>
      <div class="opciones">
        <label class="opcion"><input type="radio" name="medio" value="débito" checked><b>Débito</b></label>
        <label class="opcion"><input type="radio" name="medio" value="crédito"><b>Crédito</b></label>
        <label class="opcion"><input type="radio" name="medio" value="prepago"><b>Prepago</b></label>
      </div>
    </fieldset>
    <button class="boton boton-ancho" type="button" data-paga="si">Simular pago aprobado</button>
    <button class="boton boton-linea boton-ancho" type="button" data-paga="no">Simular pago rechazado</button>
    <button class="wp-anular" type="button" id="wp-anular">Anular y volver</button>
  </div>
  <div class="wp-espera" role="status"><span class="balon"></span><p>Confirmando el pago</p></div>
</dialog>`;
let wp, pago; // pago: el intento abierto; si se anula mientras espera, su respuesta se ignora
function abrirWebpay({ total, folio, listo, fallo }) {
  if (!wp) {
    document.body.insertAdjacentHTML('beforeend', HTML_WEBPAY);
    wp = $('#webpay');
    const anular = () => { const p = pago; pago = null; p?.fallo('Anulaste el pago. No se cobró nada.'); };
    wp.addEventListener('cancel', anular);
    $('#wp-anular').addEventListener('click', () => { wp.close(); anular(); });
    $$('[data-paga]', wp).forEach((b) => b.addEventListener('click', async () => {
      const este = pago;
      wp.dataset.paso = 'espera';
      await new Promise((r) => setTimeout(r, 1600));
      if (este !== pago) return;
      pago = null;
      wp.close();
      if (b.dataset.paga === 'si') este.listo($('[name=medio]:checked', wp).value);
      else este.fallo('Pago rechazado en la prueba. No se cobró nada; puedes intentar de nuevo.');
    }));
  }
  pago = { listo, fallo };
  wp.dataset.paso = 'elige';
  $('#wp-monto').textContent = total;
  $('#wp-orden').textContent = folio;
  wp.showModal();
}
