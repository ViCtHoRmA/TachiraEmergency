# Táchira Emergencia

PWA para localizar, filtrar y consultar servicios de salud y auxilio de San Cristóbal (Táchira,
Venezuela): farmacias, hospitales, clínicas, centros de diagnóstico, laboratorios, bomberos y
ambulancias. Cada establecimiento muestra su horario y disponibilidad junto con la fecha en que
se verificaron los datos.

> Esta app no reemplaza la atención de emergencia. Ante una emergencia, llama al **911**.

Proyecto académico (Programación 2). El código está pensado como base técnica reutilizable.

## Estado del proyecto

El desarrollo avanza por fases, con un PR por fase:

| Fase | Contenido                                                            | Estado |
| ---- | -------------------------------------------------------------------- | ------ |
| 0    | Scaffolding, docker-compose, lint, CI, README inicial                | Hecha  |
| 1    | Modelo de datos, migraciones, seed, importador OSM, `calcularEstado` | Hecha  |
| 2    | API REST, OpenAPI, pruebas con Supertest                             | Hecha  |
| 3    | Frontend: mapa, lista, filtros, búsqueda, ficha, vista de emergencia | Hecha  |
| 4    | Moderación, cuentas de institución, panel de administración          | Hecha  |
| 5    | PWA y modo sin conexión                                              | Hecha  |
| 6    | Opcionales (búsqueda por medicamento) y documentación final          | Hecha  |

## Capturas

| Directorio                                                          | Ficha                                                              | Emergencia                                                      |
| ------------------------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------- |
| ![Directorio con mapa y lista](docs/capturas/inicio-escritorio.png) | ![Ficha de un establecimiento](docs/capturas/ficha-escritorio.png) | ![Vista de emergencia](docs/capturas/emergencia-escritorio.png) |

| Moderación                                                     | Administración                                                 | Sin conexión                                                          |
| -------------------------------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------- |
| ![Cola de moderación](docs/capturas/moderacion-escritorio.png) | ![Panel de administración](docs/capturas/admin-escritorio.png) | ![Directorio sin conexión](docs/capturas/sin-conexion-escritorio.png) |

En el móvil:

| Directorio                                    | Ficha                                   | Emergencia                                        | Sin conexión                                          |
| --------------------------------------------- | --------------------------------------- | ------------------------------------------------- | ----------------------------------------------------- |
| ![Directorio](docs/capturas/inicio-movil.png) | ![Ficha](docs/capturas/ficha-movil.png) | ![Emergencia](docs/capturas/emergencia-movil.png) | ![Sin conexión](docs/capturas/sin-conexion-movil.png) |

## Funcionalidades

| Código        | Funcionalidad                                                                  | Estado                                            |
| ------------- | ------------------------------------------------------------------------------ | ------------------------------------------------- |
| F1.1          | Mapa con marcadores agrupados e icono y color por tipo                         | Hecha                                             |
| F1.2          | Lista sincronizada con el mapa, ordenada por distancia                         | Hecha                                             |
| F1.3–F1.5     | Filtros por tipo, servicio, «abierto ahora» y «24 horas», reflejados en la URL | Hecha                                             |
| F1.6          | Búsqueda por nombre, tolerante a tildes y mayúsculas                           | Hecha                                             |
| F1.7          | Búsqueda de medicamentos a partir de los reportes de disponibilidad (opcional) | Hecha                                             |
| F1.8          | Distancia calculada en el dispositivo; la ubicación no se guarda ni se envía   | Hecha                                             |
| F1.9          | Ficha con datos, horario, estado, fecha de verificación y fuente               | Hecha                                             |
| F1.10         | Llamar (`tel:`) y «Cómo llegar»                                                | Hecha                                             |
| F1.11         | Antigüedad de los datos y aviso cuando están vencidos                          | Hecha                                             |
| F1.12         | Reporte sin cuenta, con validación y límite por IP                             | Hecha                                             |
| F1.13         | Cola de moderación FIFO: aprobar o rechazar con comentario                     | Hecha                                             |
| F1.14         | Historial de cambios por establecimiento                                       | Hecha                                             |
| F1.15         | Reputación del reportante (opcional)                                           | Pendiente                                         |
| F1.16         | Cuenta de responsable vinculada a un establecimiento                           | Hecha                                             |
| F1.17         | Edición de la institución sujeta a revisión (opcional)                         | Pendiente: la institución propone con un reporte  |
| F1.18 / F1.21 | Integración con la ficha médica NFC (opcional)                                 | Pendiente: interfaz definida en `arquitectura.md` |
| F1.19         | Botón del 911 y aviso en la pantalla principal                                 | Hecha                                             |
| F1.20         | Vista de emergencia de un toque                                                | Hecha                                             |
| F1.22         | Directorio en IndexedDB y uso sin señal; service worker para shell y teselas   | Hecha: guarda toda la ciudad, sin elegir zona     |
| F1.23         | Banner de última sincronización y aviso sin conexión                           | Hecha                                             |
| F1.24         | Registro e inicio de sesión con JWT y roles                                    | Hecha                                             |
| F1.25         | Importador `npm run import:osm`                                                | Hecha                                             |
| F1.26         | Panel de administración y «Marcar como verificado»                             | Hecha                                             |
| F1.27         | Estadísticas agregadas (opcional)                                              | Pendiente                                         |

## Stack

- **Frontend:** React + Vite (PWA con `vite-plugin-pwa`, mapa con Leaflet).
- **Backend:** Node.js + Express, API REST bajo `/api/v1`.
- **Base de datos:** PostgreSQL + PostGIS.
- **Pruebas:** Vitest y Supertest.
- **Calidad:** ESLint, Prettier y GitHub Actions.

## Estructura

```
client/   Aplicación React (Vite)
server/   API REST (Express)
shared/   Código compartido entre el cliente y el servidor
docs/     Documentación (decisiones, arquitectura)
```

## Requisitos

- Node.js 24 (LTS) y npm 10 o superior (`nvm use` toma la versión de `.nvmrc`).
- Docker y Docker Compose.

## Cómo ejecutar

```bash
cp .env.example .env        # ajusta las credenciales
docker compose up -d        # PostgreSQL + PostGIS
npm install
npm run migrate             # crea el esquema (npm run migrate:down revierte la última migración)
npm run seed                # datos de demostración y un usuario por rol (clave: DEMO_PASSWORD)
npm run import:osm          # opcional: datos reales de OpenStreetMap (requiere internet)
npm run dev                 # API en http://localhost:3000 y cliente en http://localhost:5173
```

## Cómo probar

```bash
npm run lint            # ESLint + Prettier
npm test                # pruebas de todos los workspaces
npm run test:coverage   # pruebas con cobertura (mínimo exigido: 80 % en shared/ y server/)
```

Las pruebas del servidor necesitan la base de datos en marcha. Usan una base aparte
(`TEST_DATABASE_URL` o, si no está definida, la de `DATABASE_URL` con el sufijo `_test`), que
se crea y se migra sola.

## Aplicación web

Con la API en marcha, `npm run dev -w client` abre la app en `http://localhost:5173`.

- **Directorio (`/`):** mapa con marcadores agrupados y lista ordenada por distancia, sincronizados.
  Los filtros (tipo, servicio, «abierto ahora», «24 horas») y la búsqueda quedan en la URL.
- **Ficha (`/establecimientos/:id`):** datos, horario semanal, estado, antigüedad de la
  verificación, llamada y «Cómo llegar».
- **Emergencia (`/emergencia`):** urgencias, bomberos y banco de sangre más cercanos.
- **Medicamentos (`/medicamentos`):** dónde hay un medicamento, según los reportes de
  disponibilidad aprobados. Necesita conexión.

- **Reportar un cambio:** en cada ficha, sin cuenta; el reporte queda pendiente de moderación.
  La ficha también muestra el historial de cambios.
- **Entrar (`/acceso`):** inicio de sesión del personal y solicitud de cuenta de institución,
  que un administrador aprueba.
- **Moderación (`/moderacion`):** cola de reportes en orden de llegada; se aprueba o rechaza el
  primero, con un comentario, y una resolución se puede deshacer.
- **Administración (`/admin`):** alta, edición, baja y reactivación de establecimientos,
  «Marcar como verificado» y gestión de cuentas.

El seed crea tres cuentas de demostración (`admin@demo.tachira.test`,
`moderador@demo.tachira.test` e `institucion@demo.tachira.test`) con la contraseña de
`DEMO_PASSWORD`.

La búsqueda, los filtros, la distancia y el estado se calculan en el dispositivo; la ubicación
del usuario no sale del navegador. Sin permiso de ubicación, las distancias se miden desde el
centro de San Cristóbal y la app lo avisa.

### Instalación y uso sin conexión

- La app es una PWA: el navegador ofrece instalarla y un service worker guarda la aplicación y
  las teselas del mapa ya vistas.
- Cada vez que se descarga, el directorio de San Cristóbal se guarda en IndexedDB. Sin señal, la
  app usa esa copia: la búsqueda, los filtros, las fichas y el estado «abierto ahora» se siguen
  calculando en el dispositivo.
- Bajo la cabecera se ve la fecha de la última sincronización; sin conexión, un aviso indica que
  los datos son los guardados. Al recuperar la señal se sincroniza sola.
- Enviar reportes, moderar y administrar requieren conexión.

El service worker solo existe en la compilación. Para probarlo: `npm run build` y luego
`npm run preview -w client` (usa la API en `http://localhost:3000`).

## API

La API vive bajo `/api/v1` y está documentada con OpenAPI 3 en
[`http://localhost:3000/api/docs`](http://localhost:3000/api/docs) (Swagger UI).

- **Públicas:** listado con filtros (`tipo`, `servicio`, `abierto`, `es24h`, `q`, `bbox`), ficha,
  historial de cambios, búsqueda de medicamentos (`/medicamentos?q=`) y envío de reportes
  (limitado por IP).
- **Moderador y admin:** cola de reportes en orden de llegada; aprobar, rechazar y deshacer.
- **Admin:** alta, edición, baja lógica y «marcar como verificado»; gestión de cuentas.
- **Sesión:** JWT con access token (15 min) y refresh token (7 días). El registro público solo
  crea solicitudes de cuenta de institución, que un administrador debe aprobar.

La API nunca recibe la ubicación del usuario y los logs no guardan la cadena de consulta.

## Datos

- **Seed:** 18 establecimientos ficticios (teléfonos con prefijo 555) que cubren todos los tipos
  y estados, más los usuarios `admin@demo.tachira.test`, `moderador@demo.tachira.test` e
  `institucion@demo.tachira.test`.
- **OpenStreetMap:** `npm run import:osm` consulta Overpass, normaliza y hace un _upsert_ por
  `osm_id`. Nunca modifica registros cuya fuente ya no es `osm`. Los horarios de OSM que no se
  entienden por completo se guardan como «sin datos».

## Estado de un establecimiento

`calcularEstado(establecimiento, ahora)` (en `shared/src/estado/`) es una función pura que usan
el cliente y el servidor. Devuelve, por prioridad: `verificar_horario` (verificación inexistente
o de más de 180 días), `24_horas`, `sin_datos`, `abierto` o `cerrado`. Trabaja siempre en la
zona `America/Caracas`.

## Estructuras de datos

Implementadas a mano en [`shared/src/ds/`](shared/src/ds), con pruebas.

| Estructura     | Archivo            | Uso en el proyecto                                                                  | Operaciones clave (coste)                        |
| -------------- | ------------------ | ----------------------------------------------------------------------------------- | ------------------------------------------------ |
| Cola           | `Cola.js`          | Cola de moderación: los reportes se atienden por orden de llegada.                  | `encolar`, `desencolar` — O(1)                   |
| Pila           | `Pila.js`          | «Deshacer mi última acción» en moderación: sale primero la resolución más reciente. | `apilar`, `desapilar` — O(1)                     |
| Lista enlazada | `ListaEnlazada.js` | Historial de cambios de un establecimiento, del más reciente al más antiguo.        | `agregarAlInicio` — O(1); `buscar` — O(n)        |
| Tabla hash     | `TablaHash.js`     | Índice en memoria por id, tipo y servicio para filtrar sin conexión.                | `establecer`, `obtener` — O(1) promedio          |
| Trie           | `Trie.js`          | Búsqueda por prefijo de establecimientos y medicamentos.                            | `insertar` — O(k); `buscarPorPrefijo` — O(k + r) |
| Cola prioridad | `ColaPrioridad.js` | Los N servicios más cercanos a la ubicación del usuario.                            | `insertar`, `extraer` — O(log n)                 |

No se implementó un grafo: el proyecto no calcula rutas y no aportaría valor.

## Variables de entorno

Están documentadas en [`.env.example`](.env.example). El archivo `.env` nunca se sube al
repositorio.

## Documentación

- [Arquitectura: componentes y modelo de datos](docs/arquitectura.md)
- [Registro de decisiones](docs/decisiones.md)
