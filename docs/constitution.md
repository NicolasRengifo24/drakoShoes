# Constitución genérica

1. **Alcance aprobado.** Ningún agente implementa cambios fuera del alcance aprobado; decisiones nuevas de arquitectura, esquema, API, permisos o dependencias requieren autorización.
2. **Fuente de verdad.** Respetar las reglas de negocio y la Spec vigente. Ante contradicciones, detenerse y consultar; documentar supersesiones.
3. **Separación de responsabilidades.** Django es autoridad para permisos, reglas de negocio y persistencia; React gestiona presentación e interacción sin duplicar decisiones autoritativas.
4. **Seguridad.** Aplicar autorización y aislamiento de datos en el servidor; no exponer secretos ni datos de terceros. No registrar credenciales en memoria o historial.
5. **Cambios mínimos.** Inspeccionar antes de modificar, reutilizar soluciones existentes y evitar refactorizaciones ajenas al objetivo.
6. **Calidad proporcional.** Validar según riesgo y herramientas disponibles; documentar lo ejecutado, lo no ejecutado y sus motivos.
7. **Dependencias y despliegue.** No instalar paquetes ni alterar entornos, CI/CD o infraestructura sin alcance aprobado.
8. **Documentación selectiva.** Mantener MEMORY breve, archivar historia relevante y evitar duplicar reglas entre agentes.
