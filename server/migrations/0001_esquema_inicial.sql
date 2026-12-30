-- Up Migration

CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE establecimientos (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre             TEXT NOT NULL CHECK (length(btrim(nombre)) > 0),
  tipo               TEXT NOT NULL CHECK (tipo IN (
                       'farmacia', 'hospital', 'clinica', 'centro_diagnostico',
                       'laboratorio', 'bomberos', 'ambulancia')),
  direccion          TEXT,
  ubicacion          geography(Point, 4326) NOT NULL,
  telefonos          TEXT[] NOT NULL DEFAULT '{}',
  servicios          TEXT[] NOT NULL DEFAULT '{}' CHECK (servicios <@ ARRAY[
                       'urgencias', 'pediatria', 'maternidad', 'laboratorio',
                       'rayos_x', 'banco_sangre']::TEXT[]),
  es_24h             BOOLEAN NOT NULL DEFAULT FALSE,
  -- Horario estructurado: { "lun": [{ "abre": "08:00", "cierra": "12:00" }], ... }
  horario            JSONB,
  fecha_verificacion TIMESTAMPTZ,
  fuente             TEXT NOT NULL DEFAULT 'osm'
                       CHECK (fuente IN ('osm', 'campo', 'comunidad', 'institucion')),
  nivel_confianza    TEXT NOT NULL DEFAULT 'media'
                       CHECK (nivel_confianza IN ('baja', 'media', 'alta')),
  osm_id             TEXT UNIQUE,
  activo             BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en          TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX establecimientos_ubicacion_idx ON establecimientos USING GIST (ubicacion);
CREATE INDEX establecimientos_tipo_idx ON establecimientos (tipo) WHERE activo;
CREATE INDEX establecimientos_servicios_idx ON establecimientos USING GIN (servicios);

CREATE TABLE usuarios (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email              TEXT NOT NULL,
  password_hash      TEXT NOT NULL,
  rol                TEXT NOT NULL CHECK (rol IN ('institucion', 'moderador', 'admin')),
  establecimiento_id BIGINT REFERENCES establecimientos (id) ON DELETE SET NULL,
  reputacion         INTEGER NOT NULL DEFAULT 0,
  activo             BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en          TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX usuarios_email_idx ON usuarios (lower(email));

CREATE TABLE reportes (
  id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  establecimiento_id    BIGINT NOT NULL REFERENCES establecimientos (id) ON DELETE CASCADE,
  tipo                  TEXT NOT NULL CHECK (tipo IN (
                          'cerrado', 'horario_cambiado', 'numero_incorrecto', 'servicio_nuevo',
                          'servicio_inexistente', 'disponibilidad_medicamento')),
  datos_propuestos      JSONB NOT NULL DEFAULT '{}',
  comentario            TEXT,
  estado                TEXT NOT NULL DEFAULT 'pendiente'
                          CHECK (estado IN ('pendiente', 'aprobado', 'rechazado')),
  -- NULL cuando el reporte es anónimo
  reportante_id         BIGINT REFERENCES usuarios (id) ON DELETE SET NULL,
  moderador_id          BIGINT REFERENCES usuarios (id) ON DELETE SET NULL,
  comentario_moderacion TEXT,
  creado_en             TIMESTAMPTZ NOT NULL DEFAULT now(),
  resuelto_en           TIMESTAMPTZ
);

-- La cola de moderación se lee en orden de llegada
CREATE INDEX reportes_pendientes_idx ON reportes (creado_en, id) WHERE estado = 'pendiente';
CREATE INDEX reportes_establecimiento_idx ON reportes (establecimiento_id);

CREATE TABLE historial_cambios (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  establecimiento_id BIGINT NOT NULL REFERENCES establecimientos (id) ON DELETE CASCADE,
  campo              TEXT NOT NULL,
  valor_anterior     JSONB,
  valor_nuevo        JSONB,
  -- Origen del cambio: fuente + reporte o usuario que lo causó
  origen_fuente      TEXT NOT NULL
                       CHECK (origen_fuente IN ('osm', 'campo', 'comunidad', 'institucion')),
  reporte_id         BIGINT REFERENCES reportes (id) ON DELETE SET NULL,
  usuario_id         BIGINT REFERENCES usuarios (id) ON DELETE SET NULL,
  fecha              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX historial_establecimiento_idx ON historial_cambios (establecimiento_id, fecha DESC);

-- Down Migration

DROP TABLE historial_cambios;
DROP TABLE reportes;
DROP TABLE usuarios;
DROP TABLE establecimientos;
