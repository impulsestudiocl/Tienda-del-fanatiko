// Panel de demostración: edita el catálogo y los pedidos guardados en este navegador (tf-panel y tf-pedidos).
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// La tienda inserta los nombres en su HTML, así que no se guardan esos caracteres.
const limpio = (t) => t.replace(/[<>"&`]/g, '').trim();
const aPrecio = (t) => (/^\d+$/.test(t) && Number(t) > 0 ? Number(t) : null);

let tAviso;
function avisar(t) {
  $('#aviso').textContent = t; $('#aviso').classList.add('ver');
  clearTimeout(tAviso); tAviso = setTimeout(() => $('#aviso').classList.remove('ver'), 2600);
}
function guardar(clave, valor) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); return true; } catch { avisar('No se pudo guardar: el navegador se quedó sin espacio'); return false; }
}
// Borrar pide un segundo toque.
function confirmar(boton, hacer) {
  if (boton.dataset.seguro) return hacer();
  const antes = boton.textContent;
  boton.dataset.seguro = 1; boton.textContent = 'Toca otra vez para confirmar';
  setTimeout(() => { delete boton.dataset.seguro; boton.textContent = antes; }, 3500);
}

$$('.pestanas button').forEach((b) => b.addEventListener('click', () => {
  $$('.pestanas button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  $$('main > section').forEach((s) => { s.hidden = s.id !== b.dataset.ver; });
}));

/* ---------- productos ---------- */
let cambios = { editados: {}, nuevos: [], ...TF.leer('tf-panel') };
const catalogo = () => TF.conCambios(TF.BASE, cambios);
const equipos = Object.entries(TF.EQUIPOS).map(([k, e]) => `<option value="${k}">${e.nombre}</option>`).join('');
$('#equipo').insertAdjacentHTML('beforeend', equipos);
$('#form-nuevo').equipo.innerHTML = equipos;
$('#form-nuevo').tipo.innerHTML = [...new Set(TF.BASE.map((p) => p.tipo))].sort((a, b) => a.localeCompare(b, 'es')).map((t) => `<option>${t}</option>`).join('');

function pintarResumen() {
  const todos = catalogo(), n = Object.keys(cambios.editados).length + cambios.nuevos.length;
  $('#resumen-productos').textContent = `${todos.length} productos, ${todos.filter((p) => p.precio === null).length} sin precio, ${todos.filter((p) => p.oculto).length} ocultos. ${n ? `${n} ${n === 1 ? 'cambio' : 'cambios'} sin publicar.` : 'Sin cambios.'}`;
  $('#descartar').disabled = !n;
}
function pintarProductos() {
  const palabras = TF.plano($('#buscar').value).split(/\s+/).filter(Boolean), equipo = $('#equipo').value, sin = $('#sin-precio').checked;
  const lista = catalogo().filter((p) => (!equipo || p.equipo === equipo) && (!sin || p.precio === null)
    && palabras.every((w) => TF.plano(`${p.nombre} ${p.tipo} ${TF.EQUIPOS[p.equipo].nombre}`).includes(w)));
  $('#filas').innerHTML = lista.map((p) => `
    <li class="fila ${p.oculto ? 'oculta' : ''}" data-id="${esc(p.id)}">
      <img src="${esc(p.img)}" alt="" loading="lazy" width="64" height="64">
      <div><input name="nombre" value="${esc(p.nombre)}" maxlength="80" aria-label="Nombre"><small>${esc(TF.EQUIPOS[p.equipo].corto)}, ${esc(p.tipo)}</small></div>
      <input name="precio" type="number" inputmode="numeric" min="1" step="1" value="${p.precio ?? ''}" placeholder="Consultar" aria-label="Precio de ${esc(p.nombre)}">
      ${p.id.startsWith('nuevo-') && cambios.nuevos.some((x) => x.id === p.id) ? '<button class="quitar" data-quitar>Quitar</button>' : `<label><input type="checkbox" name="visible" ${p.oculto ? '' : 'checked'}>Visible</label>`}
    </li>`).join('') || '<li class="sin-filas">No hay productos con ese filtro.</li>';
  pintarResumen();
}

$('#filas').addEventListener('change', (e) => {
  const fila = e.target.closest('.fila'), id = fila.dataset.id, campo = e.target.name;
  const base = [...TF.BASE, ...cambios.nuevos].find((p) => p.id === id);
  const actual = catalogo().find((p) => p.id === id);
  let valor;
  if (campo === 'nombre') {
    valor = limpio(e.target.value);
    if (!valor) { e.target.value = actual.nombre; return avisar('El nombre no puede quedar vacío'); }
    e.target.value = valor;
  } else if (campo === 'precio') {
    valor = aPrecio(e.target.value);
    if (valor === null && (e.target.value || e.target.validity.badInput)) { e.target.value = actual.precio ?? ''; return avisar('Escribe el precio en pesos, solo números'); }
  } else valor = !e.target.checked;
  const clave = campo === 'visible' ? 'oculto' : campo;
  const ed = { ...cambios.editados[id], [clave]: valor };
  if (valor === (base[clave] ?? false) || valor === base[clave]) delete ed[clave]; // volvió a su valor original
  const editados = { ...cambios.editados, [id]: ed };
  if (!Object.keys(ed).length) delete editados[id];
  if (!guardar('tf-panel', { ...cambios, editados })) return;
  cambios = { ...cambios, editados };
  if (campo === 'visible') fila.classList.toggle('oculta', valor);
  pintarResumen();
  avisar('Guardado en este navegador');
});
$('#filas').addEventListener('click', (e) => {
  const b = e.target.closest('[data-quitar]');
  if (!b) return;
  confirmar(b, () => {
    const id = b.closest('.fila').dataset.id, { [id]: _, ...editados } = cambios.editados;
    cambios = { editados, nuevos: cambios.nuevos.filter((p) => p.id !== id) };
    guardar('tf-panel', cambios); pintarProductos();
  });
});
$('#buscar').addEventListener('input', pintarProductos);
$('#equipo').addEventListener('change', pintarProductos);
$('#sin-precio').addEventListener('change', pintarProductos);

$('#descartar').addEventListener('click', (e) => confirmar(e.target, () => {
  cambios = { editados: {}, nuevos: [] };
  localStorage.removeItem('tf-panel'); pintarProductos(); avisar('Volviste al catálogo publicado');
}));
$('#descargar').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([TF.exportar(catalogo())], { type: 'text/javascript' }));
  Object.assign(document.createElement('a'), { href: url, download: 'productos.js' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

// Achica la foto a 720 px para que quepa en el navegador y en el archivo.
async function foto(archivo) {
  const img = await createImageBitmap(archivo);
  const k = Math.min(1, 720 / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .8);
}
$('#form-nuevo').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, nombre = limpio(f.nombre.value), archivo = f.foto.files[0], error = $('#error-nuevo');
  const precio = aPrecio(f.precio.value);
  error.textContent = !nombre ? 'Escribe el nombre.' : precio === null && (f.precio.value || f.precio.validity.badInput) ? 'Escribe el precio en pesos, solo números.' : !archivo ? 'Elige una foto.' : '';
  if (error.textContent) return;
  let img;
  try { img = await foto(archivo); } catch { error.textContent = 'No se pudo leer esa foto. Prueba con un JPG o PNG.'; return; }
  const nuevos = [...cambios.nuevos, { id: `nuevo-${Date.now().toString(36)}`, equipo: f.equipo.value, tipo: f.tipo.value, nombre, precio, img }];
  if (!guardar('tf-panel', { ...cambios, nuevos })) return;
  cambios = { ...cambios, nuevos };
  f.reset(); $('#buscar').value = nombre; $('#equipo').value = ''; $('#sin-precio').checked = false;
  pintarProductos(); avisar('Producto agregado en este navegador');
});

/* ---------- pedidos ---------- */
let pedidos = TF.leer('tf-pedidos') || [];
const fecha = (iso) => new Date(iso).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' });

function pintarPedidos(abierto) {
  $('#n-pedidos').textContent = pedidos.length ? `(${pedidos.length})` : '';
  $('#lista-pedidos').innerHTML = pedidos.map((p) => {
    const m = TF.correo(p);
    return `
    <li><details class="pedido" data-folio="${esc(p.folio)}" ${p.folio === abierto ? 'open' : ''}>
      <summary><b>${esc(p.folio)}</b><span>${esc(p.nombre)}</span><span>${esc(p.total)}</span><span>${esc(fecha(p.fecha))}</span><span class="estado">${esc(p.estado)}</span></summary>
      <div class="pedido-cuerpo">
        <div>
          <ul>${p.lineas.map((l) => `<li>${l.cant} × ${esc(l.titulo)}: ${l.subtotal === null ? 'por confirmar' : TF.pesos(l.subtotal)}</li>`).join('')}</ul>
          <dl>
            <dt>Entrega</dt><dd>${esc(TF.ENTREGA[p.entrega].nombre)}${p.entrega === 'envio' ? ` a ${esc(p.comuna)}` : ''}</dd>
            <dt>Pago</dt><dd>${esc(TF.textoPago(p.pago, p.medio))}</dd>
            <dt>Teléfono</dt><dd>${esc(p.telefono)}</dd>
            <dt>Correo</dt><dd>${esc(p.correo || 'No lo dejó')}</dd>
          </dl>
          <div class="campos"><label>Estado<select data-estado>${TF.ESTADOS.map((x) => `<option ${x === p.estado ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
          <button class="quitar" data-borrar>Borrar pedido</button>
        </div>
        <div>
          <h2>Correo para este estado</h2>
          <p class="nota-chica">Simulación: no se envía solo.</p>
          <div class="correo-texto">${esc(`Asunto: ${m.asunto}\n\n${m.cuerpo}`)}</div>
          ${p.correo ? `<a class="boton boton-linea" href="mailto:${encodeURIComponent(p.correo)}?subject=${encodeURIComponent(m.asunto)}&amp;body=${encodeURIComponent(m.cuerpo)}">Abrir en mi correo</a>` : ''}
        </div>
      </div>
    </details></li>`;
  }).join('') || '<li class="sin-filas">Todavía no hay pedidos. Haz una compra en la tienda o crea uno de ejemplo.</li>';
}
$('#lista-pedidos').addEventListener('change', (e) => {
  if (!e.target.matches('[data-estado]')) return;
  const { folio } = e.target.closest('.pedido').dataset;
  pedidos = pedidos.map((p) => (p.folio === folio ? { ...p, estado: e.target.value } : p));
  guardar('tf-pedidos', pedidos); pintarPedidos(folio);
  $(`[data-folio="${folio}"] [data-estado]`).focus();
});
$('#lista-pedidos').addEventListener('click', (e) => {
  const b = e.target.closest('[data-borrar]');
  if (b) confirmar(b, () => { pedidos = pedidos.filter((p) => p.folio !== b.closest('.pedido').dataset.folio); guardar('tf-pedidos', pedidos); pintarPedidos(); });
});
$('#ejemplo').addEventListener('click', () => {
  const carrito = Object.fromEntries(TF.PRODUCTOS.filter((p) => p.precio !== null && !p.tallas).slice(0, 2).map((p) => [p.id, 1]));
  const p = { folio: TF.folio(), fecha: new Date().toISOString(), estado: 'Nuevo', nombre: 'Cliente de ejemplo', telefono: '+56 9 0000 0000', correo: 'cliente@example.com', entrega: 'retiro', comuna: '', pago: 'webpay', medio: 'débito', total: TF.textoTotal(carrito), lineas: TF.lineas(carrito).map(({ titulo, cant, subtotal }) => ({ titulo, cant, subtotal })) };
  pedidos = [p, ...pedidos].slice(0, 50);
  guardar('tf-pedidos', pedidos); pintarPedidos(p.folio);
});
// Una compra hecha en otra pestaña aparece sin recargar.
addEventListener('storage', (e) => { if (e.key === 'tf-pedidos') { pedidos = TF.leer('tf-pedidos') || []; pintarPedidos(); } });

pintarProductos();
pintarPedidos();
