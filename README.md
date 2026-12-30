# Táchira Emergencia

PWA para localizar, filtrar y consultar servicios de salud y auxilio de San Cristóbal (Táchira,
Venezuela): farmacias, hospitales, clínicas, centros de diagnóstico, laboratorios, bomberos y
ambulancias. Cada establecimiento muestra su horario y disponibilidad junto con la fecha en que
se verificaron los datos.

> Esta app no reemplaza la atención de emergencia. Ante una emergencia, llama al **911**.

Proyecto académico (Programación 2). El código está pensado como base técnica reutilizable.

## Estado del proyecto

El desarrollo avanza por fases, con un PR por fase:

| Fase | Contenido                                                            | Estado    |
| ---- | -------------------------------------------------------------------- | --------- |
| 0    | Scaffolding, docker-compose, lint, CI, README inicial                | Hecha     |
| 1    | Modelo de datos, migraciones, seed, importador OSM, `calcularEstado` | Pendiente |
| 2    | API REST, OpenAPI, pruebas con Supertest                             | Pendiente |
| 3    | Frontend: mapa, lista, filtros, búsqueda, ficha, vista de emergencia | Pendiente |
| 4    | Moderación, cuentas de institución, panel de administración          | Pendiente |
| 5    | PWA y modo sin conexión                                              | Pendiente |
| 6    | Opcionales                                                           | Pendiente |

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
npm run dev                 # API en http://localhost:3000 y cliente en http://localhost:5173
```

## Cómo probar

```bash
npm run lint            # ESLint + Prettier
npm test                # pruebas de todos los workspaces
npm run test:coverage   # pruebas con cobertura
```

## Variables de entorno

Están documentadas en [`.env.example`](.env.example). El archivo `.env` nunca se sube al
repositorio.

## Documentación

- [Registro de decisiones](docs/decisiones.md)
