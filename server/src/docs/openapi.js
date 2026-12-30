import {
  ESTADOS_REPORTE,
  FUENTES,
  NIVELES_CONFIANZA,
  ROLES,
  SERVICIOS,
  TIPOS_ESTABLECIMIENTO,
  TIPOS_REPORTE,
} from '@tachira/shared';

const ref = (nombre) => ({ $ref: `#/components/schemas/${nombre}` });
const json = (schema) => ({ content: { 'application/json': { schema } } });
const ok = (descripcion, schema) => ({ description: descripcion, ...json(schema) });
const error = (descripcion) => ({ description: descripcion, ...json(ref('Error')) });
const cuerpo = (schema) => ({ required: true, ...json(schema) });
const paramId = { name: 'id', in: 'path', required: true, schema: { type: 'integer', minimum: 1 } };
const consulta = (name, schema, description) => ({ name, in: 'query', schema, description });
const conToken = [{ bearerAuth: [] }];
/** Rutas públicas que muestran más datos a un administrador. */
const tokenOpcional = [{}, { bearerAuth: [] }];

const E400 = error('Datos inválidos');
const E401 = error('Falta el token o no es válido');
const E403 = error('El rol no tiene permiso');
const E404 = error('No encontrado');
const E409 = error('Conflicto con el estado actual');
const E429 = error('Demasiadas peticiones');

const horario = {
  type: 'object',
  nullable: true,
  description:
    'Por día (dom, lun, mar, mie, jue, vie, sab), una lista de intervalos. Si `cierra` es menor o igual que `abre`, el intervalo termina al día siguiente.',
  additionalProperties: {
    type: 'array',
    items: {
      type: 'object',
      required: ['abre', 'cierra'],
      properties: {
        abre: { type: 'string', example: '08:00' },
        cierra: { type: 'string', example: '18:00' },
      },
    },
  },
  example: {
    lun: [
      { abre: '08:00', cierra: '12:00' },
      { abre: '14:00', cierra: '18:00' },
    ],
  },
};

const camposEstablecimiento = {
  nombre: { type: 'string' },
  tipo: { type: 'string', enum: TIPOS_ESTABLECIMIENTO },
  direccion: { type: 'string', nullable: true },
  lat: { type: 'number', example: 7.7669 },
  lng: { type: 'number', example: -72.225 },
  telefonos: { type: 'array', items: { type: 'string' } },
  servicios: { type: 'array', items: { type: 'string', enum: SERVICIOS } },
  es24h: { type: 'boolean' },
  horario,
  fuente: { type: 'string', enum: FUENTES },
  nivelConfianza: { type: 'string', enum: NIVELES_CONFIANZA },
};

/** Especificación OpenAPI 3 de la API. Se sirve en `/api/docs` y `/api/docs/openapi.json`. */
export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'Táchira Emergencia · API',
    version: '1.0.0',
    description:
      'Directorio de servicios de salud y auxilio de San Cristóbal (Táchira, Venezuela).\n\n' +
      'La API nunca recibe la ubicación del usuario: la distancia se calcula en el dispositivo. ' +
      'El parámetro `bbox` describe el área visible del mapa, no una posición.',
  },
  servers: [{ url: '/api/v1' }],
  tags: [
    { name: 'Establecimientos' },
    { name: 'Reportes', description: 'Reportes de la comunidad y cola de moderación' },
    { name: 'Medicamentos', description: 'Disponibilidad según reportes aprobados (opcional)' },
    { name: 'Autenticación' },
    { name: 'Usuarios', description: 'Administración de cuentas' },
    { name: 'Sistema' },
  ],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            required: ['codigo', 'mensaje'],
            properties: {
              codigo: { type: 'string', example: 'VALIDACION' },
              mensaje: { type: 'string' },
              detalles: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: { campo: { type: 'string' }, mensaje: { type: 'string' } },
                },
              },
            },
          },
        },
      },
      Estado: {
        type: 'object',
        description:
          'Resultado de `calcularEstado` en el momento de la consulta (America/Caracas).',
        properties: {
          codigo: {
            type: 'string',
            enum: ['verificar_horario', '24_horas', 'abierto', 'cerrado', 'sin_datos'],
          },
          etiqueta: { type: 'string', example: 'Cerrado' },
          detalle: { type: 'string', example: 'Abre mañana a las 8:00' },
        },
      },
      Establecimiento: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          ...camposEstablecimiento,
          fechaVerificacion: { type: 'string', format: 'date-time', nullable: true },
          osmId: { type: 'string', nullable: true },
          activo: { type: 'boolean' },
          creadoEn: { type: 'string', format: 'date-time' },
          actualizadoEn: { type: 'string', format: 'date-time' },
          estado: ref('Estado'),
        },
      },
      EstablecimientoNuevo: {
        type: 'object',
        required: ['nombre', 'tipo', 'lat', 'lng'],
        properties: camposEstablecimiento,
      },
      EstablecimientoCambios: {
        type: 'object',
        description: 'Solo los campos que cambian. `lat` y `lng` se envían juntos.',
        properties: { ...camposEstablecimiento, activo: { type: 'boolean' } },
      },
      Cambio: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          establecimientoId: { type: 'integer' },
          campo: { type: 'string', example: 'horario' },
          valorAnterior: {},
          valorNuevo: {},
          origen: {
            type: 'object',
            properties: {
              fuente: { type: 'string', enum: FUENTES },
              reporteId: { type: 'integer', nullable: true },
              usuarioId: { type: 'integer', nullable: true },
            },
          },
          fecha: { type: 'string', format: 'date-time' },
        },
      },
      ReporteNuevo: {
        type: 'object',
        required: ['establecimientoId', 'tipo'],
        properties: {
          establecimientoId: { type: 'integer' },
          tipo: { type: 'string', enum: TIPOS_REPORTE },
          datos: {
            type: 'object',
            description:
              'Depende del tipo. `cerrado`: `{}` · `horario_cambiado`: `{ horario }` o `{ es24h: true }` · ' +
              '`numero_incorrecto`: `{ telefonos: [] }` (la lista correcta) · `servicio_nuevo` y ' +
              '`servicio_inexistente`: `{ servicio }` · `disponibilidad_medicamento`: `{ medicamento, disponible }`.',
            example: { servicio: 'urgencias' },
          },
          comentario: { type: 'string', maxLength: 500 },
        },
      },
      Reporte: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          establecimientoId: { type: 'integer' },
          establecimientoNombre: { type: 'string' },
          tipo: { type: 'string', enum: TIPOS_REPORTE },
          datos: { type: 'object' },
          comentario: { type: 'string', nullable: true },
          estado: { type: 'string', enum: ESTADOS_REPORTE },
          reportanteId: { type: 'integer', nullable: true, description: '`null` si es anónimo' },
          moderadorId: { type: 'integer', nullable: true },
          comentarioModeracion: { type: 'string', nullable: true },
          creadoEn: { type: 'string', format: 'date-time' },
          resueltoEn: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      Resolucion: {
        type: 'object',
        properties: { comentario: { type: 'string', maxLength: 500 } },
      },
      Usuario: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          email: { type: 'string', format: 'email' },
          rol: { type: 'string', enum: ROLES },
          establecimientoId: { type: 'integer', nullable: true },
          reputacion: { type: 'integer' },
          activo: { type: 'boolean' },
          creadoEn: { type: 'string', format: 'date-time' },
        },
      },
      Sesion: {
        type: 'object',
        properties: {
          usuario: ref('Usuario'),
          accessToken: { type: 'string' },
          refreshToken: { type: 'string' },
        },
      },
    },
  },
  paths: {
    '/salud': {
      get: {
        tags: ['Sistema'],
        summary: 'Comprueba que la API responde',
        responses: { 200: ok('La API funciona', { type: 'object' }) },
      },
    },
    '/establecimientos': {
      get: {
        tags: ['Establecimientos'],
        summary: 'Lista establecimientos con filtros combinables',
        security: tokenOpcional,
        parameters: [
          consulta(
            'tipo',
            { type: 'string' },
            `Uno o varios, separados por comas: ${TIPOS_ESTABLECIMIENTO.join(', ')}`,
          ),
          consulta(
            'servicio',
            { type: 'string' },
            `Debe ofrecer todos los indicados: ${SERVICIOS.join(', ')}`,
          ),
          consulta(
            'abierto',
            { type: 'boolean' },
            'Solo los abiertos ahora (incluye los de 24 horas)',
          ),
          consulta('es24h', { type: 'boolean' }, 'Solo los de 24 horas'),
          consulta(
            'q',
            { type: 'string' },
            'Búsqueda por nombre, sin distinguir tildes ni mayúsculas',
          ),
          consulta(
            'bbox',
            { type: 'string', example: '7.68,-72.3,7.86,-72.15' },
            'Área: sur,oeste,norte,este',
          ),
          consulta(
            'incluirInactivos',
            { type: 'boolean' },
            'Incluye los dados de baja (solo admin)',
          ),
          consulta('limite', { type: 'integer', default: 2000, maximum: 2000 }),
          consulta('desplazamiento', { type: 'integer', default: 0 }),
        ],
        responses: {
          200: ok('Resultados', {
            type: 'object',
            properties: {
              total: { type: 'integer' },
              datos: { type: 'array', items: ref('Establecimiento') },
            },
          }),
          400: E400,
          403: E403,
        },
      },
      post: {
        tags: ['Establecimientos'],
        summary: 'Da de alta un establecimiento (admin)',
        security: conToken,
        requestBody: cuerpo(ref('EstablecimientoNuevo')),
        responses: { 201: ok('Creado', ref('Establecimiento')), 400: E400, 401: E401, 403: E403 },
      },
    },
    '/establecimientos/{id}': {
      parameters: [paramId],
      get: {
        tags: ['Establecimientos'],
        summary: 'Ficha de un establecimiento',
        security: tokenOpcional,
        responses: { 200: ok('Ficha', ref('Establecimiento')), 400: E400, 404: E404 },
      },
      patch: {
        tags: ['Establecimientos'],
        summary: 'Edita un establecimiento (admin)',
        security: conToken,
        requestBody: cuerpo(ref('EstablecimientoCambios')),
        responses: {
          200: ok('Actualizado', ref('Establecimiento')),
          400: E400,
          401: E401,
          403: E403,
          404: E404,
        },
      },
      delete: {
        tags: ['Establecimientos'],
        summary: 'Baja lógica de un establecimiento (admin)',
        security: conToken,
        responses: {
          200: ok('Dado de baja', ref('Establecimiento')),
          401: E401,
          403: E403,
          404: E404,
        },
      },
    },
    '/establecimientos/{id}/verificar': {
      parameters: [paramId],
      post: {
        tags: ['Establecimientos'],
        summary: 'Marca como verificado: fuente «campo», confianza alta, fecha de hoy (admin)',
        security: conToken,
        responses: {
          200: ok('Verificado', ref('Establecimiento')),
          401: E401,
          403: E403,
          404: E404,
        },
      },
    },
    '/establecimientos/{id}/historial': {
      parameters: [paramId],
      get: {
        tags: ['Establecimientos'],
        summary: 'Historial de cambios, del más reciente al más antiguo',
        security: tokenOpcional,
        responses: {
          200: ok('Cambios', {
            type: 'object',
            properties: { datos: { type: 'array', items: ref('Cambio') } },
          }),
          404: E404,
        },
      },
    },
    '/reportes': {
      post: {
        tags: ['Reportes'],
        summary: 'Envía un reporte (no requiere cuenta)',
        description:
          'Limitado por IP. El reporte queda pendiente hasta que un moderador lo revise.',
        requestBody: cuerpo(ref('ReporteNuevo')),
        responses: {
          201: ok('Recibido', {
            type: 'object',
            properties: {
              id: { type: 'integer' },
              estado: { type: 'string' },
              creadoEn: { type: 'string', format: 'date-time' },
            },
          }),
          400: E400,
          404: E404,
          429: E429,
        },
      },
      get: {
        tags: ['Reportes'],
        summary: 'Cola de moderación (moderador, admin)',
        description: 'Los pendientes salen en orden de llegada (FIFO).',
        security: conToken,
        parameters: [
          consulta('estado', { type: 'string', enum: ESTADOS_REPORTE, default: 'pendiente' }),
          consulta('limite', { type: 'integer', default: 50, maximum: 200 }),
        ],
        responses: {
          200: ok('Reportes', {
            type: 'object',
            properties: {
              total: { type: 'integer' },
              datos: { type: 'array', items: ref('Reporte') },
            },
          }),
          401: E401,
          403: E403,
        },
      },
    },
    '/medicamentos': {
      get: {
        tags: ['Medicamentos'],
        summary: 'Busca dónde hay un medicamento',
        description:
          'Busca por prefijo, sin distinguir tildes ni mayúsculas, en los reportes de disponibilidad aprobados. Devuelve el último reporte de cada establecimiento activo.',
        parameters: [
          { name: 'q', in: 'query', required: true, schema: { type: 'string', minLength: 2 } },
          {
            name: 'limite',
            in: 'query',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
          },
        ],
        responses: {
          200: ok('Coincidencias; primero donde está disponible', {
            type: 'object',
            properties: {
              consulta: { type: 'string' },
              total: { type: 'integer' },
              datos: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    establecimientoId: { type: 'integer' },
                    establecimientoNombre: { type: 'string' },
                    medicamento: { type: 'string' },
                    disponible: { type: 'boolean' },
                    fecha: { type: 'string', format: 'date-time' },
                  },
                },
              },
            },
          }),
          400: E400,
        },
      },
    },
    '/reportes/siguiente': {
      get: {
        tags: ['Reportes'],
        summary: 'El reporte pendiente más antiguo (moderador, admin)',
        security: conToken,
        responses: {
          200: ok('Frente de la cola; `null` si está vacía', {
            type: 'object',
            properties: { reporte: { allOf: [ref('Reporte')], nullable: true } },
          }),
          401: E401,
          403: E403,
        },
      },
    },
    '/reportes/{id}/aprobar': {
      parameters: [paramId],
      post: {
        tags: ['Reportes'],
        summary: 'Aprueba un reporte y aplica el cambio (moderador, admin)',
        description:
          'Actualiza el establecimiento, su fuente (`comunidad`) y su fecha de verificación, y deja el cambio en el historial.',
        security: conToken,
        requestBody: json(ref('Resolucion')),
        responses: {
          200: ok('Aprobado', ref('Reporte')),
          401: E401,
          403: E403,
          404: E404,
          409: E409,
        },
      },
    },
    '/reportes/{id}/rechazar': {
      parameters: [paramId],
      post: {
        tags: ['Reportes'],
        summary: 'Rechaza un reporte (moderador, admin)',
        security: conToken,
        requestBody: json(ref('Resolucion')),
        responses: {
          200: ok('Rechazado', ref('Reporte')),
          401: E401,
          403: E403,
          404: E404,
          409: E409,
        },
      },
    },
    '/reportes/{id}/deshacer': {
      parameters: [paramId],
      post: {
        tags: ['Reportes'],
        summary: 'Deshace una aprobación o un rechazo (moderador, admin)',
        description:
          'El reporte vuelve a la cola y se restauran los valores anteriores. Responde 409 si el establecimiento cambió después.',
        security: conToken,
        responses: {
          200: ok('De nuevo pendiente', ref('Reporte')),
          401: E401,
          403: E403,
          404: E404,
          409: E409,
        },
      },
    },
    '/auth/registro': {
      post: {
        tags: ['Autenticación'],
        summary: 'Solicita una cuenta de institución',
        description: 'La cuenta queda inactiva hasta que un administrador la apruebe.',
        requestBody: cuerpo({
          type: 'object',
          required: ['email', 'password', 'establecimientoId'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 8 },
            establecimientoId: { type: 'integer' },
          },
        }),
        responses: {
          201: ok('Solicitud recibida', {
            type: 'object',
            properties: { usuario: ref('Usuario'), mensaje: { type: 'string' } },
          }),
          400: E400,
          409: E409,
          429: E429,
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Autenticación'],
        summary: 'Inicia sesión',
        requestBody: cuerpo({
          type: 'object',
          required: ['email', 'password'],
          properties: { email: { type: 'string', format: 'email' }, password: { type: 'string' } },
        }),
        responses: {
          200: ok('Sesión iniciada', ref('Sesion')),
          400: E400,
          401: error('Email o contraseña incorrectos'),
          403: error('Cuenta inactiva'),
          429: E429,
        },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Autenticación'],
        summary: 'Renueva la sesión con el refresh token',
        requestBody: cuerpo({
          type: 'object',
          required: ['refreshToken'],
          properties: { refreshToken: { type: 'string' } },
        }),
        responses: { 200: ok('Tokens nuevos', ref('Sesion')), 400: E400, 401: E401, 429: E429 },
      },
    },
    '/auth/yo': {
      get: {
        tags: ['Autenticación'],
        summary: 'Datos del usuario autenticado',
        security: conToken,
        responses: {
          200: ok('Usuario', { type: 'object', properties: { usuario: ref('Usuario') } }),
          401: E401,
        },
      },
    },
    '/usuarios': {
      get: {
        tags: ['Usuarios'],
        summary: 'Lista las cuentas (admin)',
        security: conToken,
        responses: {
          200: ok('Usuarios', {
            type: 'object',
            properties: { datos: { type: 'array', items: ref('Usuario') } },
          }),
          401: E401,
          403: E403,
        },
      },
      post: {
        tags: ['Usuarios'],
        summary: 'Crea una cuenta (admin)',
        security: conToken,
        requestBody: cuerpo({
          type: 'object',
          required: ['email', 'password', 'rol'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 8 },
            rol: { type: 'string', enum: ROLES },
            establecimientoId: {
              type: 'integer',
              nullable: true,
              description: 'Obligatorio si el rol es `institucion`',
            },
          },
        }),
        responses: {
          201: ok('Creada', ref('Usuario')),
          400: E400,
          401: E401,
          403: E403,
          409: E409,
        },
      },
    },
    '/usuarios/{id}': {
      parameters: [paramId],
      patch: {
        tags: ['Usuarios'],
        summary: 'Aprueba, desactiva o edita una cuenta (admin)',
        security: conToken,
        requestBody: cuerpo({
          type: 'object',
          properties: {
            rol: { type: 'string', enum: ROLES },
            establecimientoId: { type: 'integer', nullable: true },
            activo: { type: 'boolean' },
            password: { type: 'string', minLength: 8 },
          },
        }),
        responses: {
          200: ok('Actualizada', ref('Usuario')),
          400: E400,
          401: E401,
          403: E403,
          404: E404,
          409: E409,
        },
      },
    },
  },
};
