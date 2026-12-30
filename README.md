Página estática, sin dependencias. Se abre con doble clic en `index.html` o con `python -m http.server`.

- `productos.js`: catálogo. `precio: null` muestra "Consultar precio"; al poner un número, aparece el precio.
- `tienda.js`: datos de la tienda y lógica del carrito. Antes de publicar, completar en `TIENDA`: `whatsapp`, `linkPago` (Mercado Pago/Flow) y `banco`.

Webpay es una demostración que no cobra. Se apaga con `webpayPrueba: false` en `tienda.js`; para cobrar hace falta un servidor con la cuenta Transbank de la tienda.

`panel.html` es un panel de demostración: edita precios, nombres, visibilidad y pedidos, pero guarda todo solo en el navegador donde se usa. No tiene clave ni servidor. Para publicar cambios del catálogo: "Descargar productos.js" y reemplazar el archivo.

Faltan datos de la tienda en `tienda.js`: `whatsapp`, `banco`, `linkPago` y `analytics` (ID `G-...`). `correoPrueba: false` oculta la vista previa del correo.

Hay tres versiones, según el plan: la tienda completa (raíz, Prime), `negocio/` (4 páginas, 20 productos y Webpay de prueba por producto, sin carrito) y `landing/` (una página). Comparten `estilo.css`, `tienda.js` y `comun.js`; las dos básicas suman `basico.css`. Los 20 productos de Negocio se eligen en `TF.NEGOCIO`.

Pruebas: `node --test tienda.test.js`
