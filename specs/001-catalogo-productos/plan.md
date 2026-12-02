# Plan — 001 Catálogo de productos Drako

- **Fecha:** 2026-11-20.
- **Relación:** desarrolla la spec `specs/001-catalogo-productos/spec.md`.
- **Regla de flujo:** cerrar un hito, verificarlo y esperar aprobación explícita antes de iniciar el siguiente.

## Hito 0 — Documentación y formalización (este hito)

- **Alcance:** contextualizar el proyecto y fijar spec/plan/tasks con las decisiones aprobadas. Cero código de app, cero dependencias, cero migraciones, cero build/test.
- **Archivos/rutas:**
  - `docs/project-context.md` (reemplaza `PENDIENTE`).
  - `specs/001-catalogo-productos/spec.md`, `plan.md`, `tasks.md`.
  - `MEMORY.md`, `docs/history.md`.
- **Dependencias a aprobar:** ninguna.
- **Criterios de salida:** 6 archivos presentes y coherentes; convención `specs/001-catalogo-productos/` respetada; `settings.py`, `urls.py`, `package.json` y `App.tsx` intactos; sin comandos de test/build ejecutados.
- **Validación:** revisión documental manual de rutas y contenido. No ejecutar comandos.

## Hito 1 — Backend, API, PostgreSQL y R2

- **Alcance:** crear la app de catálogo con modelos, serializers, vistas DRF, rutas, admin y migraciones; cambiar la configuración de SQLite a PostgreSQL; preparar almacenamiento de imágenes en R2 con dominio propio. Catálogo sigue vacío.
- **Archivos/rutas previstas:**
  - `catalogo/models.py`, `catalogo/serializers.py`, `catalogo/views.py`, `catalogo/urls.py`, `catalogo/admin.py`, `catalogo/tests.py`, `catalogo/migrations/`.
  - `backend/settings.py` y `backend/urls.py` (edición permitida en este hito), `.env.example` sin secretos.
  - Manifiesto de dependencias del backend (a crear solo tras aprobación).
- **Dependencias a aprobar antes de instalar:** `psycopg[binary]`, `Pillow`, `django-storages[s3]`, `boto3`. `django-cors-headers`: se necesitará para CORS con credenciales; confirmar antes de instalar en el Hito 4 (no instalado y no aprobado; pendiente de confirmación).
- **Criterios de salida:** modelos y endpoints previstos disponibles; PostgreSQL configurado por entorno; R2 configurado sin secretos en el repo; `manage.py check` y `manage.py test backend.catalog` sin errores; sin datos seed.
- **Comandos de validación reales (solo en este hito):**
  - `.\venv\Scripts\python.exe manage.py check`
  - `.\venv\Scripts\python.exe manage.py makemigrations`
  - `.\venv\Scripts\python.exe manage.py migrate`
  - `.\venv\Scripts\python.exe manage.py test backend.catalog`
  - `.\venv\Scripts\pip.exe install ...` **solo** después de aprobación explícita.

## Hito 2 — Frontend de catálogo

- **Alcance:** consumir la API pública, mostrar listado/detalle, filtros por categoría/talla/color, estados vacíos/carga/error, CTA WhatsApp y diseño responsive con la paleta aprobada. Sin hero animado y sin panel admin.
- **Archivos/rutas previstas:**
  - `frontend/src/App.tsx` (edición permitida en este hito), `frontend/src/components/`, `frontend/src/pages/`, `frontend/src/api/`, `frontend/src/types/`, `frontend/src/index.css`, `frontend/.env.example` con `VITE_WHATSAPP_NUMBER` placeholder.
- **Dependencias a aprobar:** ninguna prevista; reutilizar React/Vite/TypeScript existentes. Si surge necesidad de router u otra librería, detener y pedir aprobación.
- **Criterios de salida:** catálogo vacío con estados vacíos; CTA construye mensaje con producto/talla/color; contraste ≥ `4.5:1`; `lint` y `build` correctos; ausencia de test runner documentada.
- **Comandos de validación reales (solo en este hito):**
  - `cd frontend && npm run lint`
  - `cd frontend && npm run build`
  - `cd frontend && npm run dev` (revisión manual)

## Hito 3 — Panel administrativo React

- **Alcance:** CRUD genérico de productos y catálogos auxiliares, login con sesiones HttpOnly + CSRF entre subdominios y carga de imágenes al servidor -> R2.
- **Archivos/rutas previstas:**
  - `frontend/src/admin/` (formularios, tablas, autenticación), endpoints autenticados en `catalogo/` y ajustes de `backend/settings.py` para cookies/CSRF/CORS.
- **Dependencias a aprobar:** las ya listadas en Hito 1; `django-cors-headers`: se necesitará para CORS con credenciales; confirmar antes de instalar en el Hito 4 (no instalado y no aprobado; pendiente de confirmación).
- **Criterios de salida:** administrador puede crear/editar/eliminar productos sin exponer secretos; sesión HttpOnly y CSRF verificados; imágenes servidas desde R2; lint/build y `manage.py check/test` correctos.
- **Comandos de validación reales (solo en este hito):**
  - `cd frontend && npm run lint`, `cd frontend && npm run build`
  - `.\venv\Scripts\python.exe manage.py check`, `.\venv\Scripts\python.exe manage.py test backend.catalog`

## Hito 3.1 — Colores y marcas (completado el 2026-11-22)

- **Alcance:** corregir los gaps del panel admin (vacío de tipos, acción explícita de imagen principal, “otra talla”, selección de producto tras guardar), añadir pestaña de marcas, migrar `marca` texto a FK `Marca`, sustituir `color_hex` por choices canónicos con secundario, filtros públicos por color/marca e importar los 7 logos locales. Sin tocar Hito 4 ni Hito 5.
- **Archivos/rutas principales:** `backend/catalog/models.py`, `validators.py`, `serializers.py`, `serializers_admin.py`, `views.py`, `urls.py`, `admin_api.py`, `admin.py`, `management/commands/importar_marcas.py`, migraciones `0002`–`0005` (`0005_unificar_tipo_zapatillas_typo`), tests `backend/catalog/tests/`; `frontend/src/colores.ts`, `tallas.ts`, `types.ts`, `api.ts`, `admin/apiAdmin.ts`, componentes `admin/` y `components/`, `index.css`.
- **Dependencias:** ninguna nueva.
- **Criterios de salida:** RF-12..RF-17 / CA-11..CA-17 verificados; 7 marcas sin Drako; un único tipo `zapatillas`; sin productos seed; API sin `color_hex`; admin y catálogo con contrato actualizado.
- **Comandos ejecutados (todos EXIT 0):** `migrate`, `importar_marcas`, `makemigrations --check --dry-run catalog`, `check`, `test backend.catalog`, `npm run lint`, `npm run build`. Smoke HTTP con `django.test.Client`: `/api/marcas/` 200/7, filtros `marca=nike` y `color=Negro` 200, `/api/admin/marcas/` anónimo 403.
- **Limitaciones:** sin validación visual en navegador; no existe `npm test`; R2 sigue sin subida real (sin credenciales).

## Hito 3.2 — Sin stock, tallas visibles y CTA opcional (completado el 2026-11-22)

- **Alcance aprobado:** eliminar `stock` y `disponible` de modelo, migración nueva, serializers públicos/admin, admin Django, tipos y UI; `VarianteTalla.activo` pasa a significar solo mostrar/ocultar talla. Multi-check CO 36–45 / US 6–12 en alta/edición sin botón “todas”, con creación/activación/ocultación y errores parciales por talla. Sin backfill y sin tocar el producto manual. CTA de WhatsApp siempre habilitado con talla opcional. Supersede RF-05/CA-03 y el copy de CA-04.
- **Archivos/rutas principales:** `backend/catalog/models.py`, `serializers.py`, `serializers_admin.py`, `admin.py`, migración `0006_eliminar_stock_disponible.py`, `backend/catalog/tests/`; `frontend/src/types.ts`, `admin/apiAdmin.ts`, `admin/AdminProductos.tsx`, `admin/AdminVariantes.tsx`, `admin/AdminApp.tsx`, `components/ProductCard.tsx`, `components/SelectorTalla.tsx`, `components/WhatsappCta.tsx`, `index.css`. `views.py` no requirió cambios: el filtro `talla=` ya usaba `activo=True` y no había comentarios de stock que limpiar.
- **Dependencias:** ninguna nueva. Sin cambios de R2/secretos/CORS/despliegue, sin hero (Hito 5) y sin reseed.
- **Criterios de salida:** RF-18..RF-20 / CA-18..CA-20 verificados; contrato público sin `stock`/`disponible`; desmarcar = ocultar sin borrar; producto manual conservado; lint/build y tests en verde.
- **Comandos ejecutados (todos EXIT 0):** `makemigrations catalog --name eliminar_stock_disponible --dry-run`, `makemigrations catalog --name eliminar_stock_disponible`, `migrate catalog`, `makemigrations --check --dry-run catalog`, `check`, `test backend.catalog` (45/45), `npm run lint`, `npm run build`. Smoke con `django.test.Client(SERVER_NAME='localhost')` sobre la BD real: producto `zapatilla` presente, detalle sin claves prohibidas, `talla=39` filtra y `talla=99` devuelve 0.
- **Limitaciones:** sin validación visual en navegador; no existe `npm test`; la evidencia previa mencionaba un `Producto.stock` que no existe en el esquema, por lo que la migración solo elimina `VarianteTalla.stock` y ajusta el verbose_name de `activo`.

## Hito 4 — Hardening y despliegue (EN PAUSA; no tocado en Hito 5)

- **Alcance:** `DEBUG=False`, `SECRET_KEY` por entorno, `ALLOWED_HOSTS` explícito, cookies `Secure`, `CSRF_TRUSTED_ORIGINS` y CORS restringidos; despliegue con Hostinger como registrador, Cloudflare DNS/CDN/WAF, Vite estático en Cloudflare (Workers Static Assets/Workers), Django/DRF en VPS, PostgreSQL y R2 con dominio propio.
- **Archivos/rutas previstas:** `backend/settings.py`, `.env.example`, configuración de despliegue del frontend/dominios (rutas exactas a confirmar antes de crearlas). No instalar herramientas de despliegue sin aprobación.
- **Dependencias a aprobar:** `django-cors-headers`: se necesitará para CORS con credenciales; confirmar antes de instalar en el Hito 4 (no instalado y no aprobado; pendiente de confirmación). Confirmar también cualquier CLI de Cloudflare que se requiera.
- **Criterios de salida:** sin secretos en el repositorio; HTTPS y cabeceras de seguridad activas; subdominios aprobados; prueba de humo manual de catálogo y admin; limitaciones documentadas.
- **Comandos de validación reales (solo en este hito):**
  - `.\venv\Scripts\python.exe manage.py check --deploy`
  - `cd frontend && npm run build`

## Hito 5 — Landing con hero por frames (completado el 2026-11-22)

- **Alcance aprobado:** versión ambiciosa del landing en `/`: hero con scrub de frames, sticky heading “Explora Drako”, categorías rápidas, logos de marcas, destacados y catálogo con `id="catalogo"`. Tema oscuro urbano también en `/admin-react/`. Sin backend, dependencias ni Hito 4.
- **Cambio de técnica (supersede):** el MP4 `frontend/public/video/video-drako.mp4` mide 4.294.387 bytes y 10,026667 s, por encima del umbral de 1.500.000 bytes. El usuario aprobó explícitamente el fallback a **póster + frames WebP ligados al scroll**. El MP4 permanece como fuente; la UI no usa `<video>`, por lo que no hay audio, controles, botón de pausa ni riesgo WCAG 2.2.2 por movimiento automático.
- **Archivos/rutas:** `frontend/public/hero/poster.webp` + `frame-001.webp`…`frame-047.webp` (48 estados, 960×540, WebP q70); `frontend/src/components/landing/{Hero,ExplorarLanding,CategoriasRapidas,MarcasStrip,Destacados}.tsx`; `frontend/src/hooks/{useReveal,useHeroFrames,useDestacados}.ts`; `frontend/src/components/CatalogoPage.tsx`; `frontend/src/index.css`. Sin cambios en `App.tsx`, `api.ts`, `types.ts`, `ProductCard.tsx` ni backend.
- **Dependencias:** ninguna. Se usó el `ffmpeg` ya instalado; no se instalaron herramientas ni se generaron frames fuera del presupuesto aprobado.
- **Criterios de salida:** assets ≤ 1.5 MB (1.019.236 bytes medidos), lint/build EXIT 0, un solo `h1` en `/`, CTA/chips hacia `#catalogo`, contador real de marcas, destacados reales u ocultos, reduced-motion con póster y todo visible, parallax ≤16/40 px con `rAF` + `scroll` pasivo.
- **Comandos de validación reales:** `Get-Command ffmpeg`, medición de `frontend/public/hero`, `ffprobe` del MP4, `cd frontend && npm run lint`, `cd frontend && npm run build` y smoke estático de ausencia/presencia de marcadores. Sin navegador/MCP: no hubo validación visual; no existe `npm test`.

## Hito 6 — Sin marcas públicas y categorías por estilo (completado el 2026-11-25)

- **Alcance aprobado:** conservar `Marca` como procedencia interna del panel; retirar `/api/marcas/`, los campos de marca del contrato público, el filtro `marca=`, el carrusel de marcas, los enlaces “Marcas” y los estilos asociados. Sustituir por Hombre/Mujer/Unisex (`genero`) y Casual/Deportivo (`estilo`), con `EstiloProducto` `CASUAL`/`DEPORTIVO` y filtro validado `estilo=`.
- **Decisión vigente:** supersede el contador de marcas y el bloque de logos del Hito 5, la exposición de marcas del Hito 3.1, el nombre del producto manual del Hito 3.2 y el detalle de RNF-03 sobre pastillas de logos de marca; no se elimina el modelo ni el CRUD admin.
- **Archivos/rutas principales:** `backend/catalog/models.py`, `serializers.py`, `views.py`, `urls.py`, `serializers_admin.py`, `admin_api.py`, `admin.py`, `management/commands/importar_marcas.py`, migración `0007_estilo_producto.py`, tests `backend/catalog/tests/`; `backend/catalog/recursos/marcas/` (SVG privados, fuera de staticfiles); `frontend/src/{types.ts,api.ts,index.css}`, `components/{CatalogoPage,Filtros,ProductCard,ProductoDetailPage,Header,Footer}.tsx`, `components/landing/CategoriasRapidas.tsx`, `admin/{AdminProductos,AdminImagenes,AdminApp,AdminMarcas,apiAdmin}.ts/.tsx`; se eliminó `components/landing/MarcasStrip.tsx`.
- **Cambios de datos:** `0007_estilo_producto` añade `Producto.estilo` con default `CASUAL` (choices en línea, sin crear tabla adicional); el producto `zapatilla` pasó de `Adidas adizero` a `Zapatilla urbana canela` conservando slug, precio, tallas, imagen y marca real solo interna. Los 7 SVG se movieron a ruta no servida y `importar_marcas` sigue idempotente sobre `media/catalog/marcas/`.
- **Dependencias:** ninguna. No se tocaron `settings.py`, secretos, `DEBUG`, CORS, migraciones `0001`–`0006`, fotos ni el archivo `PUMA-NEYMAR-NEGRA-BLANCA.jpg`.
- **Criterios de salida y evidencia real (todos EXIT 0):** `manage.py check` → `System check identified no issues (0 silenced).`; `manage.py migrate` → `catalog.0007_estilo_producto... OK`; `manage.py makemigrations --check --dry-run catalog` → `No changes detected in app 'catalog'`; `manage.py test backend.catalog` → `Ran 49 tests in 69.339s` / `OK`; `manage.py importar_marcas` → 0 creadas/7 actualizadas/7 esperadas; `npm run lint` → sin findings; `npm run build` → `✓ 47 modules transformed.` y `✓ built in 2.77s`.
- **Smoke con Django Client (`SERVER_NAME='localhost'`):** `/api/products/` 200/`count=1` con claves `color_nombre`, `color_secundario`, `estilo`, `genero`, `id`, `imagen_principal`, `nombre`, `precio_cop`, `slug`; `/api/products/zapatilla/` 200 con detalle sin claves de marca; `estilo=casual` 200/`count=1`; `marca=nike` 200/`count=1` (no filtra); `/api/marcas/` 404; `/api/admin/marcas/` anónimo 403. Sin navegador/MCP: no hubo validación visual; no existe `npm test`.

## Hito 7 — Dashboard integrado de productos (completado el 2026-11-26)

- **Alcance aprobado:** convertir el alta/edición en una sola vista «Productos» con un `<form>` y secciones visibles Datos, Categorías (Género + Estilo), Tallas e Imágenes; procedencia interna sin preselección; tallas CO con «Todas» y conservación de US/Otra; guardado compuesto con reintento; publicación explícita; nav principal reducida y rutas de rescate.
- **Decisiones registradas:** manual pulido sin dependencias; sin wizard ni colapsables; borrador elevado a `AdminApp` en memoria (nunca `sessionStorage`); producto nuevo `activo=False`; sin cambios de esquema, permisos ni contrato HTTP.
- **Archivos/rutas principales:** `frontend/src/admin/{AdminApp,AdminProductos,AdminVariantes,AdminImagenes}.tsx`, nuevos `ProductoEditor.tsx`, `SeccionCategorias.tsx`, `SeccionTallas.tsx`, `SeccionImagenes.tsx`, `useProductoEditor.ts`, `useGuardadoProducto.ts`; `frontend/src/tallas.ts` (`TALLAS_ALTA = TALLAS_CO`); `frontend/src/index.css` (bloque Hito 7). Sin cambios en `backend/`.
- **Criterios de salida:** RF-21..RF-23 / CA-21..CA-23 verificados; lint/build/check/makemigrations/tests en verde; smoke HTTP con Django Client y checks estáticos de nav/form/filtros; limitación visual documentada.
- **Comandos ejecutados (todos EXIT 0):**
  - `cd frontend && npm run lint` → `> oxlint` sin findings.
  - `cd frontend && npm run build` → `tsc -b && vite build`, `✓ 53 modules transformed.`, `✓ built in 2.21s` (`dist/assets/index-B8oWwvLG.css` 39.16 kB, `index-BaZSvjrZ.js` 302.20 kB).
  - `.\venv\Scripts\python.exe manage.py check` → `System check identified no issues (0 silenced).`
  - `.\venv\Scripts\python.exe manage.py makemigrations --check --dry-run catalog` → `No changes detected in app 'catalog'`.
  - `.\venv\Scripts\python.exe manage.py test backend.catalog` → `Ran 49 tests in 85.150s` / `OK`; `Found 49 test(s).`
- **Smoke con Django Client (BD de prueba aislada, CSRF real):** `GET /api/admin/productos/` anónimo → 403; staff+CSRF POST con `genero=HOMBRE`, `estilo=DEPORTIVO`, `activo=False` → 201; POST/PATCH variantes CO `39` y «Otra talla» + US legacy `9 US` → 201/200; POST multipart imagen → 201; PATCH Publicar → `activo=True`; `/api/products/` sin `marca`/`marca_slug`/`marca_logo` y con `estilo`; `talla=39` → `count=1`; `talla=9 US` → `count=1`; «Todas» no altera US/Otra. Salida: `SMOKE HITO 7 OK: 403 anónimo, alta inactiva con género/estilo, CO+Otra+US, imagen multipart, publicar, API pública y filtros CO/US.`
- **Checks estáticos:** un solo `<form>` en la vista Productos (`ProductoEditor.tsx`); los otros `<form>` del panel pertenecen a Login/Marcas/Tipos; `VISTAS` de `AdminApp.tsx` solo contiene Productos, Procedencia y Tipos; `Filtros.tsx` importa `TALLAS_US`; sin `sessionStorage` en `frontend/src/admin/`.
- **Limitaciones:** sin navegador/MCP: no hubo validación visual ni de contraste real; no existe `npm test`; R2 no se verificó con credenciales; Hito 4 sigue en pausa.

## Dependencias pendientes de aprobación (resumen)

| Paquete | Motivo | Hito | Estado |
| --- | --- | --- | --- |
| `psycopg[binary]` | Driver PostgreSQL | 1 | Pendiente de aprobación; no instalado |
| `Pillow` | Validación/procesado de imágenes | 1 | Pendiente de aprobación; no instalado |
| `django-storages[s3]` | Backend R2 compatible S3 | 1 | Pendiente de aprobación; no instalado |
| `boto3` | Cliente S3/R2 | 1 | Pendiente de aprobación; no instalado |
| `django-cors-headers` | CORS con credenciales entre subdominios | 1/4 | Se necesitará para CORS con credenciales; confirmar antes de instalar en el Hito 4. No instalado ni aprobado; pendiente de confirmación |

## Regla de cierre

Al finalizar cada hito: ejecutar solo las validaciones indicadas, registrar resultados reales, marcar tareas en `tasks.md` con evidencia y esperar aprobación para el siguiente. No marcar hitos futuros como completados.

## Hito 8 — Panel admin 100% centralizado en Productos/Tipos (completado 2026-11-26)

- **Alcance:** centralizar admin en Productos/Tipos; eliminar procedencia/slug de UI/payload; auto-slug/auto-marca interna en backend sin migración; rutas legacy redirigidas; logo Drako en login/cabecera; docs actualizadas.
- **Archivos:** `backend/catalog/serializers_admin.py`, `backend/catalog/tests/test_admin_api.py`, `frontend/src/admin/{AdminApp,AdminProductos,ProductoEditor,useProductoEditor,SeccionTallas,SeccionImagenes,AdminVariantes,AdminImagenes,AdminLogin,apiAdmin}.tsx|.ts`, eliminacin `frontend/src/admin/AdminMarcas.tsx`, `frontend/src/index.css`, docs/spec/memory/history.
- **Sin tocar:** modelos, migraciones, `views.py` público, `urls.py` Django, contrato público, dependencias.
- **Validación real:** `npm run lint` OK; `npm run build` OK (tras corregir `productoId` no usado); `manage.py check` OK; `makemigrations --check --dry-run catalog` OK; `manage.py test backend.catalog` 53 OK; smoke Django APIClient: POST sin slug/marca 201, público sin claves marca, `/api/admin/marcas/` anónimo 403.

## Hito 9 — Tallas literales en el alta y filtro público (completado el 2026-11-27)

- **Alcance aprobado:** una sola vía de alta de tallas en el dashboard (mini-form bajo el grid), persistencia exclusiva como `VarianteTalla` del producto y exposición de todas las tallas activas en el listado público para el filtro. RF-27/CA-27 nuevos; RF-17 parcial, RF-22/CA-22 parciales, CA-23 matizado y CA-24/25 parciales según `spec.md`. Sin modelos, migraciones, endpoint nuevo, catálogo global ni dependencias; la codificación del Hito 8 no se repara aquí.
- **Archivos/rutas:** `frontend/src/admin/{useProductoEditor.ts,SeccionTallas.tsx,ProductoEditor.tsx,AdminProductos.tsx,useGuardadoProducto.ts}`, `frontend/src/components/{CatalogoPage.tsx,Filtros.tsx}`, `frontend/src/types.ts`, `backend/catalog/serializers.py`, `backend/catalog/tests/test_api.py`; documentación `spec.md`, `plan.md`, `tasks.md`, `docs/project-context.md` y `MEMORY.md`. `AdminVariantes.tsx`, `frontend/src/tallas.ts`, `views.py`, modelos y migraciones intactos.
- **Criterios de salida:** alta validada (trim, no vacío, ≤20, sin duplicado CO/US/literal insensible a mayúsculas/espacios), literal marcada/anunciada/enfocada, «Todas» dinámico, quitar antes de Guardar, sincronización por talla con reintento sin duplicar producto, hidratación en edición sin US, contrato público `tallas` en todas las páginas, `<optgroup>` «Otras tallas» y deep-links con literales.
- **Comandos ejecutados (todos EXIT 0):**
  - `cd frontend && npm run lint` → sin findings.
  - `cd frontend && npm run build` → `✓ 52 modules transformed.`, `✓ built in 3.43s`.
  - `.\venv\Scripts\python.exe manage.py check` → `System check identified no issues (0 silenced).`
  - `.\venv\Scripts\python.exe manage.py makemigrations --check --dry-run catalog` → `No changes detected in app 'catalog'`.
  - `.\venv\Scripts\python.exe manage.py test backend.catalog` → `Ran 57 tests in 121.065s` / `OK`.
- **Smoke HTTP con `django.test.Client` (BD de prueba aislada):** alta administrativa con `39.5` → variante activa; `/api/products/` con `tallas` que incluye `39.5`; `?talla=39.5` → `count=1`; desmarcar → oculta sin borrar; duplicado exacto → 400; 21 caracteres → 400. Salida: `SMOKE HITO 9 OK: alta admin con talla literal 39.5 -> variante activa; GET /api/products/ con tallas incluye 39.5; ?talla=39.5 count=1; desmarcar oculta sin borrar; duplicado exacto 400; >20 caracteres 400.`
- **Checks estáticos:** `TALLAS_ALTA = TALLAS_CO` intacto; `marcarTodas` y `sincronizarTallas` ya no se limitan a la constante; `Filtros.tsx` no muta `TALLAS_CO`/`TALLAS_US`; 0 textos de rescate en `frontend/src/admin/`.
- **Limitaciones:** sin navegador/MCP: no se validó visual ni responsive/contraste; no existe `npm test`; R2 sigue sin subida real; Hito 4 continúa en pausa.

## Hito A — Combinaciones de color como única fuente de verdad (completado el 2026-11-27)

- **Alcance aprobado:** reemplazar `color_nombre`/`color_secundario` por entidades `CombinacionColor`, migrar datos e imágenes, derivar portada, actualizar contrato público/admin y dashboard React. Sin tocar el selector público/WhatsApp, `views.py` de filtros más allá de `?color=`, autenticación, R2, dependencias ni Hito 4.
- **Archivos/rutas:** `backend/catalog/{models,serializers,serializers_admin,views,admin_api,admin,urls}.py`, `backend/catalog/migrations/0008_combinaciones_color.py`, `backend/catalog/tests/{test_models,test_api,test_admin_api,test_migrations}.py`; `frontend/src/{types.ts,admin/apiAdmin.ts,admin/useProductoEditor.ts,admin/useGuardadoProducto.ts,admin/SeccionCombinaciones.tsx,admin/ProductoEditor.tsx,admin/AdminProductos.tsx,admin/AdminImagenes.tsx,admin/SeccionImagenes.tsx,index.css}`; documentación `spec.md`, `plan.md`, `tasks.md`, `docs/project-context.md`, `MEMORY.md` y `docs/history.md`.
- **Criterios de salida:** una principal exacta por producto, nombres libres validados con duplicado case-insensitive prohibido, imagen principal por combinación, `color_nombre`/portada derivados, `combinaciones[]` en API pública y admin, filtro `?color=` canónico sobre combinaciones, alta/edición en panel con imágenes anidadas, guardado compuesto con reintento y sin `color_secundario` en BD/API/UI del panel.
- **Comandos ejecutados (todos EXIT 0):**
  - `& "C:\Users\NICOLAS\proyectos\Drako\venv\Scripts\python.exe" manage.py check` → `System check identified no issues (0 silenced).`
  - `& "C:\Users\NICOLAS\proyectos\Drako\venv\Scripts\python.exe" manage.py makemigrations --check --dry-run catalog` → `No changes detected in app 'catalog'`.
  - `& "C:\Users\NICOLAS\proyectos\Drako\venv\Scripts\python.exe" manage.py migrate` → `Applying catalog.0008_combinaciones_color... OK`.
  - `& "C:\Users\NICOLAS\proyectos\Drako\venv\Scripts\python.exe" manage.py test backend.catalog --verbosity 1` → `Found 63 test(s).` / `Ran 63 tests in 69.891s` / `OK`.
  - `cd frontend && npm run lint` → sin findings.
  - `cd frontend && npm run build` → `✓ built in 652ms`.
- **Smoke HTTP con `django.test.Client`:** `SMOKE publico 200 1`; claves `['color_nombre', 'combinaciones', 'estilo', 'genero', 'id', 'imagen_principal', 'nombre', 'precio_cop', 'slug', 'tallas']`; `SMOKE blanco 200 0`; `SMOKE admin-anon 403`; `SMOKE backfill zapatilla [('Negro', True)] [1]`.
- **Correcciones durante el hito:** `source='combinaciones_color'` en el serializer público; `get_unique_together_validators()` sobrescrito para evitar validadores de constraints condicionales de DRF; test de principal única ajustado a guardar la democión antes de `clean()`.
- **Corrección automática (intento 1):** ordenar `sincronizarCombinaciones()` con promociones/altas `es_principal:true` antes de demociones, sin tocar el serializer ni crear API; regresión `test_cambio_principal_en_orden_del_editor_corregido` y smoke con estados `[200, 200, 201]`/`principales=[6]`. Revalidación EXIT 0: `check`, `makemigrations --check --dry-run catalog`, `test backend.catalog` → `Ran 64 tests in 135.947s` / `OK`, `npm run lint`, `npm run build` → `✓ built in 5.49s`. Sin MCP: no hubo validación visual.

- **Limitaciones:** sin navegador/MCP, no hubo validación visual ni de responsive/contraste; no existe `npm test`; la codificación preexistente del Hito 8 no se reparó; Hito 4 y Hito B siguen pendientes de aprobación separada.
