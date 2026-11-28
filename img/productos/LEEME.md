# Fotos de productos

Coloque aquí las fotos reales de los productos (de preferencia cuadradas, fondo blanco, 400 × 400 px, formato `.jpg` o `.webp`).

1. Nombre el archivo con el código del producto: `P01.jpg` (Arroz Extra Costeño), `P02.jpg` (Aceite Primor), etc.
2. Regístrelo en `js/data.js`, en el objeto `photos`:

```js
const photos = {
  P01: 'img/productos/P01.jpg',
  P02: 'img/productos/P02.jpg',
};
```

Mientras un producto no tenga foto, la tienda muestra su ilustración. Use imágenes propias, del proveedor o con licencia libre (por ejemplo, Open Food Facts, CC BY-SA, citando la fuente).
