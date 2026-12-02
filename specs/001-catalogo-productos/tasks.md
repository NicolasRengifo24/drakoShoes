# Tareas — 001 Catálogo de productos Drako

> **Recordatorio obligatorio:** al cerrar cada hito, detenerse y esperar aprobación explícita del usuario antes de iniciar el siguiente. No marcar tareas de hitos futuros como completadas.

Estado: `[ ]` pendiente, `[~]` parcial con nota, `[x]` completado con evidencia.

## Hito 0 — Documentación (completado)

- [x] Leer gobernanza (`AGENTS.md`, `docs/constitution.md`, `specs/README.md`, `MEMORY.md`, `docs/project-context.md`, `docs/history.md`) y verificar hallazgos reales del repo.
- [x] Reemplazar los `PENDIENTE` de `docs/project-context.md` con stack, comandos, BD, API prevista, despliegue, paleta hex y decisiones aprobadas.
- [x] Crear `specs/001-catalogo-productos/spec.md` con las 12 decisiones trazadas, requisitos, criterios, supuestos y riesgos.
- [x] Crear `specs/001-catalogo-productos/plan.md` con hitos 0..5, rutas previstas, dependencias a aprobar, criterios de salida y comandos reales.
- [x] Crear este `specs/001-catalogo-productos/tasks.md` con recordatorio de aprobación entre hitos.
- [x] Actualizar `MEMORY.md` con estado vigente, decisiones clave, bloqueos y próximo paso.
- [x] Añadir entrada breve del 2026-11-20 en `docs/history.md` sin duplicar reglas.
- [x] Verificar que los 6 archivos existen, que no se tocó código/dependencias/migraciones y que no se ejecutaron comandos de test/build.

**Criterio de salida Hito 0:** documentación consistente; `settings.py`, `urls.py`, `package.json` y `App.tsx` sin cambios; sin instalaciones ni migraciones.

## Hito 1 — Backend, API, PostgreSQL y R2 (completado)

- [x] Aprobación e instalación en `venv/`: `psycopg[binary]==3.3.9`, `Pillow==13.0.0`, `django-storages[s3]==1.14.6`, `boto3==1.44.8` (registro en `backend/requirements.txt`). `django-cors-headers` NO instalado: queda para Hito 4.
- [x] Crear la app `backend/catalog/` (label `catalog`, nombre del alcance aprobado; el plan decía `catalogo/`) con `TipoProducto`, `Producto`, `VarianteTalla` e `Imagen`. No se crea modelo `Categoría` separado: el alcance aprobado define 4 modelos y usa `genero` + `TipoProducto` FK. Sin seed.
- [x] Serializers, vistas y rutas DRF: solo lectura pública en `/api/products/`, detalle por slug y `/api/product-types/`; filtros y paginación; anónimo no puede escribir. La escritura autenticada del admin queda para Hito 3.
- [x] PostgreSQL por entorno (`DATABASE_URL` o `POSTGRES_*`) sustituye a SQLite; migración `backend/catalog/migrations/0001_initial.py` creada y aplicada. BD real `drako_db` en 127.0.0.1:5432 configurada en `.env` (secretos no reproducidos).
- [x] R2 por entorno con `STORAGES`, endpoint derivado y fallback `FileSystemStorage`; `manage.py check` sin credenciales R2: OK. Validación de `#RRGGBB` e imagen principal única en `clean()`.
- [x] Pruebas backend `backend/catalog/tests/` con `APITestCase` + `APIClient`: 17 tests (filtros —incluido `tipo`—, paginación, slug, precio por producto, disponibilidad sin cantidades, imágenes, escritura anónima, admin, vacío e inactivos). Storage local temporal en tests.
- [x] Validación REAL (2026-11-20, los 4 comandos EXIT 0): `.\venv\Scripts\python.exe manage.py migrate` → `catalog.0001_initial... OK` y migraciones de Django aplicadas; `.\venv\Scripts\python.exe manage.py test backend.catalog` → `Ran 17 tests ... OK`; `.\venv\Scripts\python.exe manage.py check` → `System check identified no issues (0 silenced).`; `.\venv\Scripts\python.exe manage.py makemigrations --check --dry-run catalog` → `No changes detected in app 'catalog'`.
- [x] Registrar resultados. Hito 1 cerrado; queda esperar aprobación explícita para iniciar el Hito 2.

> **Nota de verificación REAL (2026-11-20):** los cuatro comandos se ejecutaron sobre la BD real `drako_db` (127.0.0.1:5432, usuario postgres, configurada en `.env`; credenciales no reproducidas) y terminaron con EXIT 0. Quedan resueltas las notas históricas de `fe_sendauth: no password supplied`, `ModuleNotFoundError: No module named 'catalog'` y BD principal inexistente; el comando vigente de tests es `test backend.catalog` y el único override SQLite del trabajo fue temporal y ajeno al repositorio. La subida real a R2 sigue sin probarse (sin credenciales).

> **Recordatorio Hito 2:** detenerse y esperar aprobación explícita del usuario antes de iniciar el Hito 2; no marcar tareas de hitos futuros como completadas.

**Criterio de salida Hito 1: COMPLETADO Y VERIFICADO.** Migraciones aplicadas, 17/17 tests OK, `check` sin issues y sin cambios pendientes de migración sobre PostgreSQL real. Sin cambios en frontend, hero, admin React ni CORS.

## Hito 2 — Frontend de catálogo (completado)

- [x] Tipar respuestas en `frontend/src/types.ts` y consumir `/api/products/`, `/api/products/{slug}/` en `frontend/src/api.ts`, normalizando URLs absolutas de `127.0.0.1:8000` a rutas relativas (también en `next` de paginación). Sin cambiar serializers.
- [x] Servir `/media/` solo con `DEBUG=True` en `backend/urls.py` y configurar proxy de Vite para `/api` y `/media` hacia `127.0.0.1:8000`. Sin `migrate`.
- [x] Enrutado mínimo con History API nativa (`/` y `/producto/:slug`, fallback a catálogo, `popstate`, enlaces `<a>` accesibles) en `frontend/src/App.tsx`.
- [x] Listado y detalle: filtros género/talla/precio con URL sincronizada (`rreplaceState`), chips, limpiar, orden local por precio, paginación "Cargar más", tarjetas 4:5 con badge/alt/precio COP, skeletons, vacío real, sin resultados y error con reintento; detalle con breadcrumb, galería, selector de talla y CTA.
- [x] CTA de WhatsApp real: mensaje producto + color + talla, `https://wa.me/573232826765text=...`, `target="_blank"`, `rel="noopener noreferrer"`, configurable con `VITE_WHATSAPP_NUMBER` (valor por defecto en `frontend/.env.example`). Sin talla seleccionada se pide elegirla (texto supersedido en Hito 3.2: el CTA queda siempre habilitado y la talla es opcional).
- [x] Paleta aprobada, fondo crema, texto negro, acento morado con texto blanco, sin bloque `prefers-color-scheme: dark`, grid 1/2/3/4 columnas, targets ≥ 44px, `:focus-visible` y `prefers-reduced-motion`. Sin hero animado.
- [x] Validar: `npm run lint`, `npm run build`, `manage.py check` y smoke HTTP; documentar que no existe `npm test` y que no hubo revisión visual con navegador.
- [x] Registrar resultados y detenerse a la espera de aprobación para Hito 3.

**Evidencia de cierre (2026-11-20):**
- `cd frontend && npm run lint` → salida `> oxlint` sin findings, `EXIT_CODE=0`.
- `cd frontend && npm run build` → `tsc -b && vite build`, `✓ 27 modules transformed.`, `✓ built in 337ms`, `EXIT_CODE=0`.
- `.\venv\Scripts\python.exe manage.py check` → `System check identified no issues (0 silenced).`, `EXIT_CODE=0`.
- Smoke HTTP sin navegador: `/api/products/` por proxy Vite → 200, `/media/smoke-test.txt` por proxy Vite → 200 (directo a Django también 200). Archivo temporal eliminado; sin procesos residuales. No se afirmó validación visual.

> **Notas de alcance del Hito 2:** los filtros son género/talla/precio, no color (el backend no expone parámetro `color`; la decisión inicial de "categoría/talla/color" quedó refinada por el usuario). El orden por precio es local sobre los resultados cargados porque el backend no soporta `ordering`; no se envió ningún parámetro inventado. Tallas CO 36–45 y US 6–12 provisionales a la espera de la escala definitiva. No se tocaron hero (Hito 5), admin React (Hito 3), CORS/despliegue (Hito 4) ni dependencias.

> **Revisión y veredicto final (2026-11-20):** Reviewer marcó CAMBIOS REQUERIDOS por `lang="en"`/título y foco blanco sobre claro; corregido a `lang="es"`, `<title>Catálogo Drako</title>`, `.site-header` blanco y `.boton--primario`/`.chip` con `var(--black)`. Re-verificación **APROBADO**; las tareas del Hito 2 se mantienen `[x]`. Sin cambios en otros hitos.

## Hito 3 — Panel administrativo React (completado)

- [x] Backend: `backend/catalog/admin_api.py` y `backend/catalog/serializers_admin.py` con login/logout/me/csrf, ViewSets `IsAdminUser` + `SessionAuthentication` y serializers propios (exponen `stock`/`activo`/`id`; reutilizan `clean()` de modelos para `color_hex` y principal única). Sin serializers públicos reutilizados. (supersedido por Hito 3.2)
- [x] Rutas en `backend/catalog/urls.py`: `/api/admin/csrf|login|logout|me/` y `/api/admin/tipos-producto|productos|variantes|imagenes/`. Públicas `/api/products/...` y `/admin/` intactas. Mismo origen: sin CORS nuevo, sin `CSRF_TRUSTED_ORIGINS` ni cookies `Secure` (queda para Hito 4).
- [x] `backend/catalog/tests/test_admin_api.py`: anónimo y no-staff rechazados en los 4 recursos; CRUD staff de TipoProducto/Producto/VarianteTalla/Imagen; login correcto/incorrecto; `me`; logout; cookie CSRF; upload con `SimpleUploadedFile` + storage temporal; regresión `stock` admin sí / público no; talla duplicada y principal única. Sin `migrate`. (supersedido por Hito 3.2)
- [x] Frontend: `frontend/src/admin/` (`AdminApp`, `AdminLogin`, `apiAdmin`, `AdminProductos`, `AdminVariantes`, `AdminImagenes`, `AdminTipos`) y enrutado `/admin-react` + `/admin-react/*` en `App.tsx` sin tocar `/` ni `/producto/:slug`. Formularios con búsqueda local, confirmación de borrado, activar/desactivar, selector de producto, multipart y normalización de URLs `/media/`.
- [x] Estilos: bloque `.admin-*` al final de `index.css` con la paleta Drako; tablas con scroll horizontal, botones ≥ 44px, foco visible, `role="alert"`/`role="status"`. Sin dependencias nuevas. Sin hero.
- [x] Validar: `test backend.catalog`, `manage.py check`, `npm run lint`, `npm run build` y smoke HTTP. Resultados abajo.
- [x] Registrar resultados y detenerse a la espera de aprobación para Hito 4.

**Evidencia de cierre (2026-11-20):**
- `.\venv\Scripts\python.exe manage.py test backend.catalog` → `Ran 30 tests in 39.807s` / `OK` (`Found 30 test(s).`, `System check identified no issues (0 silenced).`), `TEST_EXIT_CODE=0` (17 previos + 13 nuevos).
- `.\venv\Scripts\python.exe manage.py check` → `System check identified no issues (0 silenced).`, `CHECK_EXIT_CODE=0`.
- `cd frontend && npm run lint` → `> oxlint` sin findings, `EXIT_CODE=0`.
- `cd frontend && npm run build` → `✓ 34 modules transformed.`, `✓ built in 344ms`, `EXIT_CODE=0`.
- Smoke HTTP sin navegador: backend directo `/api/admin/me/` → 403, `/api/admin/csrf/` → 200, `/api/products/` → 200; por proxy Vite `/api/admin/me/` → 403 y `/admin-react/` devuelve el index con `id="root"` (SPA fallback). Proceso Vite temporal detenido. **No hubo validación visual con navegador.**

> **Notas de alcance del Hito 3:** la decisión aprobada es **mismo origen** (`/admin-react/` + `/api/admin/`), que sustituye la referencia previa a subdominios; por eso no se instaló `django-cors-headers` ni se tocó CORS/despliegue. La subida a R2 sigue sin ejecutarse: el upload usa el storage ya configurado (local en desarrollo, R2 por entorno), sin cambiar la arquitectura de imágenes. No se ejecutó `migrate`; no se agregaron dependencias; no se tocó el hero (Hito 5) ni secretos/hardening (Hito 4).

> **Corrección CSRF de revisión (2026-11-20; no cambia el estado de los hitos):** `AdminLoginView` ahora lleva `@method_decorator(csrf_protect, name='dispatch')` porque DRF exime CSRF en `as_view()` y el login es anónimo; se conserva `rotate_token`. Nuevos tests con `APIClient(enforce_csrf_checks=True)`: `/api/admin/csrf/` entrega cookie, login sin `X-CSRFToken` → 403, login con token válido → 200 y rota el token. En `frontend/vite.config.ts` se fijó `changeOrigin: false` (documentado en el archivo) para que Django vea `Host: localhost:5173` e iguale el `Origin` del navegador; se eligió esta opción porque se pudo verificar con un POST autenticado real, sin añadir `CSRF_TRUSTED_ORIGINS` (Hito 4). Verificación: `test backend.catalog` → **33/33 OK**; `check`, `npm run lint` y `npm run build` → EXIT 0; smoke A TRAVÉS DEL PROXY con `curl.exe` + cookie jar → `/api/admin/csrf/` 200, login sin token 403, login con token 200, POST autenticado a `/api/admin/tipos-producto/` 201 y `/api/admin/me/` 200. Usuario staff, tipo de prueba, servidores y archivos temporales eliminados al terminar.

> **Veredicto final de revisión (2026-11-20): APROBADO.** Tras la corrección CSRF (bloqueantes resueltos: `csrf_protect` en `AdminLoginView` + `changeOrigin: false` en el proxy Vite, con POST autenticado real verificado), Reviewer aprobó el Hito 3. Total backend **33/33 tests**. Las tareas del Hito 3 se mantienen `[x]`; sin cambios en otros hitos. Próximo paso: Hito 4 solo con aprobación explícita del usuario.

## Hito 3.1 — Colores y marcas (completado el 2026-11-22)

- [x] Backend: `ColorProducto` con 7 choices, `color_secundario` distinto del principal, `Marca` con logo validado (SVG/PNG/WEBP/JPG/JPEG ≤ 2 MB) y `Producto.marca` FK `PROTECT`. Migraciones `0002_colores_choices.py` (preserva marcas en texto), `0003_seed_tipo_zapatillas.py` (`get_or_create`) y `0004_unificar_tipo_zapatillas.py` (unifica registros legacy con nombre o slug `Zapatillas`/`Zapatatillas`; cubierto por `tests/test_migrations.py`), `0005_unificar_tipo_zapatillas_typo.py` (reaplica la unificación en BD que ya tenían 0004 aplicada).
- [x] Contrato API: `marca` sigue siendo string; se añaden `marca_slug` y `marca_logo`; se elimina `color_hex`; filtros `color=` (principal o secundario) y `marca=<slug>`; `/api/marcas/` pública de solo lectura y `/api/admin/marcas/` con `IsAdminUser`. Sin exponer stock.
- [x] Comando `importar_marcas`: 7 logos desde `frontend/public/marcas/` a `catalog/marcas/` con `default_storage`, `update_or_create(slug=...)`, omisión de recopia por tamaño y salida ASCII compatible con cp1252. Sin Drako ni productos seed.
- [x] Admin React: vacío de tipos con “Ir a Tipos”, producto con `marca_slug` y dos selects de color con muestra, imagen principal con acción explícita, talla “Otra” con campo libre validado, producto seleccionado tras guardar y pestaña `Marcas` con CRUD de nombre/slug/logo.
- [x] Catálogo React: `colores.ts`/`tallas.ts` compartidos, filtros color/marca con swatches, chips removibles con punto de color, tarjetas con color principal/secundario y selector accesible de color en detalle; el mensaje de WhatsApp usa el color elegido.
- [x] Pruebas backend nuevas/actualizadas: modelos de colores/marcas, filtros por color y marca, endpoint público, CRUD de marcas, extensión inválida y regresión de `color_hex` ausente. Los `setUp` reutilizan el tipo sembrado con `get_or_create`.
- [x] Validación REAL (2026-11-22): `migrate` → `catalog.0002... OK`, `0003... OK`, `0004... OK`, `0005_unificar_tipo_zapatillas_typo... OK`; `importar_marcas` → 7 esperadas (primera ejecución 6 creadas/1 actualizada por un intento previo interrumpido por `UnicodeEncodeError`; reejecución 0 creadas/7 actualizadas); `makemigrations --check --dry-run catalog` → `No changes detected in app 'catalog'`; `check` → `System check identified no issues (0 silenced).`; `test backend.catalog` → `Ran 42 tests ... OK`; `npm run lint` → sin findings; `npm run build` → `✓ 37 modules transformed.`, `✓ built in 778ms`. Todos EXIT 0.
- [x] Smoke HTTP sin navegador: `/api/marcas/` → 200, `count=7`, claves `id/nombre/slug/logo`; `/api/products/marca=nike` → 200; `/api/products/color=Negro` → 200; `/api/admin/marcas/` anónimo → 403. Sin validación visual; no existe `npm test`; Hito 4/5 intactos.

**Evidencia de cierre Hito 3.1:** 42/42 tests backend; 7 marcas importadas y sin Drako; un único tipo `zapatillas`; `productos 0`; lint/build en verde. No se agregaron dependencias ni se tocó CORS/secretos/hero.

> **Nota de corrección:** el primer `importar_marcas` falló por `UnicodeEncodeError: 'charmap' codec can't encode character '\u2192'` en la consola cp1252; se sustituyó `→` por `->` en el output y se hizo raw el docstring por un `SyntaxWarning: invalid escape sequence '\S'`. El comando final está limpio y es idempotente.

## Hito 3.2 — Sin stock, visibilidad de tallas y CTA opcional (completado el 2026-11-22)

- [x] Backend: eliminar `Producto.disponible`, `VarianteTalla.disponible` y `VarianteTalla.stock`; `activo` queda como “visible en el catálogo” con `unique_together(producto, talla)` intacto. Migración nueva `0006_eliminar_stock_disponible.py` (RemoveField + AlterField del verbose_name), sin tocar `0001`–`0005` ni squash.
- [x] Contratos: `VarianteTallaSerializer` devuelve solo `id`/`talla`; el listado y detalle públicos ya no incluyen `disponible`; el serializer admin de variantes expone `id`/`producto`/`talla`/`activo` sin stock ni disponible. `views.py` sin cambios: `talla=` ya filtraba por `activo=True` y no había comentarios de stock que limpiar.
- [x] Admin Django: fuera de `list_display` los campos `stock`/`disponible`; `activo` muestra su etiqueta de visibilidad.
- [x] Tests backend reescritos (modelos, API, API admin) y regresiones añadidas: claves `stock`/`disponible` ausentes en contratos, detalle con solo tallas activas y sin estado, desmarcar = ocultar sin borrar (desaparece de detalle y filtro, sigue en API admin), marcar de nuevo = mostrar, y ausencia de campos en el modelo. Sin fijar cifra antes de ejecutar: **45/45 OK**.
- [x] Frontend admin: `AdminProductos.tsx` con fieldset/legend de checkboxes CO 36–45 y US 6–12 desde `tallas.ts`, accesible (foco visible, objetivos ≥ 44px) y sin botón “todas”; alta empieza sin tallas marcadas y edición precarga las activas de la lista estándar; guardar crea/activa/oculta talla por talla, no toca “Otra”, informa fallos parciales en `role="alert"` con la talla y permite reintentar con Guardar (sin atomicidad). `AdminVariantes.tsx` sin input de stock y con “Mostrar/Ocultar talla”; pestaña “Tallas” en `AdminApp.tsx`; tipos sin stock/disponible en `apiAdmin.ts`.
- [x] Frontend público: `types.ts` sin `disponible`; `ProductCard.tsx` sin badge; `SelectorTalla.tsx` sin disabled/Agotado y con opción “Sin talla” (opcional); `WhatsappCta.tsx` siempre habilitado con mensaje condicional que conserva producto y color; CSS de badge/agotado eliminado y estilos del multi-check añadidos.
- [x] Documentación: `spec.md` (RF-05/CA-03 supersedidos, copy de CA-04 ajustado, RF-18..20/CA-18..20), `plan.md` y `tasks.md` con Hito 3.2; `docs/project-context.md`, `MEMORY.md` y `docs/history.md` con decisión A/A, sin backfill y CTA opcional. Hitos 4 y 5 intactos.
- [x] Validación REAL (2026-11-22, todos EXIT 0): `makemigrations catalog --name eliminar_stock_disponible --dry-run` → `Remove field stock from variantetalla` y `Alter field activo on variantetalla`; `makemigrations ...` → archivo `0006` creado; `migrate catalog` → `Applying catalog.0006_eliminar_stock_disponible... OK`; `makemigrations --check --dry-run catalog` → `No changes detected in app 'catalog'`; `check` → `System check identified no issues (0 silenced).`; `test backend.catalog` → `Ran 45 tests in 85.139s` / `OK`; `npm run lint` → sin findings; `npm run build` → `✓ 37 modules transformed.`, `✓ built in 1.69s`.
- [x] Smoke REAL sobre BD de desarrollo: `Adidas adizero` (`slug=zapatilla`) sigue existiendo con variante `39` activa, sin backfill ni reseed; `/api/products/zapatilla/` → 200, sin `stock` ni `disponible` y tallas `[['id', 'talla']]`; `/api/products/talla=39` → 200/`count=1`; `talla=99` → 200/`count=0`; listado sin claves prohibidas. `Client(SERVER_NAME='localhost')` para no tocar `ALLOWED_HOSTS` (Hito 4). Sin navegador: no hubo validación visual; no existe `npm test`.

**Evidencia de cierre Hito 3.2:** 45/45 tests backend; migración `0006` aplicada; lint/build en verde; producto manual conservado; Hito 4/5 intactos.

> **Nota de alcance:** la evidencia previa citaba un `Producto.stock` que no existe en el esquema (`0001` solo creó `VarianteTalla.stock`); la migración elimina ese único campo y no inventa operaciones sobre `Producto`. Tampoco se modificó `views.py`: el filtro por talla ya usaba `activo=True`.

## Hito 4 — Hardening y despliegue (EN PAUSA)

> **Hito 5 ejecutado con Hito 4 en pausa:** no se tocaron `settings.py`, secretos, `DEBUG`, `ALLOWED_HOSTS`, CSRF/CORS, R2 ni despliegue. Las tareas de este hito siguen `[ ]`.

> **Mejora registrada de la revisión del Hito 1 (solo texto, requiere aprobación):** valorar llevar a BD la restricción "una imagen principal por producto", hoy solo en `clean()`. La nota sobre `Producto.disponible` quedó resuelta en Hito 3.2: el campo ya no existe. No modifica el estado del Hito 1 (completado y verificado).

- [ ] Mover secretos a entorno: `DEBUG=False`, `SECRET_KEY`, `ALLOWED_HOSTS`, cookies `Secure`.
- [ ] Configurar `CSRF_TRUSTED_ORIGINS` y CORS para los subdominios reales aprobados.
- [ ] Desplegar frontend Vite estático en Cloudflare, Django/DRF en VPS, PostgreSQL y R2 con dominio propio; Cloudflare DNS/CDN/WAF.
- [ ] Verificar HTTPS, ausencia de secretos versionados y prueba de humo manual de catálogo/admin.
- [ ] Validar: `.\venv\Scripts\python.exe manage.py check --deploy` y `cd frontend && npm run build`.
- [ ] Registrar resultados y esperar aprobación para Hito 5 (si se decide).

## Hito 5 — Landing con hero por frames (completado el 2026-11-22)

- [x] Medir el MP4 y detenerse ante el presupuesto: `video-drako.mp4` = 4.294.387 bytes / 10,026667 s > 1.500.000 bytes. El usuario aprobó el fallback a frames, por lo que se reanudó sin instalar nada.
- [x] Generar con `ffmpeg` ya instalado `frontend/public/hero/poster.webp` + `frame-001.webp`…`frame-047.webp` (48 estados, 960×540, WebP q70). Total medido **1.019.236 bytes** ≤ 1.500.000. El MP4 se conserva como fuente; la UI no usa `<video>`.
- [x] Implementar `Hero.tsx` con `<img>` y `useHeroFrames`: scrub scroll→frame con `rAF`, `scroll` pasivo, parallax acotado a 16 px móvil / 40 px desktop y precarga del siguiente frame. Sin audio, controles ni botón de pausa.
- [x] Implementar `useReveal.ts` con `IntersectionObserver` + `MutationObserver`; con `prefers-reduced-motion` o sin soporte, todo queda visible. `useDestacados.ts` consume `listarProductos('')` y devuelve hasta 3 productos reales o `[]`.
- [x] Integrar en `CatalogoPage.tsx`: `<Hero>`, `<ExplorarLanding>` con `CategoriasRapidas`, `MarcasStrip` y `Destacados`, y catálogo actual bajo `<section id="catalogo">`; `h1` bajado a `h2`; CTA “Ver catálogo” y chips con scroll; filtros/paginación/estados intactos.
- [x] Tema oscuro urbano en `index.css`: tokens, `color-scheme: dark`, glow sutil `.25–.35`, botones gradiente/borde crema/halo rosa/disabled sin glow, foco crema, pastillas cremas para logos con nombre visible, área de imagen clara, estilos admin oscuros y reduced-motion. Sin `invert` global.
- [x] Validación REAL (todos EXIT 0): `Get-Command ffmpeg` → `ffmpeg.exe`; `(Get-ChildItem .\frontend\public\hero -File | Measure-Object Length -Sum).Sum` → `1019236`; `cd frontend && npm run lint` → sin findings; `cd frontend && npm run build` → `✓ 45 modules transformed.`, `✓ built in 812ms`. Smoke estático: 0 coincidencias de `video|autoPlay|controls|Pausar|boton--pausa`; presentes `IntersectionObserver`, `prefers-reduced-motion`, `addEventListener('scroll', … { passive: true })`, `requestAnimationFrame`; un solo `<h1>` en la ruta `/`.
- [x] Registrar resultados, riesgo residual y limitaciones; cerrar Hito 5 sin avanzar a Hito 4.

**Evidencia de cierre Hito 5:** 48 archivos / 1.019.236 bytes, lint/build EXIT 0, sin `<video>` en UI. **Sin validación visual** (no hay navegador/MCP); no existe `npm test`. Riesgo WCAG 2.2.2 por movimiento automático queda descartado al no reproducir el MP4; queda el riesgo de no haber inspeccionado contraste real en navegador.

## Hito 6 — Sin marcas públicas y categorías por estilo (completado el 2026-11-25)

> **Hito 4 sigue EN PAUSA:** no se tocaron `settings.py`, secretos, `DEBUG`, `ALLOWED_HOSTS`, CSRF/CORS, R2 ni despliegue. Las tareas de Hito 4 siguen `[ ]`.

- [x] Decisión registrada en `spec.md`/`plan.md`: `Marca` y `/api/admin/marcas/` son procedencia interna; se retiran `/api/marcas/`, los campos de marca públicos, el filtro `marca=`, el carrusel y los enlaces “Marcas”. Supersede RF-09/13/14/16/20, RNF-03, CA-08/11/12/13/14/15/18 y lo correspondiente a Hitos 3.1/3.2/5.
- [x] Backend: `EstiloProducto` con `CASUAL`/`DEPORTIVO`, `Producto.estilo` con default `CASUAL`, migración `0007_estilo_producto.py` sin tocar `0001`–`0006`; `__str__` sin marca; filtro `estilo=` validado; `marca=` y `select_related('marca')` retirados del contrato público; `MarcaViewSet` público eliminado; admin/API admin etiquetados como procedencia interna con `estilo`.
- [x] Datos y assets: 7 SVG movidos de `frontend/public/marcas/` a `backend/catalog/recursos/marcas/` (fuera de staticfiles); `importar_marcas` actualizado e idempotente; fotos y `PUMA-NEYMAR-NEGRA-BLANCA.jpg` conservados; producto `zapatilla` renombrado de `Adidas adizero` a `Zapatilla urbana canela` sin borrar/reseedear ni alterar slug, precio, tallas o imagen.
- [x] Frontend público: `types.ts`/`api.ts` sin `Marca`, `marca`, `marca_slug`, `marca_logo`, `listarMarcas()` ni `marca=`; `Filtros.tsx` con selector accesible de estilo; `CatalogoPage.tsx` parsea `estilo=` y muestra chip removible; `MarcasStrip.tsx` eliminado; `CategoriasRapidas.tsx` con género + estilo; `Header.tsx`/`Footer.tsx` sin enlaces de marca y con ancla `#categorias`; tarjeta/detalle muestran estilo/color/tipo; `index.css` podado y adaptado.
- [x] Frontend admin: `AdminProductos.tsx` con selector de estilo, “Procedencia (interno)” y sin búsqueda local por marca; `AdminImagenes.tsx` sin marca en la opción; `AdminApp.tsx` con pestaña “Procedencia”; `AdminMarcas.tsx` y `apiAdmin.ts` mantienen el CRUD interno.
- [x] Tests backend actualizados/añadidos: contrato público sin claves de marca en listado y detalle (`/api/products/zapatilla/`), `marca=` no filtra, `estilo=casual` filtra y valor inválido → 400, `/api/marcas/` → 404, `/api/admin/marcas/` 403 anónimo/no-staff y CRUD staff, migración `0007`, idempotencia de importación tras mover SVG y `__str__` sin marca.
- [x] Validación REAL (todos EXIT 0): `.\venv\Scripts\python.exe manage.py check` → `System check identified no issues (0 silenced).`; `manage.py migrate` → `catalog.0007_estilo_producto... OK`; `manage.py makemigrations --check --dry-run catalog` → `No changes detected in app 'catalog'`; `manage.py test backend.catalog` → `Ran 49 tests in 69.339s` / `OK`; `manage.py importar_marcas` → `0 creadas, 7 actualizadas, 7 esperadas`; `cd frontend && npm run lint` → sin findings; `npm run build` → `✓ 47 modules transformed.`, `✓ built in 2.77s`.
- [x] Smoke con Django Client (`SERVER_NAME='localhost'`): `/api/products/` 200/`count=1` con claves `color_nombre`, `color_secundario`, `estilo`, `genero`, `id`, `imagen_principal`, `nombre`, `precio_cop`, `slug`; `/api/products/zapatilla/` 200 sin claves de marca; `estilo=casual` 200/`count=1`; `marca=nike` 200/`count=1`; `/api/marcas/` 404; `/api/admin/marcas/` anónimo 403.
- [x] Registrar resultados y limitaciones; cerrar Hito 6 sin avanzar a Hito 4.

**Evidencia de cierre Hito 6:** 49/49 tests backend, 6 comandos de validación EXIT 0, 7 marcas importadas desde ruta privada, producto manual renombrado y contrato público sin marcas. **Sin validación visual** (no hay navegador/MCP); no existe `npm test`. Contraste ≥ 4.5:1 inferido de tokens CSS, no inspeccionado en navegador.

## Hito 7 — Dashboard integrado de productos (completado el 2026-11-26)

> **Hito 4 sigue EN PAUSA:** no se tocaron `settings.py`, secretos, `DEBUG`, `ALLOWED_HOSTS`, CSRF/CORS, R2 ni despliegue. Ningún archivo de `backend/` fue modificado.

- [x] Decisiones y supersedencia registradas en `spec.md`/`plan.md`: RF-21..RF-23, CA-21..CA-23, RNF-09; RF-18 y RF-12(parcial) supersedidos, CA-19/CA-20 reexpresados, RF-19/RF-17/CA-18 vigentes.
- [x] `tallas.ts`: `TALLAS_ALTA = TALLAS_CO` para el alta; `TALLAS_US`, `tallasPorEscala`, `esTallaCatalogo` y `OTRA_TALLA` conservados.
- [x] `useProductoEditor.ts`: borrador en memoria con `marca_slug` vacío, `activo=false` en alta, carga de catálogos, `alternarTalla` y `marcarTodas` restringido a `TALLAS_ALTA`.
- [x] `useGuardadoProducto.ts`: guardado compuesto producto → tallas → imágenes, `sincronizarTallas` idempotente GET + POST/PATCH, `idGuardado`, resultados por recurso, `reintentar(pendientes)` sin duplicar producto/imágenes ya creadas y `publicar(id)` explícito.
- [x] `ProductoEditor.tsx`: único `<form>` del dashboard con secciones Datos/Categorías/Tallas/Imágenes, progreso lateral ≥1024px, roles `status`/`alert`, botón «Publicar / Activar» y reintento de pendientes.
- [x] `SeccionCategorias.tsx`, `SeccionTallas.tsx`, `SeccionImagenes.tsx`: fieldsets Género/Estilo, multi-check CO con «Todas»/`aria-pressed`/contador, archivos pendientes y paneles embebidos sin `<form>` propio.
- [x] `AdminVariantes.tsx` y `AdminImagenes.tsx`: paneles controlados reutilizables; «Otra» y edición principal conservadas; rutas `/admin-react/variantes` e `/admin-react/imagenes` como rescate con «Volver a Productos».
- [x] `AdminProductos.tsx`: orquestador del dashboard; tabla/búsqueda conservadas; sin botones de gestión separada; no autoactiva al guardar tallas/imágenes.
- [x] `AdminApp.tsx`: nav principal solo Productos/Procedencia/Tipos; borrador en memoria sin `sessionStorage`; deep-links de rescate con redirección coherente; sin `key={productoId}` que desmonte el editor al guardar.
- [x] `index.css`: bloque Hito 7 con grid responsive, fieldset/legend, foco 3 px, objetivos ≥44 px, `aria-live`, estados de guardado y `prefers-reduced-motion` sin glow/transform.
- [x] Documentación operativa actualizada: `MEMORY.md` y `docs/project-context.md` con estado y validación del Hito 7.
- [x] Validación REAL (2026-11-26, todos EXIT 0): `npm run lint` → `> oxlint` sin findings; `npm run build` → `✓ 53 modules transformed.`, `✓ built in 2.21s`; `manage.py check` → `System check identified no issues (0 silenced).`; `manage.py makemigrations --check --dry-run catalog` → `No changes detected in app 'catalog'`; `manage.py test backend.catalog` → `Ran 49 tests in 85.150s` / `OK`, `Found 49 test(s).`
- [x] Smoke REAL con Django Client sobre BD de prueba aislada y CSRF real: 403 anónimo; alta staff con `genero`/`estilo`/`activo=False`; tallas CO + «Otra» + `9 US`; imagen multipart; Publicar → `activo=True`; API pública sin claves de marca y con `estilo`; `talla=39` → `count=1`; `talla=9 US` → `count=1`; «Todas» no altera US/Otra. Salida: `SMOKE HITO 7 OK: 403 anónimo, alta inactiva con género/estilo, CO+Otra+US, imagen multipart, publicar, API pública y filtros CO/US.`
- [x] Checks estáticos: un solo `<form>` en vista Productos; nav sin «Tallas»/«Imágenes»; `Filtros.tsx` con `TALLAS_US`; sin `sessionStorage` en `frontend/src/admin/`.
- [x] Registrar resultados y limitaciones; cerrar Hito 7 sin avanzar a Hito 4.

**Evidencia de cierre Hito 7:** lint/build + check/makemigrations/tests en verde (49/49), smoke HTTP integral superado, dashboard integrado y navegación reducida. **Sin validación visual** (no hay navegador/MCP); no existe `npm test`. Hito 4 permanece en pausa.

> **Corrección del Reviewer (2026-11-26, intento 1, sin cambiar el alcance):** se resolvieron los 5 defectos reportados, sin tocar backend/migraciones/contrato HTTP/dependencias. (1) `AdminImagenes.tsx`: 0 `required` en los controles del panel embebido en el dashboard; sigue la validación manual de archivo y texto alternativo. (2) `useGuardadoProducto.ts`: `idGuardado` se reutiliza también en `guardar()` (upsert), `guardar`/`publicar`/`reintentar` comparten `enVueloRef` anti-doble clic y `AdminProductos.tsx` bloquea «Guardar» si hay id con pendientes. (3) `AdminApp.tsx` eleva `archivos`, `idGuardado`, `resultados` y `pendientes`; ir al rescate y volver conserva la cola sin `sessionStorage`; `reintentar` recalcula `args` desde el estado actual. (4) `guardarPrincipal` restaura `es_principal:true` en la anterior si falla el segundo PATCH. (5) «Publicar / Activar» queda deshabilitado con pendientes y no cierra el editor si queda cualquier resultado fallido; `reintentar(['publicar'])` sigue funcional. No se cambió el historial del navegador: `rreplaceState` en «Volver» ya deja la entrada previa en Productos y `pushState` lo llevaría al rescate.

**Verificación de la corrección (2026-11-26, todos EXIT 0):** `npm run lint` → `> oxlint` sin findings; `npm run build` → `✓ 53 modules transformed.`, `✓ built in 953ms`; `manage.py check` → `System check identified no issues (0 silenced).`; `manage.py makemigrations --check --dry-run catalog` → `No changes detected in app 'catalog'`; `manage.py test backend.catalog` → `Ran 49 tests in 89.692s` / `OK`, `Found 49 test(s).`; smoke aislado `SMOKE HITO 7 OK: 403 anónimo, alta inactiva con género/estilo, CO+Otra+US, imagen multipart, publicar, API pública y filtros CO/US.` Checks estáticos: un solo `<form>` en Productos, nav sin Tallas/Imágenes, `Filtros.tsx` con `TALLAS_US`, sin `sessionStorage`, `enVueloRef`/`anteriorDesmarcada` presentes y `let id = base.idGuardado`. **Sin validación visual** (no hay navegador/MCP); no existe `npm test`.

> **Corrección del Reviewer (2026-11-26, intento 2, re-revisión previa APROBADA; sin tocar backend ni dependencias):** (1) `AdminVariantes.tsx`: se quitó el `required` condicional de «Escribe la talla»; `ProductoEditor.tsx` usa `noValidate` y 0 `required` en sus controles, con validación manual en `AdminProductos.tsx` (`validarFormulario()`) y la validación existente de «Otra» (no vacío, ≤20) vía `role="alert"`. (2) `AdminImagenes.tsx`: en `modo === 'dashboard'` se encola archivo + texto alternativo en `archivosPendientes` antes de crear el producto; el botón «Añadir a la carga» ya no exige `productoId` en ese modo y la rama de rescate conserva su validación. `SeccionImagenes.tsx` aclara el copy. `useGuardadoProducto.ts` ya subía las imágenes tras crear el producto y filtra por `imagen.id === undefined`, asignando el id devuelto para no reenviarlas en guardados/reintentos posteriores. El estado de archivos sigue elevado en `AdminApp` y sobrevive al rescate.

**Verificación intento 2 (2026-11-26, todos EXIT 0):** `npm run lint` → `> oxlint` sin findings; `npm run build` → `✓ 53 modules transformed.`, `✓ built in 924ms`; `manage.py check` → `System check identified no issues (0 silenced).`; `manage.py makemigrations --check --dry-run catalog` → `No changes detected in app 'catalog'`; `manage.py test backend.catalog` → `Ran 49 tests in 76.987s` / `OK`, `Found 49 test(s).`. Smoke aislado con BD de prueba y storage temporal: `SMOKE HITO 7 R2 OK: imágenes encoladas con productoId=null, subidas una sola vez tras crear el producto, activo=False.` Chequeo estático: 0 `required` en `ProductoEditor.tsx`/`AdminVariantes.tsx`/`AdminImagenes.tsx` (solo quedan en Login/Marcas/Tipos, fuera del form único); botón de carga habilitado en dashboard con `productoId===null`; `archivosPendientes` en `AdminApp`; `filter((imagen) => imagen.id === undefined)` + `imagen.id = creada.id`. **Sin validación visual** (no hay navegador/MCP); no existe `npm test`.

> **Próximo paso:** solo con aprobación explícita del usuario, re-revisar el Hito 7 o continuar con el Hito 4. No iniciar ningún otro hito sin esa aprobación.

## Hito 8 — Panel admin 100% centralizado en Productos/Tipos (completado el 2026-11-26)

> **Alcance aprobado:** todo en Productos/Tipos; sin procedencia/slug en UI/payload; auto-slug/auto-marca interna en backend (sin migración, sin crear marcas); rutas legacy redirigidas; logo Drako en login/cabecera; sin tocar modelos/migraciones/views públicas/urls Django/contrato público/dependencias.

- [x] Backend ProductoAdminSerializer: marca_slug opcional; alta autoasigna marca determinística `Marca.objects.order_by('id').first()` o error claro en marca_slug; update conserva marca; slug autogenerado desde nombre con sufijo único excluyendo instancia; slug no regenerado en update sin cambio.
- [x] Frontend admin: nav solo Productos/Tipos de producto; AdminMarcas.tsx eliminado; marca/marca_slug/marca_logo eliminados de apiAdmin.ts y flujos UI; ProductoEditor sin slug/procedencia/rescate; useProductoEditor sin marcas/slug; AdminProductos sin columna procedencia ni payload slug/marca.
- [x] Paneles embebidos: AdminVariantes.tsx y AdminImagenes.tsx exportan solo PanelVariantes/PanelImagenes; AdminApp.tsx redirige /admin-react/variantes|imagenes|marcas a /admin-react/productos con 
replaceState; sin pantallas/wrappers legacy ni Volver a Productos.
- [x] Cadenas prohibidas limpiadas en frontend/src/admin/: 0 Abrir panel avanzado, panel avanzado, acceso de rescate, Volver a Productos, Procedencia.
- [x] Logo Drako: /logo-drako.jpeg en AdminLogin.tsx y cabecera AdminApp.tsx, con .brand__logo, alt="", width/height, loading="eager", decoding="async", wordmark visible DRAKO SHOES; una sola aparicin por vista.
- [x] CSS: .admin-login__marca flex con brand, .admin-header__texto, limpieza .admin-header__ds; reutiliza .brand__logo y tokens existentes.
- [x] Tests backend:  est_admin_api.py actualizado para alta sin slug/marca, auto-slug/auto-marca, sin marcas internas => error marca_slug, update no regenera slug.
- [x] Docs: spec.md, plan.md,  asks.md, docs/project-context.md, MEMORY.md, docs/history.md actualizados con Hito 8 y supersedencias.

**Validación REAL (2026-11-26):** ver sección final del reporte de implementación.

## Hito 9 — Tallas literales en el alta y filtro público (completado el 2026-11-27)

> **Hito 4 sigue EN PAUSA:** no se tocaron `settings.py`, secretos, `DEBUG`, `ALLOWED_HOSTS`, CSRF/CORS, R2 ni despliegue. RF-27/CA-27 se añaden; RF-17 parcial, RF-22/CA-22 parciales, CA-23 matizado, CA-24/25 parciales. La codificación preexistente del Hito 8 no se repara en este hito.

- [x] RF-27 / `useProductoEditor.ts`: `form.tallasPersonalizadas`, `tallasDisponibles` derivado sin mutar `TALLAS_ALTA`, normalización y validación (no vacío, ≤20 tras trim, duplicado CO/US/literal insensible a mayúsculas/espacios), alta marcada, `quitarTallaPersonalizada`, dedupe en `alternarTalla`, `marcarTodas` sobre `tallasDisponibles` e hidratación en `formularioDesde` de literales activas no-CO sin incluir US.
- [x] RF-27 / `SeccionTallas.tsx`: mini-form debajo del grid como único punto de alta, checkbox dinámico, «Quitar talla X», `role="status"` con contador `n de N`, foco al checkbox nuevo, `aria-pressed` en «Todas las tallas» y error en línea con `aria-invalid`/`aria-describedby`. `ProductoEditor.tsx` y `AdminProductos.tsx` propagan las props; `argsActuales().tallas` sigue siendo `form.tallasSeleccionadas`.
- [x] RF-27 / `useGuardadoProducto.ts`: `sincronizarTallas` y el fallback de `tallasPendientes` iteran `tallasDisponibles` antes que `TALLAS_ALTA`; el upsert con `idGuardado` evita duplicar producto en reintentos. `AdminVariantes.tsx` conserva su ruta de alta heredada para US/Otra.
- [x] RF-27 / persistencia: solo `VarianteTalla` activa del producto; sin catálogo global, modelo, migración ni endpoint nuevo; sin tocar `ProductoAdminSerializer`, `/api/admin/variantes/` ni la lógica de publicación.
- [x] CA-27 / público: `ProductoList.tallas: Talla[]`; `ProductoListSerializer` publica `tallas` activas (`id`/`talla`) y `ProductoDetailSerializer` lo hereda; `CatalogoPage.tsx` recorre todas las páginas sin filtros con fetch cancelable y fallback CO/US; `Filtros.tsx` añade `<optgroup label="Otras tallas">` dedupado; `leerFiltros` admite literales no vacías de ≤20 caracteres tras trim.
- [x] CA-27 / backend: tests de listado con activas y sin inactivas, `?talla=39.5`, talla en página 2 y contrato sin `stock`/`disponible`/marcas; `views.py` intacto.
- [x] CA-27 / validación REAL (2026-11-27, todos EXIT 0): `npm run lint` sin findings; `npm run build` → `✓ 52 modules transformed.`, `✓ built in 3.43s`; `manage.py check` → `System check identified no issues (0 silenced).`; `manage.py makemigrations --check --dry-run catalog` → `No changes detected in app 'catalog'`; `manage.py test backend.catalog` → `Ran 57 tests in 121.065s` / `OK`.
- [x] CA-27 / smoke HTTP con `django.test.Client` sobre BD aislada: `SMOKE HITO 9 OK: alta admin con talla literal 39.5 -> variante activa; GET /api/products/ con tallas incluye 39.5; ?talla=39.5 count=1; desmarcar oculta sin borrar; duplicado exacto 400; >20 caracteres 400.`
- [x] CA-27 / checks estáticos: `TALLAS_ALTA = TALLAS_CO` intacto; `marcarTodas` y `sincronizarTallas` usan `tallasDisponibles`; `Filtros` no muta constantes; 0 textos de rescate reintroducidos.
- [x] Documentación operativa actualizada con RF-27/CA-27 y supersedencias; sin avanzar a otro hito.

**Evidencia de cierre Hito 9:** lint/build + check/makemigrations/tests en verde (57/57), smoke integral superado y contrato público ampliado sin claves de marca/stock/disponible. **Sin validación visual** (no hay navegador/MCP); no existe `npm test`.

> **Próximo paso:** detenerse a la espera de aprobación explícita; no reanudar Hito 4 ni iniciar la reparación de codificación del Hito 8 sin aprobación separada.

## Hito A — Combinaciones de color como única fuente de verdad (completado el 2026-11-27)

> **Alcance aprobado:** uno o varios colores por producto con principal exacta, etiqueta libre validada, imágenes por combinación y contrato público/admin derivado. Sin tocar el selector público/WhatsApp ni `ProductoDetailPage.tsx` (Hito B), sin dependencias nuevas y sin Hito 4.

- [x] Modelos: `CombinacionColor` con `producto`, `nombre` (≤60, sin choices), `es_principal`, `orden`, `clean()` de trim/colapsar, duplicado case-insensitive y principal única; constraints `catalog_combinacion_principal_unica`, `catalog_combinacion_nombre_unica_producto` y `catalog_imagen_principal_por_combinacion`.
- [x] `Imagen.combinacion` nullable, rescate legacy con `combinacion=null`, validación de producto y principal por combinación; `Producto` sin columnas de color.
- [x] Migración `0008_combinaciones_color.py`: `CreateModel`, `AddField`, constraints, `RunPython` idempotente desde `color_nombre`, `RemoveField` de colores y `reverse_code=noop`.
- [x] Serializers públicos: `color_nombre` e `imagen_principal` derivados de la principal; `combinaciones[]` en listado y detalle con `imagenes[]`; sin `color_secundario`; `source='combinaciones_color'` corregido.
- [x] Filtro público `?color=` sobre `combinaciones_color__nombre__iexact` con `distinct()`; prefetch ampliado; sin cambios de paginación ni orden.
- [x] API admin: `/api/admin/combinaciones/` con filtro `?producto=` y borrado protegido de la principal única; `combinaciones` en producto y `combinacion` en imagen; `/api/admin/imagenes/?producto=&combinacion=`; `IsAdminUser` + sesión/CSRF existentes.
- [x] Serializers admin con validación manual y `get_unique_together_validators() -> []` para no arrastrar constraints condicionales de DRF al `full_clean()`.
- [x] Admin Django: búsqueda por combinaciones y gestión de `CombinacionColor`/`Imagen` sin doble fuente de verdad.
- [x] Tests backend: modelos, constraints, backfill, contrato público, filtro canónico, permisos y CRUD admin; `Ran 63 tests in 69.891s` / `OK`.
- [x] Frontend admin: tipos actualizados, `SeccionCombinaciones.tsx` nuevo, `ProductoEditor.tsx` integrado, búsqueda/validación en `AdminProductos.tsx`, imágenes por combinación en `AdminImagenes.tsx`/`SeccionImagenes.tsx`, FormData con `combinacion` y sincronización combinaciones → tallas → imágenes en `useGuardadoProducto.ts`.
- [x] CSS: estilos `.admin-combinaciones__lista`, `.admin-combinaciones__item`, `.admin-combinaciones__cabecera`, `.admin-combinaciones__imagenes` reutilizando tokens existentes.
- [x] Documentación: bloques limpios UTF-8/LF en `spec.md`, `plan.md`, `tasks.md`, `docs/project-context.md`, `MEMORY.md` y `docs/history.md`; decisiones 14/15 y RF-15/17/CA-04/13 supersedidas, RF-07/RF-03 matizados.

**Validación REAL (2026-11-27, todos EXIT 0):** `manage.py check` sin issues; `makemigrations --check --dry-run catalog` sin cambios; `migrate` → `catalog.0008_combinaciones_color... OK`; `test backend.catalog --verbosity 1` → `Found 63 test(s).` / `Ran 63 tests in 69.891s` / `OK`; `npm run lint` sin findings; `npm run build` → `✓ built in 652ms`. Smoke: `SMOKE publico 200 1` con `combinaciones` y sin `color_secundario`, `SMOKE blanco 200 0`, `SMOKE admin-anon 403`, `SMOKE backfill zapatilla [('Negro', True)] [1]`. **Sin validación visual** (sin navegador/MCP); no existe `npm test`.

- [x] Corrección automática (intento 1): `sincronizarCombinaciones()` envía promociones/altas `es_principal:true` antes que las demociones; sin cambios en el serializer ni en la regla de principal exacta. Regresión backend con el orden del editor y smoke: `SMOKE HITO A CORRECCION OK: editor democion->promocion 400 (backend autoridad); lote corregido estados=[200, 200, 201]; principales=[6] (una; sin 400 en el lote).`
- [x] Observaciones menores: RF-A5 ajustado al shape real, `color_secundario` marcado como supersedido en `docs/project-context.md` y aviso al quitar la principal con el nombre de la nueva. Revalidación EXIT 0: `check`, `makemigrations --check --dry-run catalog`, `test backend.catalog` → `Ran 64 tests in 135.947s` / `OK`, `npm run lint`, `npm run build` → `✓ built in 5.49s`.

> **Próximo paso:** detenerse a la espera de aprobación explícita para Hito B u otra tarea; no reanudar Hito 4 ni reparar la codificación del Hito 8 sin aprobación separada.

