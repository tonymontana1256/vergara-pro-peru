# Vergara Intelligent Logistics

Plataforma digital integrada para la gestión inteligente de **pedidos, inventarios y distribución** de **Distribuidora Vergara S.A.C.** (Puente Piedra, Lima).
Proyecto del curso *Innovación y Transformación Digital (37104)*.

**Página publicada:** https://tonymontana1256.github.io/vergara-pro-peru/
**Repositorio:** https://github.com/tonymontana1256/vergara-pro-peru

Prototipo funcional hecho con **HTML, CSS y JavaScript puro**: no necesita instalar dependencias ni servidor, y guarda los datos en el navegador.
Incluye **6 algoritmos de inteligencia artificial programados desde cero**, que se ejecutan en el navegador.

## Cómo ejecutarlo

**Opción 1: Visual Studio Code**
1. Abra la carpeta del proyecto en Visual Studio Code.
2. Instale la extensión **Live Server**.
3. Haga clic derecho sobre `index.html` y elija **Open with Live Server**.

**Opción 2:** abra `index.html` directamente en el navegador (doble clic).

**Opción 3 (con Node.js):** `npm start` y luego abra http://localhost:3000

## Tienda en línea

La página abre en la **Tienda Vergara**, con el estilo de las grandes tiendas en línea y la identidad de Vergara:

- Catálogo con **marcas** (Costeño, Primor, Gloria, Don Vittorio, Inca Kola…) y **precio por kg / L / unidad**, como en los catálogos de supermercado. Las fotos reales se agregan en `img/productos/` (ver `img/productos/LEEME.md`); mientras tanto se muestra la ilustración de cada producto.

- Cabecera con buscador por categoría, "Entregar en" (la bodega del cliente), cuenta y rol, pedidos y carrito.
- Inicio con portada, "Comprar de nuevo", "Lo más vendido en Lima Norte" y **"Recomendado para tu bodega"** (IA).
- Tarjetas con ilustración del producto, precio, "Más de N comprados el mes pasado" (ventas reales del histórico), fecha de entrega y stock visible.
- Detalle del producto con caja de compra, "Comprar ahora", compra por volumen (+6, +12, +24) y **"Comprados juntos habitualmente"** (IA).
- Carrito → revisión → confirmación, y **Mis pedidos** con seguimiento, foto de entrega y "Volver a comprar".
- Se puede explorar como invitado; para confirmar un pedido hay que identificarse como Cliente o Ventas.

## Flujo de demostración

1. **Cliente** (`losolivos@bodega.pe`) o **Ventas** (eligiendo la bodega en "Comprando para"): busque productos, agréguelos al carrito y confirme el pedido. El stock baja, el cliente recibe una notificación y la IA asigna un nivel de riesgo. Luego pruebe **Rastrear pedido** y **Ver factura**.
2. **Almacén**: revise las alertas de reorden, pulse **Generar reposición (EOQ)**, registre movimientos por código de barras y marque el pedido como preparado en **Picking**.
3. **Repartidor**: revise la ruta optimizada en el mapa, escriba quién recibe, firme en el recuadro, tome la foto y confirme la entrega.
4. **Gerencia**: revise los 6 indicadores, la demanda proyectada y la pantalla **Inteligencia artificial**.
5. **Cliente**: revise **Mis pedidos** (con la foto de entrega) y pregunte al asistente: "¿Hay arroz?" o "Estado de mi pedido".

El botón **Reiniciar demostración** (en el acceso o en el dashboard) restaura los datos iniciales.

## Cuentas registradas y seguridad

| Cuenta | Contraseña | Perfil | Puede ver y hacer |
|---|---|---|---|
| `gerencia@vergara.pe` | `Gerencia#2026` | Gerencia | Dashboard, IA, ventas con Excel y márgenes, almacén y reparto (solo lectura), **crear cuentas de personal y asignar permisos** |
| `jefe.ventas@vergara.pe` | `JefeVentas#2026` | Jefe de ventas | Tienda, pedidos de clientes, panel de ventas, **Excel**, costos y márgenes, facturas, rastreo |
| `ventas@vergara.pe` | `Ventas#2026` | Vendedor | Tienda, pedidos de clientes, panel de ventas, facturas y rastreo (sin Excel ni márgenes) |
| `ventas2@vergara.pe` | `Ventas#2026` | Vendedor (personalizado) | Igual que vendedor, pero Gerencia le quitó facturas y rastreo |
| `almacen@vergara.pe` | `Almacen#2026` | Almacenero | Inventario, código de barras, picking y reposición EOQ |
| `reparto@vergara.pe` | `Reparto#2026` | Repartidor | Ruta del día, Google Maps, compartir GPS y confirmar entregas |
| `losolivos@bodega.pe` (y 17 bodegas más) | `Bodega#2026` | Cliente | Tienda, sus pedidos, rastreo, sus facturas y asistente |

**Seguridad del inicio de sesión**

- Contraseñas guardadas solo como **hash SHA-256 con sal y 1000 iteraciones** (nunca en texto plano).
- Mensaje genérico ante error ("Usuario o contraseña incorrectos") para no revelar qué cuentas existen.
- **Bloqueo de la cuenta por 2 minutos tras 5 intentos fallidos**, con cuenta regresiva.
- **Cierre automático de la sesión tras 15 minutos sin actividad.**
- Política de contraseñas (8+ caracteres, mayúscula, minúscula y número) y **cambio obligatorio de la contraseña temporal** en el primer ingreso.
- **Bitácora de accesos**: ingresos, intentos fallidos, bloqueos, accesos denegados, cambios de permisos y descargas de Excel.
- Control de acceso por **permisos de cada cuenta** (no solo por rol): en las pantallas, en cada pedido o factura (un cliente solo ve los suyos) y en los servicios (por ejemplo, la reposición EOQ se rechaza sin permiso).

**Gerencia administra al personal** (pantalla *Usuarios y permisos*): crea cuentas de vendedores, jefes de ventas, almaceneros, repartidores y gerentes con contraseña temporal; marca o desmarca permisos de cada persona; desactiva, desbloquea o restablece contraseñas; ve la matriz de permisos por perfil y la bitácora. **No puede crear ni modificar cuentas de clientes.**

> En el prototipo la seguridad corre en el navegador. En producción la validación se hace en el servidor (API REST con JWT), como indica el informe.

## Rastreo con Google Maps, Excel y factura

- **Rastrear pedido**: mapa de Google Maps con el camino del repartidor a la bodega, hora estimada de llegada, número de parada y paradas antes de la suya. Si el repartidor pulsa **"Compartir mi ubicación (GPS)"**, el mapa usa su ubicación real del celular.
- **Distribución**: navegación con Google Maps a la siguiente parada y botón para abrir la **ruta completa** (orden A*) en la app de Google Maps.
- **Excel de ventas (.xlsx real)**: 4 hojas (*Resumen, Pedidos, Detalle, Por producto*) con formato de moneda, encabezados fijos, filtros, **fórmulas** (IGV, totales, % de ventas, cobertura) y, solo para cuentas con permiso, **costos y márgenes**. Respeta el filtro del panel. Generado sin librerías; se verificaron sus 162 fórmulas en LibreOffice.
- **Factura electrónica** (representación impresa): serie F001, IGV 18 %, valor y precio unitario, **monto en letras** y botón *Imprimir o guardar PDF*. Documento de demostración, sin valor tributario (RUC ficticios).

## Reglas de negocio implementadas

- **Validación de stock:** no se confirma un pedido que supere el stock; el inventario se descuenta al confirmar. Si un producto está agotado, se sugiere una alternativa de la misma categoría.
- **Reposición:** alerta al llegar al punto de reorden; la cantidad se calcula con **EOQ = √(2·D·S / H)**. D es la demanda anual proyectada por la IA, S = S/ 30 por pedido y H = 25 % del costo unitario al año.
- **Predicción de demanda:** regresión lineal sobre 52 semanas de ventas; cada venta nueva reentrena el modelo.
- **Ruta de reparto:** A* (óptima) comparada con vecino más cercano.
- **Notificaciones:** al confirmar, preparar y entregar el pedido.
- **Confirmación de entrega:** requiere el nombre de quien recibe, la **firma digital** (trazada en pantalla) y la **foto de entrega** (cámara del celular).

## Inteligencia artificial

| Algoritmo | Uso en el negocio | Resultado con los datos de demostración* |
|---|---|---|
| Regresión lineal (gradiente descendente) | Demanda a 30 días → EOQ y cobertura | R² entre 0.01 y 0.60 según el producto (Arroz 0.59, Avena 0.60) |
| A* con heurística de árbol de expansión mínima + Haversine | Ruta de reparto más corta | 8 paradas: **34.18 km vs 40.56 km** con vecino más cercano (**15.7 %** de ahorro), ~5 ms |
| K-Means (k-means++) | Segmentos: VIP, Recurrentes, Ocasionales, En riesgo | Silueta **0.61** · 18 clientes (4 / 4 / 6 / 4) |
| DBSCAN | Pedidos atípicos (fraude o error de digitación) | 5 atípicos entre 296 pedidos recientes |
| Árbol de decisión (CART, Gini) | Riesgo del pedido: Bajo / Medio / Alto | **87.6 %** de precisión (validación cruzada de 5 particiones, 3 clases, 964 pedidos) |
| SVM lineal y KNN (k = 5) | Comparación con el árbol (tarea binaria: ¿requiere revisión?) | Árbol 90.8 % · KNN 87.1 % · SVM 78.4 % (referencia sin modelo: 52.8 %) |

\* Los modelos se entrenan con un histórico simulado de 12 meses (964 pedidos de 18 bodegas de Lima Norte), generado con semilla fija. Las cifras se calculan en vivo en la pantalla **Inteligencia artificial**. Pueden variar ligeramente según la fecha (la estacionalidad usa el calendario real) y cambian a medida que se registran pedidos.

> **Nota para el informe:** la sección 7.3 del avance menciona otras cifras (A* 14.0 % con 27.47 vs 31.96 km, R² 0.52–0.87, silueta 0.65, árbol 70 %, SVM/KNN 100 %). Conviene actualizarlas con los valores de la tabla anterior, que son los que muestra el prototipo.

## Mejoras de la validación con usuarios (sección 6.7)

| Observación | Implementación |
|---|---|
| Visualización más clara del stock | Barra de stock con marca del punto de reorden, unidades visibles y etiquetas con ícono (Disponible / Stock bajo / Agotado) |
| Búsqueda de productos más rápida | Búsqueda instantánea sin tildes y filtros rápidos por categoría y disponibilidad |
| Formularios con solo lo relevante | Agregar al carrito con un clic y compra por volumen; el cliente elige su bodega una sola vez; el escaneo pide solo código y cantidad |
| Reorganización de menús | Cabecera tipo tienda en línea con buscador y menú por rol; pestañas Inventario / Picking / Historial en el almacén |
| Indicadores visuales de estado | Seguimiento del pedido por pasos, etiquetas de estado y de riesgo con ícono, contadores en el menú |

## Estructura del proyecto (4 capas)

```
index.html              Estructura de la página y carga de los scripts
tests.html              Pruebas unitarias en el navegador
css/                    base.css (colores, modo claro/oscuro) · layout.css · components.css · store.css (tienda)
js/ml/                  Capa de Machine Learning: regression, astar, kmeans, dbscan, decisionTree, svm, knn, utils
js/data.js              Capa de Datos: productos, clientes, roles, parámetros e histórico de 12 meses
js/state.js             Estado de la aplicación (se guarda en el navegador)
js/services/            Capa de Servicios: seguridad (cuentas, permisos, SHA-256), inventario, pedidos,
                        carrito y catálogo, rutas, rastreo (Google Maps y GPS), predicción, analítica,
                        reportes (Excel .xlsx y factura), chatbot, notificaciones y almacenamiento
js/views/               Capa de Vistas: acceso, tienda, producto, carrito, pedidos, rastreo, factura,
                        mi cuenta, usuarios y permisos, asistente, ventas, almacén, distribución,
                        dashboard e IA
js/ui.js                Formato, íconos, mensajes y gráficos SVG
js/main.js              Menú por rol, control de acceso y renderizado
tests/                  Casos de prueba y ejecutor para Node
```

## Pruebas

- **Navegador:** abra `tests.html` (también hay un acceso desde la pantalla *Inteligencia artificial*).
- **Terminal:** `npm test`. Se ejecutan **53 pruebas** de los 6 algoritmos y de las reglas de negocio.
- **Integración continua:** GitHub Actions ejecuta las pruebas en cada `push` y, si pasan, publica la página (`.github/workflows/tests.yml`).

## Publicación en GitHub Pages

La página se publica gratis con **GitHub Pages** en https://tonymontana1256.github.io/vergara-pro-peru/

- Cada `push` a la rama principal ejecuta las pruebas en GitHub Actions; si pasan, el código se copia a la rama `gh-pages` y GitHub publica la nueva versión en uno o dos minutos.
- El archivo `.nojekyll` indica a GitHub que publique los archivos tal cual, sin procesarlos.
- Configuración (ya hecha): *Settings → Pages → Source: Deploy from a branch → `gh-pages` / (root)*.

## Componentes reales y simulados

| Componente | En el prototipo | En la solución final |
|---|---|---|
| Predicción de demanda | Regresión lineal (gradiente descendente) | Prophet o ARIMA |
| Optimización de rutas | A* exacto con distancias Haversine | Google OR-Tools con GPS real y ventanas horarias |
| Chatbot | Intención por palabras clave | Procesamiento de lenguaje natural vía WhatsApp |
| Notificaciones | Mensajes en pantalla | Correo electrónico y WhatsApp |
| Foto y firma de entrega | Cámara del celular y firma en pantalla (se guardan en el navegador) | Almacenamiento en AWS S3 |
| Datos y seguridad | Cuentas con contraseña cifrada, permisos por cuenta y bitácora en el navegador | PostgreSQL, API REST con JWT y autenticación en el servidor |
| Rastreo | Google Maps incrustado y GPS del celular del repartidor | GPS continuo del vehículo y API de Google Maps con clave |

---
Equipo: Espinoza Cuadros, Rodrigo Diego · Pacheco Farfan, Moris Antony · Saldaña León, Flavio Miguel · Santa Cruz Almeyda, José Leonardo — Lima, Perú, 2026.
