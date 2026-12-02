# Guía del proyecto para agentes

## Prioridades
1. Seguridad, privacidad y restricciones explícitas del usuario.
2. `docs/constitution.md` y decisiones de negocio vigentes en `docs/project-context.md`.
3. Spec y plan aprobados del trabajo actual.
4. Convenciones y código existente.

Si las fuentes se contradicen, detener el cambio afectado y solicitar aclaración; no inventar requisitos.

## Trabajo
- Estructura Django: las apps viven dentro del paquete del proyecto (`backend/<app>/`) y se importan como `backend.<app>`; no crear apps en la raíz del repositorio.
- Stack objetivo: React + TypeScript y Django REST Framework; detectar versiones, estructura, gestores y comandos reales antes de actuar.
- Planificar siempre. Usar SDD adaptativo: plan conversacional breve para cambios pequeños; spec/plan/tasks para trabajo moderado o complejo.
- El usuario aprueba el alcance antes de implementar. Si se requiere cambiar arquitectura, API, esquema, permisos o alcance no aprobado, detenerse y solicitar nueva aprobación.
- Ejecutar un hito aprobado completo, verificarlo y esperar autorización para el siguiente hito.
- Reutilizar componentes, patrones, herramientas y dependencias existentes; no añadir dependencias sin aprobación.
- Leer solo archivos relevantes; no cargar historiales extensos por defecto.
- No afirmar que se ejecutó una prueba o validación visual sin evidencia.

## Documentos
- `docs/constitution.md`: restricciones y principios.
- `docs/project-context.md`: contexto específico de cada proyecto (rellenar al iniciar).
- `MEMORY.md`: estado vigente y bloqueos.
- `docs/history.md`: decisiones antiguas y bitácora (consultar solo si hace falta).
- `specs/<feature>/`: spec, plan y tareas, si la complejidad lo justifica.

## Verificaciones
- Backend: usar las pruebas y checks configurados en el proyecto (p. ej. `python manage.py test backend.catalog`, `python manage.py check`).
- Frontend: usar scripts reales de `package.json` (p. ej. lint, build, test si existen).
- UI: revisar accesibilidad, responsive y estados cuando corresponda; navegador/MCP solo si está disponible.
- Nunca confundir ausencia de runner de tests con tests aprobados.
