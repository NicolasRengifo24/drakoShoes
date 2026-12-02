# Spec â€” 001 CatÃ¡logo de productos Drako

- **Estado:** Hito 8 completado y verificado (2026-11-26). Hitos 0–3, 3.1 (colores y marcas), 3.2 (visibilidad de tallas y CTA opcional) y 5 (landing con hero por frames) completados el 2026-11-22; Hito 6 (sin marcas públicas y categorías por género/estilo) completado el 2026-11-25; Hito 7 (dashboard integrado de productos) completado el 2026-11-26. Hito 4 sigue en pausa.
- **Fecha:** 2026-11-20; ampliaciones: Hito 3.1, Hito 3.2 y Hito 5 (2026-11-22); Hito 6 (2026-11-25); Hito 7 (2026-11-26).
- **Fuente:** decisiones aprobadas por el usuario. No se introducen requisitos nuevos sin aprobaciÃ³n.

## Contexto

El repositorio es una plantilla React + Django REST Framework con `backend/` (Django `6.1.3`, DRF `3.18.3`, SQLite, `DEBUG=True`) y `frontend/` (React `19.3.1`, Vite `8.3.8` segÃºn lockfile, TypeScript, sin script `test`). El objetivo es convertirla en el catÃ¡logo de zapatillas Drako, vacÃ­o al inicio, con administraciÃ³n en React y contacto comercial por WhatsApp, sin pasarela de pago.

## Objetivos

1. Publicar un catÃ¡logo vacÃ­o pero funcional, con estados vacÃ­os desde el dÃ­a 1.
2. Modelar productos con precio propio, categorÃ­a, talla como texto, color y visibilidad de tallas, sin stock ni estado de agotado.
3. Permitir que un administrador gestione el catÃ¡logo desde React con sesiones HttpOnly + CSRF.
4. Servir imÃ¡genes subidas al servidor desde Cloudflare R2 con dominio propio.
5. Dejar la base preparada para PostgreSQL y despliegue en Cloudflare/VPS.
6. Ofrecer un CTA de WhatsApp siempre disponible, con mensaje por producto y color y talla opcional.

## Alcance

- Modelo de datos de catÃ¡logo: `TipoProducto` (FK), `CategorÃ­a`, `Producto` (precio por producto en COP), talla como texto escalable por producto, color y visibilidad de tallas; sin stock ni estado `Disponible`/`Agotado` (Hito 3.2).
- API DRF: lectura pÃºblica del catÃ¡logo y operaciones de escritura autenticadas para el panel React.
- Frontend de catÃ¡logo: listado, detalle, filtros bÃ¡sicos por categorÃ­a/talla/color, estados vacÃ­os/carga/error y CTA WhatsApp.
- Panel administrativo React genÃ©rico para altas, ediciÃ³n y bajas del catÃ¡logo y carga de imÃ¡genes.
- Hito 3.1: colores canÃ³nicos, marcas con logo, filtros pÃºblicos, catÃ¡logos auxiliares del admin e importaciÃ³n idempotente de los logos locales.
- Hito 3.2: eliminaciÃ³n de stock/disponible, multi-check de tallas estÃ¡ndar en alta/ediciÃ³n, visibilidad de tallas como Ãºnico significado de `activo` y CTA de WhatsApp con talla opcional.
- Hito 6: `Marca` queda como procedencia interna del panel; se retira toda exposiciÃ³n pÃºblica de marcas y se sustituye el carrusel por categorÃ­as de gÃ©nero y estilo con `estilo` `CASUAL`/`DEPORTIVO`.
- Hito 7: el alta/ediciÃ³n de productos se integra en una sola vista Â«ProductosÂ» con secciones visibles Datos, CategorÃ­as, Tallas e ImÃ¡genes en un Ãºnico `<form>`; Â«Todas las tallasÂ» aplica solo CO 36â€“45 y la publicaciÃ³n es una acciÃ³n explÃ­cita.
- ConfiguraciÃ³n de PostgreSQL, almacenamiento R2, CORS/CSRF entre subdominios y hardening de seguridad.
- Hero animado implementado en Hito 5 con **pÃ³ster + 48 frames WebP ligados al scroll**; el MP4 se conserva como fuente, pero la UI no usa `<video>`. QuedÃ³ fuera del catÃ¡logo inicial.

## Fuera de alcance

- Pasarela de pago, carrito o checkout.
- Seed de productos o datos de ejemplo.
- EAV o modelado genÃ©rico de atributos; solo `TipoProducto` como FK.
- InstalaciÃ³n de dependencias, cambios de `settings.py`/`urls.py`/`App.tsx`, migraciones o ejecuciÃ³n de tests/build en Hito 0.
- NÃºmero de WhatsApp real (no proporcionado).
- Hero animado en Hito 2.
- Cambios de arquitectura, esquema, permisos o alcance no aprobados explÃ­citamente.

## Trazabilidad de decisiones aprobadas

| # | DecisiÃ³n aprobada | Reflejo en la spec |
| --- | --- | --- |
| 1 | PostgreSQL desde el inicio; `psycopg[binary]` pendiente de aprobaciÃ³n en Hito 1 | RNF-06, RF-10, plan Hito 1 |
| 2 | Panel admin React genÃ©rico, mejorable despuÃ©s | RF-08, CA-06 |
| 3 | ImÃ¡genes al servidor; R2 + dominio propio; `Pillow`, `django-storages[s3]`, `boto3` pendientes en Hito 1 | RF-06, RNF-06, plan Hito 1 |
| 4 | Hero en Hito 5: el MP4 de 4.294.387 bytes superÃ³ el umbral; el usuario aprobÃ³ el fallback a pÃ³ster + frames WebP con scrub de scroll, â‰¤ 1.5 MB. Supersede el uso de `<video>` en la UI y la tÃ©cnica de frames sujeta a prototipo/A/B | RF-09, RNF-04, CA-08, plan Hito 5 |
| 5 | CTA WhatsApp con producto + color y talla opcional; nÃºmero real en `VITE_WHATSAPP_NUMBER` (Hito 3.2 ajusta el copy de CA-04) | RF-07, RF-20, CA-04, CA-19 |
| 6 | **Supersedida en Hito 3.2:** se eliminan `stock` y `disponible`; `activo` = mostrar/ocultar talla; sin backfill | RF-05, RF-18, RF-19, CA-03, CA-18 |
| 7 | Paleta hex aprobada y nota de contraste | RNF-03, CA-07 |
| 8 | CategorÃ­as Hombre/Mujer/Unisex; talla texto con escala por producto y opciÃ³n US | RF-03, RF-04 |
| 9 | Hostinger (registrador) + Cloudflare DNS/CDN/WAF + Vite estÃ¡tico + Django/DRF en VPS + PostgreSQL + R2; auth sesiones HttpOnly/CSRF entre subdominios | RF-10, RF-11, RNF-06 |
| 10 | CatÃ¡logo vacÃ­o, sin seed; estados vacÃ­os desde el dÃ­a 1 | RF-01, CA-01 |
| 11 | Precio por Producto en COP (referencia $85.000, algunas mÃ¡s caras); sin pasarela | RF-02, fuera de alcance |
| 12 | Extensibilidad vÃ­a `TipoProducto` FK, sin EAV | RF-03, fuera de alcance |
| 13 | Hito 3.2: multi-check CO 36â€“45 / US 6â€“12 sin botÃ³n â€œtodasâ€, desmarcar = ocultar (nunca borrar), tallas â€œOtraâ€ fuera del multi-check, errores parciales por talla y conservaciÃ³n del producto manual sin backfill | RF-18, RF-19, CA-18, plan Hito 3.2 |
| 14 | **Hito 6 (vigente):** no se exponen marcas de terceros en API ni UI pÃºblica; `Marca`/`marca_slug`/`logo` son solo procedencia interna del panel. CategorÃ­as pÃºblicas = Hombre/Mujer/Unisex (`genero`) + Casual/Deportivo (`estilo`). SVG de origen movidos a ruta no servida; fotos y archivos existentes conservados; producto manual renombrado sin marca visible | RF-09, RF-13, RF-14, RF-16, RF-20, RNF-03, CA-08, CA-11, CA-12, CA-13, CA-14, CA-15, CA-18, Hitos 3.1/3.2/5 |
| 15 | **Hito 7 (vigente):** alta manual en un Ãºnico formulario integrado; procedencia interna sin preselecciÃ³n; Â«Todas las tallasÂ» solo CO; US/Otra conservados; publicaciÃ³n explÃ­cita; borrador en memoria; sin backend, migraciones ni contrato HTTP nuevo | RF-21, RF-22, RF-23, RNF-09, CA-21, CA-22, CA-23, Hito 3.2 |
| 16 | **Hito 8 (vigente):** panel admin 100% centralizado en Productos/Tipos; sin campos procedencia/slug en UI/payload; backend autoasigna marca interna determinística existente y autogenera slug único; rutas legacy redirigen a Productos; logo real Drako en login/cabecera. Sin migración, sin crear marca, sin cambio de contrato público | RF-24, RF-25, RF-26, CA-24, CA-25, CA-26, Hito 7 |

### Supersedencia vigente del Hito 6

- **RF-09 / CA-08 / Hito 5:** se elimina el carrusel `#marcas`, el contador de marcas, el enlace â€œMarcasâ€ y el bloque de logos en la landing. El orden es hero â†’ â€œExplora Drakoâ€ â†’ categorÃ­as (gÃ©nero + estilo) â†’ destacados â†’ `#catalogo`.
- **RF-13 / CA-11 / CA-12:** `Marca` y `/api/admin/marcas/` se conservan como dato interno del panel, ahora etiquetado â€œProcedencia (interno)â€. `/api/marcas/` queda retirado (404); el CRUD admin sigue protegido por `IsAdminUser`.
- **RF-14 / CA-13 / CA-14:** el contrato pÃºblico ya no incluye `marca`, `marca_slug` ni `marca_logo`; no hay filtro `marca=` ni selector de marca. Se aÃ±aden `estilo` en productos y el filtro validado `estilo=CASUAL|DEPORTIVO`, reflejado en chips removibles.
- **RF-16 / CA-15 / Hito 3.1:** los 7 SVG de origen salen de `frontend/public/marcas/` y pasan a `backend/catalog/recursos/marcas/`, fuera de staticfiles; `importar_marcas` sigue siendo idempotente y mantiene las copias internas en `media/catalog/marcas/`.
- **RF-20 / CA-18 / Hito 3.2:** el producto manual `Adidas adizero` (`slug=zapatilla`) se renombra a `Zapatilla urbana canela` conservando slug, precio, tallas, imagen y marca real solo interna. No se borra ni se reseed; sin backfill.
- **RNF-03:** se podan los estilos de logos de marca y se reutilizan tokens actuales para chips de gÃ©nero/estilo y la etiqueta de estilo en tarjeta/detalle; contraste â‰¥ 4.5:1 inferido de tokens, sin inspecciÃ³n visual en navegador.

### Supersedencia vigente del Hito 7

- **RF-18 y RF-12 (parcial):** el flujo separado de pestaÃ±as Â«TallasÂ»/Â«ImÃ¡genesÂ» y la selecciÃ³n posterior Â«Tras guardar un producto queda seleccionado para imÃ¡genes/tallasÂ» se reexpresan como secciones embebidas en el formulario Ãºnico. El multi-check conserva CO+US en ediciÃ³n, pero el alta ofrece solo CO 36â€“45; Â«OtraÂ» y US legacy siguen gestionÃ¡ndose en los paneles de rescate.
- **RF-19 y CA-18:** siguen vigentes. La sincronizaciÃ³n es talla por talla, idempotente GET + POST/PATCH, con errores parciales y reintento; no se crea un producto duplicado al reintentar.
- **RF-17 y CA-19/CA-20:** siguen vigentes para filtros pÃºblicos y compatibilidad: `TALLAS_US`, `tallasPorEscala`, `esTallaCatalogo` y `OTRA_TALLA` no se eliminan. CA-19/CA-20 se reexpresan en CA-22/CA-23 para el dashboard.
- **Sin cambio de esquema ni contrato:** no se tocan modelos, migraciones, serializers ni `views.py`; `talla=` sigue conservando CO+US y la API pÃºblica sigue sin claves de marca.

### Supersedencia vigente del Hito 8

- **RF-21/CA-21 (parcial):** la navegación principal queda solo en Productos y Tipos de producto; se retira la UI de Procedencia/Marcas y se eliminan wrappers/pantallas propias de Variantes/Imágenes/Marcas. Las rutas legacy `/admin-react/variantes|imagenes|marcas` redirigen a `/admin-react/productos` con `replaceState`.
- **RF-23 (flujo):** el guardado compuesto sigue vigente, pero `ProductoEditor` ya no expone procedencia ni slug. El backend autogenera slug desde nombre y autoasigna marca interna determinística existente (`Marca.objects.order_by('id').first()`); no se crea marca nueva ni se usa Drako como marca.
- **CA-21:** se elimina el acceso de rescate por UI y los textos Volver a Productos, Abrir panel avanzado y acceso de rescate. `PanelVariantes` y `PanelImagenes` se conservan embebidos en Productos.
- **RNF-03/UI admin:** login y cabecera usan el logo real `/logo-drako.jpeg` con el patrón `.brand__logo`, wordmark visible `DRAKO SHOES` y una sola aparición por vista; sin filtros invert.
- **Sin cambio de esquema/contrato público:** no se tocan modelos, migraciones, `views.py` público, `urls.py` Django ni el contrato público `/api/products/`; `/api/admin/marcas/` sigue protegido en backend sin UI.

## Requisitos funcionales

- **RF-01.** El catÃ¡logo se entrega sin productos. Las vistas de listado y detalle muestran estados vacÃ­os claros y accesibles.
- **RF-02.** Cada Producto tiene su propio precio en COP. No existe precio global obligatorio; `$85.000` es solo referencia comercial.
- **RF-03.** Las categorÃ­as son Hombre, Mujer y Unisex. Los productos se asocian a un `TipoProducto` por FK, permitiendo nuevos tipos sin EAV.
- **RF-04.** La talla se almacena como texto y su escala se define por producto (ej. colombianas `37`, `40`, â€¦ y opciÃ³n US).
- **RF-05 (supersedida por Hito 3.2).** Ya no existen `stock`, `disponible` ni el par `Disponible` / `Agotado` en modelo, migraciÃ³n, serializers, admin ni UI. `VarianteTalla.activo` significa Ãºnicamente mostrar/ocultar una talla. El detalle pÃºblico sigue devolviendo solo tallas activas, sin estado.
- **RF-06.** Las imÃ¡genes se suben al servidor y se sirven desde R2 con dominio propio. La validaciÃ³n de imagen se implementa en el backend.
- **RF-07.** El CTA de WhatsApp estÃ¡ siempre habilitado y usa `VITE_WHATSAPP_NUMBER`. El mensaje incluye producto y color; si se seleccionÃ³ una talla la incluye, y si no, consulta la disponibilidad general del producto.
- **RF-08.** El panel React permite gestionar catÃ¡logo de forma genÃ©rica (CRUD de productos y catÃ¡logos auxiliares) con sesiones HttpOnly y CSRF entre subdominios.
- **RF-09.** El hero del Hito 5 usa un pÃ³ster fijo y 48 frames WebP ligados al progreso de scroll (`rAF` + `scroll` pasivo), con parallax acotado a 16 px mÃ³vil / 40 px desktop. No hay `<video>`, audio, controles ni botÃ³n de pausa: el MP4 queda solo como fuente de los frames. Con `prefers-reduced-motion` se muestra el pÃ³ster estÃ¡tico, sin reveals ni parallax. La UI respeta el orden hero â†’ â€œExplora Drakoâ€ â†’ categorÃ­as â†’ marcas (supersedida por Hito 6) â†’ destacados â†’ `#catalogo`; CTA y chips bajan al catÃ¡logo, el contador de marcas (supersedida por Hito 6) es el real y los destacados son productos reales u ocultos si no hay datos.
- **RF-10.** El backend usa PostgreSQL desde el inicio de la implementaciÃ³n y expone la API DRF prevista.
- **RF-11.** El despliegue sigue el esquema aprobado: Hostinger como registrador, Cloudflare DNS/CDN/WAF, frontend estÃ¡tico en Cloudflare, Django/DRF en VPS, PostgreSQL y R2 con dominio propio.
- **RF-12 (parcialmente supersedida por Hito 7).** El panel admin muestra un estado vacÃ­o accionable cuando no hay tipos de producto, con acceso directo a la pestaÃ±a Tipos; la acciÃ³n de guardar imagen principal es explÃ­cita; la alta de tallas admite CO, US y â€œotra tallaâ€ con campo libre validado; tras guardar un producto queda seleccionado para imÃ¡genes/tallas (el flujo separado se reemplaza por RF-21).
- **RF-13.** El panel admin gestiona marcas (alta, ediciÃ³n y baja de nombre, slug y logo) en una pestaÃ±a propia, con las mismas sesiÃ³n HttpOnly y CSRF del resto de `/api/admin/`.
- **RF-14.** `Producto` se asocia a `Marca` por FK. La API pÃºblica mantiene `marca` como string con el nombre y aÃ±ade `marca_slug` y `marca_logo` (URL o `null`) (supersedida por Hito 6). La escritura admin usa `marca_slug`.
- **RF-15.** Los colores canÃ³nicos son `Negro`, `Morado`, `Canela`, `Beige`, `Blanco`, `Rosa` y `Teal`. `color_nombre` y `color_secundario` usan ese conjunto; el secundario es opcional y distinto del principal. No se persiste ni se envÃ­a `color_hex`: el hex solo se usa en el frontend para dibujar muestras. El filtro pÃºblico `color=` busca en principal y secundario.
- **RF-16.** Los logos SVG existentes en `frontend/public/marcas/` (supersedida por Hito 6) se importan a `Marca` mediante un comando de gestiÃ³n idempotente: Nike, Adidas, Under Armour, New Balance, ASICS, DC Shoes y Jordan. No se crea Drako como marca ni se siembran productos. El tipo `zapatillas` se crea con `get_or_create` y se unifican duplicados heredados.
- **RF-17.** Las listas de tallas CO 36â€“45 y US 6â€“12 son compartidas entre filtros y admin. El detalle permite seleccionar el color principal/secundario con un control accesible y muestra siempre el nombre del color, nunca su hex.
- **RF-18 (Hito 3.2, supersedida por Hito 7 en el flujo de alta).** El alta/ediciÃ³n de producto ofrece un multi-check accesible de CO 36â€“45 y US 6â€“12, sin botÃ³n â€œtodasâ€. Marcar una talla inexistente crea la variante con `activo=True`; marcar una existente oculta la activa (`activo=True`); desmarcar una de la lista estÃ¡ndar la oculta (`activo=False`), sin borrarla. Las tallas â€œOtraâ€ se gestionan solo en la pestaÃ±a individual â€œTallasâ€ (ahora: panel de rescate embebido).
- **RF-19 (Hito 3.2).** Los cambios de tallas se aplican talla por talla, sin atomicidad: si alguna falla se muestra un `role="alert"` con la talla fallida y se permite reintentar. La sincronizaciÃ³n consulta el estado actual para que el reintento sea idempotente.
- **RF-20 (Hito 3.2).** No se hace backfill de `stock>0` a `activo`: se conserva tal cual el producto manual de desarrollo (`Adidas adizero` (supersedida por Hito 6), slug `zapatilla`); no se reseed ni se borra.
- **RF-21 (Hito 7).** La vista Â«ProductosÂ» integra un Ãºnico `<form>` con secciones visibles Datos, CategorÃ­as (GÃ©nero + Estilo), Tallas e ImÃ¡genes, con una columna lateral de progreso en â‰¥1024px y una sola columna en mÃ³vil. Â«Procedencia (interno)Â» se etiqueta como dato interno, se ofrece con placeholder obligatorio y nunca se preselecciona silenciosamente.
- **RF-22 (Hito 7).** El alta de tallas usa un multi-check CO 36â€“45 con Â«Todas las tallasÂ» (`aria-pressed`, contador `n de 10`) que no modifica Â«OtraÂ» ni US legacy; sin opciÃ³n Â«NingunaÂ». En ediciÃ³n se precargan las activas y se conservan Â«OtraÂ»/US en paneles de rescate sin llevarlas al multi-check.
- **RF-23 (Hito 7).** Guardar es compuesto: producto â†’ variantes â†’ imÃ¡genes, con `idGuardado`, resultados por recurso y reintento de pasos pendientes sin duplicar producto ni imÃ¡genes ya creadas; el borrador vive solo en memoria de `AdminApp`. Un producto nuevo se crea con `activo=False` y solo la acciÃ³n explÃ­cita Â«Publicar / ActivarÂ» hace PATCH `activo=True`.

- **RF-24 (Hito 8).** El panel admin queda 100% centralizado en `Productos` y `Tipos de producto`. No hay UI ni navegación para Procedencia/Marcas, Variantes ni Imágenes como pantallas propias; `/admin-react/variantes|imagenes|marcas` redirigen a `/admin-react/productos` con `replaceState`.
- **RF-25 (Hito 8).** `ProductoAdminSerializer` oculta el control operativo de slug/marca en el payload de alta/edición: `marca_slug` es opcional; en alta autoasigna marca interna determinística existente (`Marca.objects.order_by('id').first()`), y si no hay marcas responde error de validación claro en `marca_slug`. El slug se autogenera desde `nombre` con `slugify` (fallback `producto`) y sufijo único `-2`, `-3`, ...; en update no se regenera si el producto ya tiene slug/no se envía.
- **RF-26 (Hito 8).** Login y cabecera del admin usan el logo real `/logo-drako.jpeg` con patrón `.brand__logo` y wordmark visible `DRAKO SHOES`, una sola aparición por vista. `/api/admin/marcas/` permanece protegido en backend sin UI pública/admin React; el contrato público `/api/products/` sigue sin claves de marca.

## Requisitos no funcionales

- **RNF-01.** Accesibilidad: contraste â‰¥ `4.5:1` para texto; navegaciÃ³n por teclado y estados vacÃ­os/error con texto significativo.
- **RNF-02.** Responsive: catÃ¡logo y admin utilizables en mÃ³vil y escritorio.
- **RNF-03.** Paleta exacta del logo: `#000000`, `#4B1C5C`, `#C5936E`, `#EBD7B7`, `#FFFFFF`, `#E97897`, `#3E696D`. Tema oscuro urbano en tienda y admin: `--bg #000000`, `--superficie #15081A`, `--texto #FFFFFF`, `--texto-suave #EBD7B7`, `--acento #4B1C5C` (solo relleno, nunca texto sobre negro), `--acento-2 #E97897` (glow/activo), `--borde #3E696D`, foco `#EBD7B7`, `color-scheme: dark`. Glow sutil con alpha `.25â€“.35`, sin animar blur; botones con gradiente morado, borde crema de 2 px y halo rosa, hover +1 px, disabled sin glow. El morado sobre negro tiene contraste bajo: usarlo como relleno con texto blanco/crema. Los logos SVG llevan pastilla crema/blanca (sin `invert` global) y el nombre siempre visible; el Ã¡rea de imagen de producto permanece clara.
- **RNF-04.** Los assets servidos del hero (pÃ³ster + frames) suman â‰¤ `1.5 MB`: medidos en **1.019.236 bytes** (48 archivos). `prefers-reduced-motion` deja el pÃ³ster fijo y todo visible. El MP4 fuente no se sirve en la UI, por lo que no aplica el riesgo WCAG 2.2.2 de movimiento automÃ¡tico con audio/controles.
- **RNF-05.** Seguridad: secretos fuera del repositorio, `DEBUG=False` en producciÃ³n, `ALLOWED_HOSTS` explÃ­cito, cookies `Secure`, CSRF y CORS restringidos a los subdominios aprobados.
- **RNF-06.** Sin instalaciÃ³n de dependencias en Hito 0. `psycopg[binary]`, `Pillow`, `django-storages[s3]` y `boto3` quedan registrados como pendientes de aprobaciÃ³n en Hito 1. `django-cors-headers`: se necesitarÃ¡ para CORS con credenciales; confirmar antes de instalar en el Hito 4. No estÃ¡ instalado y no fue listado explÃ­citamente en la aprobaciÃ³n; sigue pendiente de confirmaciÃ³n.
- **RNF-07.** Frontend sin script `test`: la validaciÃ³n disponible es `npm run lint` y `npm run build`; documentar la limitaciÃ³n en cada hito que aplique.
- **RNF-08.** Los datos y reglas autoritativas permanecen en Django/DRF; React solo presenta e interactÃºa.
- **RNF-09 (Hito 7).** El dashboard reutiliza tokens `.admin-*` y el tema oscuro/claro existente; fieldset/legend, foco visible de 3 px, objetivos tÃ¡ctiles â‰¥ 44px, `aria-live="polite"` y `role="status"`/`role="alert"`; con `prefers-reduced-motion` se desactivan glow/transform del editor. Sin wizard, colapsables por defecto ni trampas de foco.

## Criterios de aceptaciÃ³n

- **CA-01.** Sin productos cargados, el catÃ¡logo muestra estado vacÃ­o y no errores; no hay seed.
- **CA-02.** Un producto expone precio propio en COP, categorÃ­a vÃ¡lida, `TipoProducto`, talla como texto y color.
- **CA-03 (supersedida por Hito 3.2).** No aparecen `stock` ni `disponible` en el modelo, la migraciÃ³n nueva, los serializers pÃºblicos/admin, el admin Django, los tipos ni la UI. El detalle pÃºblico devuelve tallas activas con solo `id` y `talla`.
- **CA-04 (copy ajustado en Hito 3.2).** El enlace de WhatsApp estÃ¡ siempre habilitado, usa `VITE_WHATSAPP_NUMBER` y un mensaje codificado con producto y color; incluye la talla solo si se seleccionÃ³, y en caso contrario consulta la disponibilidad general. El nÃºmero real `573232826765` es configurable y no es secreto.
- **CA-05.** Las imÃ¡genes se suben por el admin y se sirven mediante R2 con dominio propio, sin guardarlas como archivos estÃ¡ticos del frontend.
- **CA-06.** El admin React permite gestionar el catÃ¡logo con sesiÃ³n HttpOnly y protecciÃ³n CSRF entre `admin.ejemplo.com` y `api.ejemplo.com` (dominios de ejemplo a sustituir).
- **CA-07.** La UI usa la paleta aprobada; los textos sobre morado/negro cumplen contraste â‰¥ `4.5:1` o se corrigen.
- **CA-08.** En Hito 5 el hero usa pÃ³ster + 48 frames WebP con scrub de scroll, respeta `prefers-reduced-motion` y no supera `1.5 MB` (medido: 1.019.236 bytes). No hay `<video>`, audio, controles ni botÃ³n de pausa. Un solo `h1` en `/`, CTA â€œVer catÃ¡logoâ€ y chips hacia `#catalogo`, contador real de marcas (supersedida por Hito 6) y destacados reales u ocultos. Tema oscuro y foco crema verificados por cÃ³digo; sin validaciÃ³n visual por falta de navegador/MCP.
- **CA-09.** En Hito 4, `DEBUG=False`, `SECRET_KEY` desde entorno, `ALLOWED_HOSTS` y cookies `Secure` estÃ¡n configurados; no hay secretos versionados.
- **CA-10.** Hito 0 no modifica cÃ³digo de aplicaciÃ³n, dependencias ni migraciones y no ejecuta comandos de build/test.
- **CA-11.** Sin tipos, el admin no muestra botones inexplicables y ofrece â€œIr a Tiposâ€; el alta de producto exige tipo y marca; la principal de imÃ¡genes se guarda con una acciÃ³n nombrada; â€œotra tallaâ€ valida texto no vacÃ­o de hasta 20 caracteres.
- **CA-12.** `/api/admin/marcas/` rechaza anÃ³nimo y no-staff (401/403) y permite CRUD a staff; el logo acepta SVG/PNG/WEBP/JPG/JPEG de hasta 2 MB y se rechazan otras extensiones.
- **CA-13.** Las respuestas pÃºblicas de producto incluyen `marca`, `marca_slug`, `marca_logo` (supersedida por Hito 6), `color_nombre` y `color_secundario`, y no incluyen `color_hex`. Los colores fuera del contrato y el secundario igual al principal son rechazados por la API admin.
- **CA-14.** La UI pÃºblica filtra por color y marca, refleja ambos en chips removibles (supersedida por Hito 6) y usa muestras visuales sin mostrar cÃ³digos hex.
- **CA-15.** `importar_marcas` crea/actualiza exactamente 7 marcas, es idempotente, no crea Drako ni productos, y tras `migrate` existe un Ãºnico tipo `zapatillas`.
- **CA-16.** La UI mantiene etiquetas, `fieldset`/`legend`, foco visible, objetivos tÃ¡ctiles â‰¥ 44px y adaptaciÃ³n responsive por CSS; no se afirma revisiÃ³n visual sin navegador.
- **CA-17.** Se ejecutan `test backend.catalog`, `manage.py check`, `makemigrations --check --dry-run catalog`, `npm run lint` y `npm run build` con resultado real registrado. No existe `npm test`.
- **CA-18 (Hito 3.2).** `0006_eliminar_stock_disponible` elimina el campo de stock y ajusta el verbose_name de `activo` a visibilidad, sin editar `0001`â€“`0005` ni hacer squash; no hay backfill y el producto manual sigue en la BD de desarrollo.
- **CA-19 (Hito 3.2).** Desmarcar una talla estÃ¡ndar existente la oculta (`activo=False`) sin borrarla: desaparece del detalle y del filtro `talla=`, pero continÃºa en la API admin. Marcarla de nuevo la muestra. Las tallas â€œOtraâ€ no se alteran.
- **CA-20 (Hito 3.2, reexpresada por CA-22/CA-23 en Hito 7).** El multi-check y el selector pÃºblico son accesibles (fieldset/legend, foco visible, objetivos â‰¥ 44px); el CTA nunca queda deshabilitado por falta de talla.
- **CA-21 (Hito 7).** La vista Â«ProductosÂ» contiene un solo `<form>` con Datos/CategorÃ­as/Tallas/ImÃ¡genes visibles; la navegaciÃ³n principal solo ofrece Productos, Procedencia y Tipos. Las rutas `/admin-react/variantes` e `/admin-react/imagenes` permanecen como rescate con Â«Volver a ProductosÂ»; el borrador se conserva al guardar y no se escribe en `sessionStorage`.
- **CA-22 (Hito 7).** Â«Todas las tallasÂ» marca exactamente 10 opciones CO, expone `aria-pressed` y contador; no altera Â«OtraÂ» ni US legacy. Guardar un producto nuevo lo deja inactivo; Â«Publicar / ActivarÂ» lo activa explÃ­citamente. No hay autoactivaciÃ³n por aÃ±adir tallas/imÃ¡genes.
- **CA-23 (Hito 7).** Un fallo parcial conserva el `File` y su `alt`, muestra `role="alert"` por recurso y permite reintentar sin crear un segundo producto ni resubir imÃ¡genes ya guardadas. `TALLAS_US` sigue siendo usado por `Filtros.tsx` y `talla=9 US` sigue filtrando.

- **CA-24 (Hito 8).** En `frontend/src/admin/` hay 0 coincidencias de Abrir panel avanzado, panel avanzado, acceso de rescate, Volver a Productos y Procedencia en UI activa. Nav principal solo `Productos`/`Tipos de producto`; no existe `AdminMarcas.tsx`; rutas legacy solo redirigen.
- **CA-25 (Hito 8).** POST admin de producto sin `slug`/`marca_slug` responde 201 con slug autogenerado y marca interna asignada; si no hay marcas internas, error claro en `marca_slug`. PATCH/update no regenera slug existente. `/api/admin/marcas/` anónimo responde 403 y GET público de productos no expone claves de marca.
- **CA-26 (Hito 8).** `/logo-drako.jpeg` aparece en `AdminLogin.tsx` y cabecera de `AdminApp.tsx`, con `alt=""`, dimensiones, carga eager/async y wordmark visible `DRAKO SHOES`; una sola aparición por vista. No se afirmó validación visual/responsive por falta de navegador.

## Supuestos y decisiones pendientes

- NÃºmero de WhatsApp real: definido (`573232826765`) y configurable en `VITE_WHATSAPP_NUMBER`.
- Modelo de color: resuelto en Hito 3.1 â€” `color_nombre` y `color_secundario` con choices canÃ³nicos; `color_hex` eliminado de BD/API y usado solo como muestra visual en el frontend.
- Dominios reales (`admin.ejemplo.com`, `api.ejemplo.com`), credenciales de VPS/R2/PostgreSQL y confirmaciÃ³n de `django-cors-headers` (se necesitarÃ¡ para CORS con credenciales; confirmar antes de instalar en el Hito 4; no instalado ni aprobado).
- Escala de tallas por producto y equivalencia US: a confirmar con el negocio.
- Hero: resuelto en Hito 5; el presupuesto del MP4 fue superado y el usuario aprobÃ³ el fallback a frames. Sin A/B ni prototipo aislado: aprobaciÃ³n directa de la rama alternativa.
- Ausencia de script `test` en frontend: no se reportarÃ¡n tests frontend como ejecutados.

## Riesgos

- Dependencias del Hito 1 ya aprobadas e instaladas; `django-cors-headers` sigue pendiente para CORS con credenciales en Hito 4.
- Configurar CORS entre subdominios sin paquete aprobado puede retrasar el admin React.
- `#4B1C5C` sobre `#000000` incumple contraste si se usa para texto.
- R2 con dominio propio depende de credenciales y DNS/CDN de Cloudflare.
- Migrar de SQLite a PostgreSQL puede introducir diferencias si se difiere demasiado.
- El presupuesto del hero quedÃ³ verificado, pero no hubo revisiÃ³n visual en navegador/MCP: el contraste AA y la legibilidad real de tablas/formularios del admin se infieren de tokens y reglas CSS, no de una inspecciÃ³n visual. El MP4 sigue en el repo como fuente y no se elimina para conservar el asset original.
- CatÃ¡logo vacÃ­o puede parecer incompleto; los estados vacÃ­os deben ser explÃ­citos y Ãºtiles.
- Hito 7: el dashboard se validÃ³ por lint/build, checks backend, tests y smoke HTTP, pero no hubo inspecciÃ³n visual en navegador/MCP; accesibilidad y responsive se infieren de `fieldset`/`legend`, roles ARIA, tokens CSS y media queries, no de una revisiÃ³n visual.


## Hito 9 — Tallas literales en el alta y visibilidad en el filtro público (2026-11-27)

> Alcance aprobado: añadir una talla mientras se crea el producto, que se añada al checkbox y sea seleccionable por «Todas las tallas», y que esa talla nueva sea visible en el filtro público. Sin modelos, migraciones, endpoint nuevo, catálogo global ni dependencias. El Hito 4 sigue en pausa. La codificación preexistente del Hito 8 no se repara en este hito: queda como tarea separada.

### Decisiones y supersedencias del Hito 9

- **RF-27 (nuevo).** El editor integrado de productos ofrece un único punto de alta de tallas literales: un mini-form debajo del grid en `SeccionTallas.tsx`. Normaliza con `trim` y colapso de espacios; rechaza vacío, más de 20 caracteres (espejo de `max_length=20`) y duplicado de CO, US o literal ya existente con comparación insensible a mayúsculas/espacios. Al añadirlo, la literal entra en `tallasDisponibles`, queda marcada, se anuncia con `role="status"` (`n de N`), recibe el foco en su checkbox y se persiste solo como `VarianteTalla` activa de ese producto. «Quitar talla X» antes de Guardar la elimina del borrador; desmarcarla solo la deja fuera de `tallas`. En edición, `formularioDesde` hidrata las literales activas no-CO y las marca de inmediato; US sigue excluida del checkbox y se gestiona solo en el panel heredado.
- **RF-17 (parcialmente supersedido).** `TALLAS_CO`/`TALLAS_US` siguen siendo la escala compartida de los filtros públicos y de `AdminVariantes.tsx`, pero el universo del multi-check del dashboard pasa a ser `tallasDisponibles = [...TALLAS_ALTA, ...tallasPersonalizadas]`; la constante `TALLAS_ALTA` no se muta.
- **RF-22 / CA-22 (parcialmente supersedidos).** «Todas las tallas» ya no marca solo 10 opciones CO: marca todas las opciones de `tallasDisponibles`, incluidas las literales del borrador, y el contador pasa a ser `n de N` con `N` dinámico. No altera «Otra» ni las tallas US heredadas, y sigue sin opción «Ninguna».
- **CA-23 (matizado).** `TALLAS_US` continúa en `Filtros.tsx` y en el panel heredado, y `talla=9 US` sigue filtrando. La sincronización por talla y el reintento idempotente ahora incluyen también las literales nuevas del borrador, sin crear un producto duplicado.
- **CA-24 / CA-25 (parcialmente supersedidos).** Solo se matiza la afirmación del Hito 8 de «sin cambio de contrato público»: `GET /api/products/` incorpora `tallas` (solo variantes activas, con `id`/`talla`) para alimentar el filtro. No se reintroducen `marca`, `marca_slug`, `marca_logo`, `stock` ni `disponible`; navegación, rutas legacy, auto-slug/marca interna, logo y permisos quedan intactos.
- **Sin cambios:** modelos, migraciones, `ProductoAdminSerializer`, `/api/admin/variantes/`, dependencias, `package.json` y la lógica de publicación (`activo`).

### Criterios de aceptación del Hito 9

- **CA-27 (nuevo).** Al añadir `39.5` se muestra marcada, anunciada y enfocada; «Todas las tallas» la selecciona; Guardar crea solo su `VarianteTalla` activa; `GET /api/products/` la expone en `tallas`; `?talla=39.5` devuelve `count=1`; desmarcarla la oculta del público sin borrar la variante; un duplicado exacto y una talla de 21 caracteres son rechazados por la API admin con 400. En edición aparece marcada desde el inicio. El selector público muestra «Otras tallas» con literales de todas las páginas activas y los deep-links con literales válidas sobreviven a `leerFiltros`. Se ejecutan lint/build, `check`, `makemigrations --check --dry-run catalog`, `test backend.catalog`, el smoke HTTP y los checks estáticos, con resultados reales registrados.

### Evidencia del Hito 9

- `cd frontend && npm run lint` → sin findings, EXIT 0.
- `cd frontend && npm run build` → `✓ 52 modules transformed.`, `✓ built in 3.43s`, EXIT 0.
- `.\venv\Scripts\python.exe manage.py check` → `System check identified no issues (0 silenced).`, EXIT 0.
- `.\venv\Scripts\python.exe manage.py makemigrations --check --dry-run catalog` → `No changes detected in app 'catalog'`, EXIT 0.
- `.\venv\Scripts\python.exe manage.py test backend.catalog` → `Ran 57 tests in 121.065s` / `OK`, EXIT 0.
- Smoke con `django.test.Client` sobre BD de prueba aislada: `SMOKE HITO 9 OK: alta admin con talla literal 39.5 -> variante activa; GET /api/products/ con tallas incluye 39.5; ?talla=39.5 count=1; desmarcar oculta sin borrar; duplicado exacto 400; >20 caracteres 400.`
- Check estático: `TALLAS_ALTA = TALLAS_CO` intacto; `marcarTodas` deriva de `tallasDisponiblesDesde`; `sincronizarTallas` usa `tallasDisponibles` antes de `TALLAS_ALTA`; `Filtros.tsx` solo lee constantes; 0 coincidencias de textos de rescate en `frontend/src/admin/`.
- Limitación: sin navegador/MCP, no hubo validación visual ni de responsive/contraste reales; no existe `npm test`.

## Hito A — Combinaciones de color como única fuente de verdad (completado el 2026-11-27)

> Bloque nuevo limpio (UTF-8/LF); no repara la codificación preexistente de hitos anteriores. Supersede RF-15/RF-17/CA-04/CA-13 y matiza RF-07/RF-03. Hito B queda intacto: no se modifica el selector público/WhatsApp ni `ProductoDetailPage.tsx`.

- RF-A1. `Producto` ya no persiste `color_nombre` ni `color_secundario`; el color se modela solo en `CombinacionColor` (`producto`, `nombre`, `es_principal`, `orden`). El nombre es texto libre validado: no vacío tras `trim`/colapsar espacios, máximo 60 caracteres, sin ampliar `ColorProducto.choices`.
- RF-A2. Debe existir exactamente una combinación principal por producto. La combinación principal determina `color_nombre` y la imagen de portada del producto. Se prohíben nombres duplicados por producto en comparación insensible a mayúsculas.
- RF-A3. `Imagen` pertenece opcionalmente a una combinación (`combinacion=null` solo para evidencia legacy). Cada combinación puede tener una sola imagen principal; el producto hereda como `imagen_principal` la imagen principal de su combinación principal.
- RF-A4. Backfill idempotente desde `color_nombre` únicamente; se ignoran/eliminan columnas antiguas (`color_secundario` no migra). Las imágenes previas se asocian a la combinación principal creada. La migración es irreversible en datos (`reverse_code=noop`).
- RF-A5. API pública: sin `color_secundario` ni alias legacy. `GET /api/products/` y `/api/products/{slug}/` exponen `color_nombre` e `imagen_principal` derivados de la combinación principal (`imagen_principal` es alias del producto, no campo de `combinaciones[]`). El listado devuelve `combinaciones[]` con `{id, nombre, es_principal}`; el detalle devuelve `combinaciones[]` con `{id, nombre, es_principal, imagenes[]}` (`imagenes[]` = `{id, url, texto_alternativo, orden, es_principal}`) y conserva además `imagenes[]` plano. `?color=` conserva los 7 nombres canónicos y filtra por `combinaciones_color__nombre__iexact` con `distinct()`.

- RF-A6. API admin: CRUD de `/api/admin/combinaciones/` (filtro `?producto=`), borrado bloqueado de la única principal, `combinaciones` embebidas en producto, `combinacion` en imagen y filtro `/api/admin/imagenes/?producto=&combinacion=`. Acceso con sesión HttpOnly + CSRF e `IsAdminUser`, sin cambios de autenticación.
- RF-A7. Panel React: sección de combinaciones con alta edición libre, selección de principal, orden, borrado con al menos una principal y carga de imágenes por combinación. El guardado compuesto sincroniza producto → combinaciones → tallas → imágenes (FormData con `combinacion`), conservando reintento y `activo=False` inicial.
- RF-A8. No se exige imagen por combinación para publicar; la lógica de publicación y el CTA de WhatsApp siguen iguales. Hito 4, dependencias y arquitectura de despliegue sin cambios.

- CA-A1. `manage.py migrate` aplica `catalog.0008_combinaciones_color... OK`; `makemigrations --check --dry-run catalog` no detecta cambios.
- CA-A2. `manage.py test backend.catalog` → `Ran 63 tests in 69.891s` / `OK`; cubre modelos, constraints, serialización pública, filtro por color, backfill y API admin autenticada.
- CA-A3. Smoke con Django Client: listado público 200 con `combinaciones` y sin `color_secundario`; `?color=blanco` → `count=0`; `/api/admin/combinaciones/` anónimo → 403; backfill de `zapatilla` → `[('Negro', True)]` con una imagen asociada.
- CA-A4. `npm run lint` y `npm run build` (`✓ built in 652ms`) EXIT 0. Sin navegador/MCP: no se validaron visualmente responsive, foco ni contraste; no existe `npm test`.

- **Decisiones registradas:** etiqueta libre con validación administrativa (ejemplos aprobados `Blanco/Azul`, `Negros`, `Verde/Amarillo`); se eliminan las columnas antiguas de la BD; `color_nombre` es derivado, nunca editable; la portada depende de la combinación principal; se reutilizan React/Django/DRF y los patrones de guardado existentes.

- **Corrección aplicada (intento 1, 2026-11-27):** `sincronizarCombinaciones()` envía primero las altas/promociones con `es_principal:true` y después los PATCH de democión; el serializer admin conserva su validación y sigue devolviendo 400 a la democión aislada. No se añade API ni se relaja la principal exacta. Regresión `test_cambio_principal_en_orden_del_editor_corregido` + smoke: `SMOKE HITO A CORRECCION OK: editor democion->promocion 400 (backend autoridad); lote corregido estados=[200, 200, 201]; principales=[6] (una; sin 400 en el lote).` Revalidación: `check`/`makemigrations --check --dry-run catalog` sin cambios; `test backend.catalog` → `Ran 64 tests in 135.947s` / `OK`; `npm run lint` sin findings; `npm run build` → `✓ built in 5.49s`. Sin MCP: no hubo validación visual; Hito B y Hito 4 intactos.

