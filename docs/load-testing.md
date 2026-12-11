# Pruebas de carga — Catálogo Drako

Documento operativo para sembrar datos de prueba, levantar un servidor
prod-like y ejecutar Locust contra local o Railway staging. **No usar contra
producción ni contra datos reales.**

- Tooling dev-only: `locust` y `waitress` NO son dependencias de la app y no se
  añaden a `backend/requirements.txt`.
- Este documento no ejecuta pruebas ni seeds por sí mismo: solo describe los
  comandos y criterios.
- Referencias de comportamiento real: paginación/filtros en
  `backend/catalog/views.py:16-99`, selector de tallas por endpoint único
  `/api/product-tallas/` con caché de módulo en
  `frontend/src/components/CatalogoPage.tsx` y variables de entorno de Django en
  `backend/settings.py:49-55`.

## 1. Requisitos e instalación del tooling

Requisitos:

- Windows con PowerShell y el `venv` del repositorio.
- Python 3.12.6 y dependencias de la app ya instaladas.
- Acceso a una base de datos de prueba y, si aplica, a un bucket R2 de staging.

Instalación del tooling de carga (solo en el venv local):

```powershell
.\venv\Scripts\python.exe -m pip install -r scripts\load\requirements-load.txt
```

Verificación:

```powershell
.\venv\Scripts\locust.exe --version
.\venv\Scripts\python.exe -c "import waitress; print(waitress.__version__)"
```

`scripts/load/requirements-load.txt` usa rangos conservadores (`locust>=2.20,<3`
y `waitress>=3.0,<4`). No se fijan versiones exactas no verificadas en este
repositorio.

## 2. Sembrar datos de prueba (`seed_carga`)

El comando crea datos deterministas con prefijo `carga-` en slug y nombre
(`Carga Producto 0001`, ...), reutiliza un tipo de producto y una marca de
prueba, y respeta las constraints de combinación principal única e imagen
principal por combinación.

### 2.1 Apuntar a una base de prueba

`seed_carga` escribe en la base configurada por `DATABASE_URL` (o por
`POSTGRES_*`). Antes de sembrar, define explícitamente una BD de prueba:

```powershell
$env:DATABASE_URL='postgresql://usuario:clave@127.0.0.1:5432/drako_carga'
```

Advertencias:

- No ejecutar contra la BD de producción ni contra datos que no se puedan
  perder.
- Con `USE_R2=1`, las imágenes se escriben en el bucket configurado. Usa un
  bucket/prefijo de staging, nunca el de producción.
- `--clear` elimina solo productos con slug que empieza por `carga-`; el tipo y
  la marca de prueba se conservan. **No borra archivos del storage**: las filas
  de imagen desaparecen por cascada, pero los archivos pueden quedar huérfanos.

### 2.2 Comandos

Ver el plan sin escribir nada (`--dry-run` no escribe en BD ni en storage, pero
sí necesita conexión y lectura de la BD: ejecuta un `SELECT COUNT` de productos
`carga-*` para reportar el estado actual):

```powershell
.\venv\Scripts\python.exe manage.py seed_carga --dry-run --productos 5
```

Sembrar con los valores por defecto (500 productos, 10 tallas, 2 combinaciones,
1 imagen por combinación, seed 1234):

```powershell
.\venv\Scripts\python.exe manage.py seed_carga --confirm
```

Sembrar un volumen pequeño para smoke:

```powershell
.\venv\Scripts\python.exe manage.py seed_carga --confirm --productos 50 --variantes 8 --combinaciones 2 --imagenes 1
```

Limpiar solo los productos de carga (requiere `--confirm`):

```powershell
.\venv\Scripts\python.exe manage.py seed_carga --clear --confirm
```

Notas de comportamiento:

- Sin `--confirm` y sin `--dry-run`, el comando aborta con `CommandError`.
- `--clear` es modo limpieza: no vuelve a sembrar. Para limpiar y volver a
  sembrar, ejecuta `--clear --confirm` y luego `--confirm`.
- Si ya existen productos `carga-*`, un nuevo seed aborta para evitar mezclar
  lotes; limpia primero con `--clear --confirm`.
- Los datos son deterministas con `--seed` (default `1234`).
- `--dry-run` reporta productos, variantes, combinaciones e imágenes que
  crearía, además de avisar si ya hay datos `carga-*`. No escribe en BD ni
  storage, pero sí abre conexión y hace un `SELECT COUNT` sobre la BD
  configurada.
- `--combinaciones 0` con `--productos > 0` se rechaza con `CommandError`: cada
  producto necesita al menos una combinación principal.
- Las tallas sembradas son solo de escala colombiana (CO) y los productos se
  crean con `escala_talla='CO'` para mantener la coherencia.

## 3. Levantar servidor local

### 3.1 `runserver` solo para validar scripts

`runserver` es monohilo/multihilo de desarrollo y **no mide concurrencia real**.
Úsalo únicamente para comprobar que el `locustfile` autentica y navega:

```powershell
.\venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

### 3.2 Waitress (WSGI prod-like en Windows)

En Windows `gunicorn` no corre. Para una medición local más realista usa
`waitress` (instalado con el tooling de carga):

```powershell
$env:DJANGO_DEBUG='0'
$env:DJANGO_SECRET_KEY='cadena-larga-solo-para-local-no-produccion'
$env:DJANGO_ALLOWED_HOSTS='127.0.0.1,localhost'
$env:DATABASE_URL='postgresql://usuario:clave@127.0.0.1:5432/drako_carga'
.\venv\Scripts\waitress-serve.exe --listen=127.0.0.1:8000 backend.wsgi:application
```

Aclaraciones:

- Con `DJANGO_DEBUG=0`, Django deja de servir `/media/`; la API JSON sigue
  respondiendo, pero las URLs de imagen local pueden dar 404. Para medir
  imágenes reales usa R2 de staging o `DEBUG=1` con `runserver` (menos
  representativo).
- `DJANGO_SECRET_KEY` y `DJANGO_ALLOWED_HOSTS` ahora se leen del entorno. No
  reutilices el secreto de producción.
- `CSRF_TRUSTED_ORIGINS` y cookies `Secure` siguen pendientes del Hito 4. Para
  pruebas locales HTTP y mismo host no hacen falta; para escenarios
  cross-origin/HTTPS puede ser necesario ajustarlos en ese hito.

## 4. Ejecutar Locust

Variables de entorno del journey:

| Variable | Default | Uso |
| --- | --- | --- |
| `HOST` | `http://127.0.0.1:8000` | Host por defecto del `locustfile`. |
| `PUBLIC_WEIGHT` | `9` | Peso relativo del journey público. |
| `ADMIN_WEIGHT` | `1` | Peso relativo del journey admin. |
| `ADMIN_USER` / `ADMIN_PASS` | vacío | Sin ambos, admin no se ejecuta. |
| `THINK_MIN` / `THINK_MAX` | `2` / `6` | Espera entre tareas (segundos). |
| `MAX_PAGES` | `0` | Tope de páginas del catálogo; `0` = sin tope. |
| `ADMIN_UPLOADS` | `0` | `1` sube una imagen PNG temporal por tarea admin. |
| `CLEANUP` | `0` | `1` elimina por API la fila de la imagen subida si `ADMIN_UPLOADS=1`; el archivo del storage puede quedar huérfano. |

### 4.1 UI web

```powershell
.\venv\Scripts\locust.exe -f scripts\load\locustfile.py --host http://127.0.0.1:8000
```

Abre `http://localhost:8089` y define usuarios/ramp-up desde la interfaz.

### 4.2 Headless

```powershell
.\venv\Scripts\locust.exe -f scripts\load\locustfile.py `
  --host http://127.0.0.1:8000 `
  --headless -u 20 -r 2 -t 10m
```

Con admin (credenciales solo en el entorno, nunca en el repo):

```powershell
$env:ADMIN_USER='admin_staging'
$env:ADMIN_PASS='<clave-solo-staging>'
$env:PUBLIC_WEIGHT='9'
$env:ADMIN_WEIGHT='1'
.\venv\Scripts\locust.exe -f scripts\load\locustfile.py `
  --host http://127.0.0.1:8000 `
  --headless -u 20 -r 2 -t 10m
```

Subida opcional de imágenes con limpieza:

```powershell
$env:ADMIN_UPLOADS='1'
$env:CLEANUP='1'
```

Advertencias:

- Si `ADMIN_USER`/`ADMIN_PASS` no están definidos, Locust registra un warning y
  elimina el journey admin (peso 0).
- El login admin debe devolver 200; si no, el `locustfile` falla con un mensaje
  claro. Verifica credenciales y `DJANGO_ALLOWED_HOSTS`.
- `ADMIN_UPLOADS=1` sin `CLEANUP=1` acumula filas e imágenes en el storage.
- `CLEANUP=1` solo borra la fila vía API (`DELETE /api/admin/imagenes/{id}/`);
  el archivo del storage puede quedar huérfano. En staging, limpia el
  bucket/carpeta al terminar o destruye el entorno.
- El journey público recorre las páginas del catálogo igual que el paginado
  real; el selector de tallas usa el endpoint único `/api/product-tallas/` con
  caché de módulo, así que no multiplica requests por página. Con 500 productos
  (12 por página) el paginado son ~42 requests por recorrido. Usa `MAX_PAGES`
  para acotar si hace falta.

## 5. Escenarios recomendados

Los valores son una guía inicial; ajústalos al baseline real de staging.

| Escenario | VUs | Ramp-up | Duración | Objetivo / criterio |
| --- | ---: | ---: | ---: | --- |
| Smoke | 5 | 1/s | 1-2 min | Valida login, rutas y agregación de Locust; 0 errores no esperados. |
| Baseline | 20 | 2/s | 10 min | Mide p95/p99 y recursos estables con el catálogo sembrado. |
| Esperado | 50 | 5/s | 15-20 min | Carga esperada de lanzamiento; error rate < 1 %, sin 5xx. |
| Pico | 100-150 | 10/s | 10 min | Absorbe campaña/pico; sin OOM/restarts y p95 dentro de objetivo. |
| Estrés | 200-1000 | 20-50/s | Hasta quiebre | Solo para encontrar el límite; no es criterio de aceptación. |
| Soak | 30 | 2/s | 30-60 min | Detecta fugas de memoria, conexiones DB y degradación sostenida. |

Criterios sugeridos por escenario (calibrar con baseline):

- Error rate total < 1 % y 0 respuestas 5xx inesperadas.
- p95 de listado de catálogo y detalle por debajo del objetivo acordado.
- RAM y CPU del servicio por debajo del 80 % sostenido.
- Sin reinicios ni OOM kills.
- Conexiones DB por debajo del 80 % del máximo del plan.
- Costo proyectado dentro del presupuesto de staging.

## 6. Guía Railway staging paso a paso

1. **Crear un entorno/proyecto separado de producción.** Nunca reutilices el
   proyecto Railway de prod ni su PostgreSQL. Nombra el proyecto, por ejemplo,
   `drako-staging`.
2. **Añadir PostgreSQL de staging.** Crea el servicio PostgreSQL dentro del
   proyecto staging y copia su `DATABASE_URL`.
3. **Crear el servicio web Django.** Conecta el repositorio. Nixpacks toma
   `.python-version` de la raíz (`3.12`, requerido por Django 6.1.3, que exige
   `>=3.12`) e instala dependencias siguiendo la cadena de requirements:

   ```text
   requirements.txt (raíz) -> backend/requirements-deploy.txt -> backend/requirements.txt
   ```

   El comando de arranque queda definido en `railway.json` (migraciones,
   estáticos y Gunicorn con `gthread`):

   ```text
   python manage.py migrate --noinput && python manage.py collectstatic --noinput && gunicorn backend.wsgi:application --bind 0.0.0.0:$PORT --worker-class gthread --workers 2 --threads 4 --timeout 120
   ```

   `gunicorn` es solo para Linux/Railway; **no funciona en Windows** (en local
   usa `waitress`).
4. **Configurar variables de entorno del servicio web:**

   - `DATABASE_URL`: la del PostgreSQL staging.
   - `DJANGO_DEBUG=0`.
   - `DJANGO_SECRET_KEY`: una clave propia de staging, distinta de prod.
   - `DJANGO_ALLOWED_HOSTS`: debe incluir el hostname exacto que Railway usa
     para el healthcheck (`<servicio>.up.railway.app`), además de cualquier
     dominio de staging. Si falta ese host, el healthcheck falla y el deploy se
     marca como caído.
   - `USE_R2=1` con bucket/prefijo de staging y sus `R2_*`; nunca el bucket de
     producción.
5. **Configurar Usage Hard Limit.** En el plan Hobby, fija un límite duro de
   gasto (por ejemplo, el tope del plan) para evitar cargos inesperados.
6. **Métricas a observar durante la prueba:** CPU, RAM, reinicios/OOM, egress,
   conexiones a PostgreSQL, latencias p50/p95/p99 y tasa de errores.
7. **Limpieza posterior:**
   - Ejecuta `seed_carga --clear --confirm` contra la BD staging (recuerda que
     no borra archivos del storage).
   - Si usaste R2, elimina los objetos del prefijo/bucket de staging.
   - Elimina el entorno/servicios de staging y revoca credenciales temporales.

Nota: como `CSRF_TRUSTED_ORIGINS` y cookies `Secure` están pendientes (Hito 4),
el panel admin cross-origin en HTTPS puede fallar. Para medir solo API usa el
`locustfile` (envía `Referer` del mismo host) o mantén mismo origen.

## 7. Criterios Go / Watch / No-Go (Hobby $5)

Los umbrales exactos deben calibrarse con el baseline. Propuesta inicial:

| Señal | Go | Watch | No-Go |
| --- | --- | --- | --- |
| Error rate | < 1 % | 1-2 % | > 2 % o 5xx sistémicos |
| p95 listado catálogo | ≤ 800 ms | 800-1200 ms | > 1200 ms |
| p95 detalle | ≤ 500 ms | 500-800 ms | > 800 ms |
| p95 admin listados | ≤ 800 ms | 800-1200 ms | > 1200 ms |
| RAM servicio | < 80 % | 80-90 % | > 90 % u OOM |
| CPU servicio | < 80 % | 80-90 % | > 90 % sostenido |
| Reinicios/OOM | 0 | 1 aislado | Repetidos |
| Conexiones DB | < 80 % del máximo | 80-90 % | Saturación/errores de conexión |
| Costo proyectado | ≤ $5/mes | Cerca del tope | Requiere subir de plan |

Decisión:

- **Go:** todos los criterios Go en el escenario esperado/pico y costo dentro
  del plan Hobby.
- **Watch:** uno o más criterios en Watch o costo cerca del tope; optimizar y
  repetir antes de lanzar.
- **No-Go:** cualquier criterio No-Go en el escenario esperado; no lanzar sin
  corregir cuello de botella o cambiar de plan.

## 8. Plantilla de reporte

```markdown
# Reporte de prueba de carga — Drako

- Fecha:
- Commit/rama:
- Entorno: local (waitress) / Railway staging
- Hardware/plan:
- Dataset: N productos, N variantes, N combinaciones, N imágenes, seed=
- Escenario: VUs=, ramp-up=, duración=
- Comando exacto:

## Resultados
- RPS:
- p50 / p95 / p99:
- Error rate / 5xx:
- Endpoints más lentos:

## Recursos
- CPU / RAM:
- Reinicios / OOM:
- Egress:
- Conexiones DB:

## Análisis
- Cuello de botella observado:
- Comparación con baseline:

## Decisión
- Go / Watch / No-Go:
- Acciones y riesgos:
```

## 9. Limitaciones y pendientes

- El catálogo real arranca con pocos productos (estado vigente: 3 productos);
  sin `seed_carga` no hay volumen representativo.
- El journey público recorre las páginas del catálogo, pero el selector de
  tallas usa el endpoint único `/api/product-tallas/` con caché de módulo en
  `CatalogoPage.tsx`, por lo que no añade requests por página; el costo del
  paginado sigue creciendo con el número de páginas.
- Los listados admin (`/api/admin/productos/`, `/api/admin/tipos-producto/`) no
  están paginados: con datasets grandes devuelven todo y pueden dominar el
  tiempo de serialización/memoria.
- `CSRF_TRUSTED_ORIGINS` y cookies `Secure` no están configurados (pendiente
  Hito 4). Esto limita pruebas cross-origin/HTTPS del admin.
- El endurecimiento de `settings.py` de este hito es mínimo: solo
  `DEBUG`, `SECRET_KEY` y `ALLOWED_HOSTS` por entorno. No sustituye el
  hardening completo de producción.
- `runserver` no sirve para medir concurrencia; `waitress` es una aproximación
  local en Windows. Gunicorn solo aplica en Linux/Railway.
- `seed_carga --clear` no borra archivos del storage; en R2 pueden quedar
  objetos huérfanos que generan costo. Límpialos manualmente si aplica.
- El seed no es idempotente sobre un lote existente: aborta si ya hay productos
  `carga-*`; limpia antes con `--clear --confirm`.
- No se ejecutaron pruebas de carga reales ni seeds reales al implementar este
  hito. Los umbrales de la sección 7 son propuestas a validar en staging.

## 10. Nota de resultados (staging, 2026-12-03)

Baseline medido en Railway Hobby contra el journey público (`MAX_PAGES=0`,
think 2-6 s, sin admin) con 200 productos `carga-producto-*` y 25 tallas:
10 VUs/2 min → 23.30 RPS, 0 fallos, p95 270 ms; 20 VUs/3 min → 43.42 RPS,
0 fallos, p95 380 ms; 50 VUs/5 min → 54.82 RPS, 0 fallos, p95 1100 ms.
`/api/product-tallas/` no fue ejercitado y las imágenes R2 no se cargan bajo
carga; evidencia en `scripts/load/results/staging_*`. Hard limit de Railway
aún pendiente.

Extensión del baseline (misma fecha, mismo journey público con `MAX_PAGES=0`):

- 100 VUs/5 min, spawn 20/s → 15,992 req, 0 fallos, 53.52 RPS, p50 1500 ms,
  p95 2900 ms, p99 3200 ms, max 3700 ms; endpoint catálogo p95 2900 ms. El
  servicio respondió 200 post-corrida.
- 200 VUs/5 min, spawn 40/s → 14,829 req, 0 fallos, 49.54 RPS, p50 3100 ms,
  p95 6800 ms, p99 7500 ms, max 8026 ms; catálogo p95 6800 ms. El servicio
  respondió 200 post-corrida.

Conclusión: el RPS se aplana en ~50-55 desde 50 VUs y la latencia crece fuerte;
una sola instancia actual no soporta 1k concurrentes. El catálogo concentra
~92 % del tráfico. La prueba no incluyó tallas ni imágenes R2. Evidencia en
`scripts/load/results/staging_100vu*` y `staging_200vu*`.

Pendiente: hard limit de Compute, métricas Railway, decidir la optimización
(workers/réplicas, caché, DB, CDN) y una prueba realista de 1k concurrentes.
