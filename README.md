Página estática, sin dependencias. Se abre con doble clic en `index.html` o con `python -m http.server`.

- `productos.js`: catálogo. `precio: null` muestra "Consultar precio"; al poner un número, aparece el precio.
- `tienda.js`: datos de la tienda y lógica del carrito. Antes de publicar, completar en `TIENDA`: `whatsapp`, `linkPago` (Mercado Pago/Flow) y `banco`.

Pruebas: `node --test tienda.test.js`
