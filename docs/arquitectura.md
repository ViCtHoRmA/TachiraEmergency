# Arquitectura

Monorepo de npm workspaces con tres paquetes: `client/` (PWA en React), `server/` (API REST en
Express) y `shared/` (lógica de dominio y estructuras de datos que usan los otros dos). Las
decisiones concretas y sus motivos están en [decisiones.md](decisiones.md).

## Componentes

```mermaid
flowchart LR
  subgraph Dispositivo
    UI["Pantallas React<br/>directorio, ficha, emergencia,<br/>moderación, administración"]
    SW["Service worker<br/>shell y teselas vistas"]
    IDB[("IndexedDB<br/>copia del directorio")]
    GPS["Geolocalización<br/>solo en memoria"]
  end

  subgraph shared["shared/ (cliente y servidor)"]
    DOM["calcularEstado, Haversine,<br/>normalización de texto,<br/>IndiceDirectorio"]
    DS["ds/: Cola, Pila, ListaEnlazada,<br/>TablaHash, Trie, ColaPrioridad"]
  end

  subgraph Servidor
    API["Express /api/v1<br/>rutas → servicios → repositorios"]
    DOCS["Swagger UI /api/docs"]
    IMP["Importador OSM<br/>npm run import:osm"]
  end

  PG[("PostgreSQL + PostGIS")]
  OSMT["Teselas de OpenStreetMap"]
  OVP["Overpass API"]

  UI -- "HTTPS, JWT" --> API
  UI --> IDB
  UI --> DOM
  GPS --> UI
  SW --> OSMT
  API --> DOM
  DOM --> DS
  API --> PG
  API --- DOCS
  IMP --> OVP
  IMP --> PG
```

- **La ubicación de la persona no sale del dispositivo.** La distancia y el orden se calculan en
  el cliente con Haversine; la API no recibe coordenadas personales y los logs no guardan la
  cadena de consulta.
- **El estado («abierto», «cerrado», «24 horas», «verificar horario», «sin datos») se calcula
  con la misma función** en el cliente y en el servidor: `calcularEstado`, en `shared/`.
- **El servidor está en capas:** las rutas validan con Zod y comprueban el rol, los servicios
  contienen las reglas (moderación, historial, sesiones) y los repositorios hacen SQL
  parametrizado con `pg`.
- **Sin conexión,** el cliente usa la última copia del directorio guardada en IndexedDB y sigue
  buscando, filtrando y calculando el estado.

## Flujo de un reporte

```mermaid
sequenceDiagram
  actor P as Persona (sin cuenta)
  actor M as Moderador
  participant API
  participant BD as PostgreSQL

  P->>API: POST /reportes (limitado por IP)
  API->>BD: reporte «pendiente»
  M->>API: GET /reportes (cola FIFO)
  M->>API: POST /reportes/:id/aprobar
  API->>BD: aplica el cambio, fuente «comunidad», fecha de verificación
  API->>BD: historial_cambios (valor anterior y nuevo)
  M-->>API: POST /reportes/:id/deshacer (opcional)
```

## Modelo de datos

```mermaid
erDiagram
  establecimientos ||--o{ reportes : "recibe"
  establecimientos ||--o{ historial_cambios : "registra"
  establecimientos |o--o{ usuarios : "responsable"
  usuarios |o--o{ reportes : "reporta / modera"
  reportes |o--o{ historial_cambios : "origina"
  usuarios |o--o{ historial_cambios : "edita"

  establecimientos {
    bigint id PK
    text nombre
    text tipo
    text direccion
    geography ubicacion "Point 4326, índice GiST"
    text_array telefonos
    text_array servicios
    boolean es_24h
    jsonb horario "intervalos por día"
    timestamptz fecha_verificacion
    text fuente "osm, campo, comunidad, institucion"
    text nivel_confianza
    text osm_id UK
    boolean activo "baja lógica"
  }
  usuarios {
    bigint id PK
    text email UK
    text password_hash
    text rol "institucion, moderador, admin"
    bigint establecimiento_id FK
    integer reputacion
    boolean activo
  }
  reportes {
    bigint id PK
    bigint establecimiento_id FK
    text tipo
    jsonb datos_propuestos
    text comentario
    text estado "pendiente, aprobado, rechazado"
    bigint reportante_id FK
    bigint moderador_id FK
    text comentario_moderacion
    timestamptz creado_en
    timestamptz resuelto_en
  }
  historial_cambios {
    bigint id PK
    bigint establecimiento_id FK
    text campo
    jsonb valor_anterior
    jsonb valor_nuevo
    text origen_fuente
    bigint reporte_id FK
    bigint usuario_id FK
    timestamptz fecha
  }
```

El esquema completo está en `server/migrations/0001_esquema_inicial.sql`.

## Integración con la ficha médica NFC (F1.18 y F1.21)

No está implementada. Para los otros dos proyectos queda definida esta interfaz, que encaja en
la API actual sin cambiar el modelo:

| Operación               | Propuesta                                                      | Notas                                                                                      |
| ----------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Centro de referencia    | `GET /api/v1/establecimientos/{id}`                            | Ya existe. La ficha NFC guarda solo el `id` del centro y lee aquí sus datos vigentes.      |
| Centros cercanos        | `GET /api/v1/establecimientos?bbox=…&servicio=urgencias`       | Ya existe. El `bbox` es un área, no la posición de la persona.                             |
| Registro de atenciones  | `POST /api/v1/atenciones` `{ establecimientoId, fecha, tipo }` | Pendiente. Requiere cuenta de institución; no debe incluir datos clínicos ni de identidad. |
| Atenciones de un centro | `GET /api/v1/establecimientos/{id}/atenciones`                 | Pendiente. Solo conteos agregados por día y tipo.                                          |
