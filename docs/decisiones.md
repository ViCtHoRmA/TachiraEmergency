# Registro de decisiones

Decisiones tomadas cuando el requerimiento era ambiguo o dejaba abierta la elección.

| N.º | Decisión                                                                            | Motivo                                                                                                                          |
| --- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Monorepo con `npm` workspaces: `client/`, `server/` y `shared/`.                    | Permite compartir `calcularEstado`, las estructuras de datos y las validaciones entre el front y el back sin publicar paquetes. |
| 2   | JavaScript (ESM) con JSDoc en lugar de TypeScript.                                  | El requerimiento no exige TypeScript; menos herramientas facilitan reutilizar la base en los otros dos proyectos.               |
| 3   | Acceso a datos con `pg` y SQL parametrizado, sin ORM.                               | PostGIS se usa mejor con SQL directo y las consultas parametrizadas cumplen el requisito de seguridad.                          |
| 4   | Node.js 24 (LTS), fijado en `.nvmrc`.                                               | Es la versión LTS activa.                                                                                                       |
| 5   | ESLint 9 en lugar de ESLint 10.                                                     | `eslint-plugin-react` todavía no es compatible con ESLint 10.                                                                   |
| 6   | Los logs solo registran método, ruta sin cadena de consulta y código de respuesta.  | Garantiza que ninguna coordenada del usuario quede en los logs (F1.8), aunque un cliente la envíe por error.                    |
| 7   | El commit inicial se subió directamente a `main`.                                   | El repositorio estaba vacío y los PR necesitan una rama base. Todo lo demás entra por PR.                                       |
| 8   | Migraciones en SQL con `node-pg-migrate`.                                           | Versiona el esquema sin ocultar PostGIS detrás de una abstracción.                                                              |
| 9   | Intérprete propio de `opening_hours` que solo acepta los casos habituales.          | Un horario mal interpretado es peor que «sin datos»: lo que no se entiende por completo se descarta.                            |
| 10  | `OVERPASS_URL` admite varios servidores, que se prueban en orden.                   | Las instancias públicas de Overpass rechazan conexiones o devuelven 429/504 con frecuencia.                                     |
| 11  | La fecha de verificación de un dato importado es la de su última edición en OSM.    | Es la única evidencia disponible de cuándo alguien revisó el dato.                                                              |
| 12  | Las pruebas del servidor usan una base de datos real, separada de la de desarrollo. | Las consultas PostGIS y las restricciones del esquema no se pueden simular con fiabilidad.                                      |
