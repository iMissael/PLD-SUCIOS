# acreditados-service

Microservicio de prueba en NestJS para acreditados, empleados, usuarios y personas relacionadas.
La base local conserva el nombre `socios_db` para reutilizar el volumen existente;
la migración cambia la tabla `socios` a `acreditados` sin borrar registros.

## Dominio

- **usuarios**: cuentas para entrar al sistema (email, contraseña y rol `ADMIN`,
  `ANALISTA` o `CONSULTA`). No llevan datos personales.
- **empleados**: personal de la institución que la Matriz PLD cruza contra listas
  (número de empleado, nombre completo, CURP, RFC, puesto, área, sucursal, domicilio).
  Un empleado puede estar ligado a una cuenta de `usuarios` (`usuarioId`) o no tenerla.
- **acreditados**: clientes que se consultan (persona física o moral).
- **personas_relacionadas**: personas ligadas a un acreditado (`AVAL`, `CONYUGE`,
  `REPRESENTANTE_LEGAL`, `BENEFICIARIO_CONTROLADOR`, `REFERENCIA`).

## Puertos (elegidos para NO chocar con denuncias-app)

| Servicio | Puerto |
|---|---|
| App NestJS | `3001` |
| Postgres (host) | `5544` (dentro del contenedor sigue siendo 5432) |

`denuncias-app` ya ocupa `5432`/`8080`, por eso aquí se usan `5544`/`3001`.

## Requisitos

- Node 20+
- pnpm
- Docker (para levantar Postgres)

## Puesta en marcha

```bash
cp .env.example .env
pnpm install

# Levanta Postgres en el puerto 5544
docker compose up -d

# (opcional) crea SOLO un usuario ADMIN de prueba: admin@acreditados-service.local / Admin123!
pnpm run seed:admin

# (opcional, recomendado) crea 5 usuarios, 5 empleados, acreditados de prueba y sus
# personas relacionadas (aval/cónyuge/representante legal/beneficiario).
# También asegura los registros de integración CLI-900, CLI-901 y CLI-902.
pnpm run seed:data

# Arranca el servicio
pnpm run start:dev
```

El servicio queda en `http://localhost:3001`.

## Autenticación

```
POST /auth/login
{ "email": "admin@acreditados-service.local", "password": "Admin123!" }
```

Responde un `accessToken` (JWT). Todas las rutas de `acreditados` y de
`personas-relacionadas` requieren `Authorization: Bearer <token>`; la Matriz PLD
(denuncias-app) hace login con `external.services.acreditados.usuario` antes de consultar.
Las rutas de `usuarios` además requieren rol `ADMIN`. En `empleados`, `ADMIN` y
`ANALISTA` pueden consultar y solo `ADMIN` da de alta, edita y elimina.
`admin@acreditados-service.local` es un alias del administrador de prueba
existente y acepta `Admin123!`; no crea un usuario adicional.

## Endpoints principales

- `POST /auth/login`
- `POST /usuarios` · `GET /usuarios` · `GET /usuarios/:id` · `PATCH /usuarios/:id` · `DELETE /usuarios/:id` (solo ADMIN; nunca devuelven el hash de la contraseña)
- `GET /empleados` · `GET /empleados/:id` (ADMIN y ANALISTA; `:id` es el UUID o el número de empleado, p. ej. `EMP-0001`)
- `POST /empleados` · `PATCH /empleados/:id` · `DELETE /empleados/:id` (solo ADMIN)
- `GET /acreditados` · `GET /acreditados/:id` (sin filtros; admite códigos públicos como `CLI-900`)
- `POST /acreditados` · `PATCH /acreditados/:id` · `DELETE /acreditados/:id`
- `POST /personas-relacionadas` · `GET /personas-relacionadas?acreditadoId=<uuid-o-codigo>` · `GET /personas-relacionadas/:id` · `PATCH /personas-relacionadas/:id` · `DELETE /personas-relacionadas/:id`

## Domicilio y CURP

Los acreditados y empleados comparten el mismo domicilio desglosado
(`src/common/domicilio`), que en el JSON va anidado:

```json
"domicilio": {
  "calle": "Insurgentes Sur", "numeroExterior": "1605", "numeroInterior": "301",
  "colonia": "San José Insurgentes", "codigoPostal": "03900",
  "municipio": "Benito Juárez", "entidad": "Ciudad de México", "pais": "México"
}
```

En la base son columnas `domicilio_calle`, `domicilio_numero_exterior`, etc.
`codigoPostal` debe tener 5 dígitos. En empleados todos los campos son opcionales;
en acreditados hay campos obligatorios (ver abajo).

### Datos obligatorios en el alta (`POST /acreditados`)

Son los que la Matriz PLD (denuncias-app) usa para evaluar el crédito y generar
alertas. Un `PATCH` no puede vaciarlos.

| Campo | Regla |
|---|---|
| `tipoPersona`, `nombre` | Nombre o razón social |
| `apellidoPaterno` | Solo personas físicas |
| `rfc` | 13 caracteres en físicas, 12 en morales (se pasa a mayúsculas) |
| `fechaNacimiento` | `AAAA-MM-DD`; en morales es la fecha de constitución |
| `paisNacimiento`, `nacionalidad` | ISO-3 (`MEX`), gentilicio (`MEXICANA`) o nombre (`MEXICO`) |
| `actividadEconomica` | Clave SAT de `cat_actividad_economica`, 6 o 7 dígitos entre `100008` y `9999999` |
| `fechaInicioActividad` | `AAAA-MM-DD` |
| `domicilio` | `localidadId` (id de `cat_localidad`), `calle`, `numeroExterior`, `colonia` y `codigoPostal` |
| `creditoSolicitado` | Todos sus campos; ids de `cat_tipo_credito` (1-3), `cat_origen_recurso` (1-5), `cat_destino_recurso` (1-4) y `cat_canal_pago` (1-3) |

`curp` es opcional (los extranjeros no tienen) pero se valida si viene.
`historialCrediticio` es opcional; si viene y no se manda `tieneHistorial`, este
se calcula del historial. Crédito e historial se guardan como JSONB. Los registros
anteriores conservan sus valores (por ejemplo, actividades en texto) hasta que se editen.

```json
{
  "domicilio": {
    "localidadId": 105250, "calle": "CALLE 22", "numeroExterior": "10",
    "colonia": "CENTRO", "codigoPostal": "06000"
  },
  "actividadEconomica": "8400004",
  "creditoSolicitado": {
    "referencia": "CRED-0001",
    "tipoCreditoId": 2,
    "monto": 150000,
    "origenRecursosId": 2,
    "destinoRecursosId": 2,
    "canalPagoId": 1
  },
  "historialCrediticio": [
    {
      "referencia": "CRED-0000",
      "tipoCreditoId": 1,
      "monto": 20000,
      "fechaOtorgamiento": "2023-02-10",
      "estatus": "PAGADO"
    }
  ]
}
```

El domicilio solo valida que `localidadId` sea un entero positivo; no se agregó un
catálogo de localidades. La Matriz revisa que la localidad exista y esté activa
al importar al acreditado.

La CURP (acreditados, empleados y personas relacionadas) se valida con `@IsCurp()`
(`src/common/curp`): se pasa a mayúsculas y se revisan estructura, fecha real,
clave de entidad y dígito verificador. En acreditados además se exige que la fecha
de la CURP coincida con `fechaNacimiento` y que una persona moral no tenga CURP.

## Empleados

Obligatorios en el alta: `numeroEmpleado` (se pasa a mayúsculas), `nombre`
(nombre completo, que es como la Matriz lo busca en listas), `curp` y `rfc`
(13 caracteres). No se repiten entre empleados el número, la CURP ni la cuenta
de acceso; un `PATCH` no puede vaciar los obligatorios.

```json
{
  "numeroEmpleado": "EMP-0006",
  "nombre": "MARTHA GONZALEZ MORENO",
  "curp": "GOMM920315MDFNRR07",
  "rfc": "GOMM920315AB1",
  "puesto": "Cajera",
  "area": "Operaciones",
  "sucursal": "Puebla",
  "fechaIngreso": "2024-02-01",
  "usuarioId": null,
  "domicilio": { "calle": "Av. Juárez", "numeroExterior": "2915", "codigoPostal": "72160" }
}
```

La migración `SepararEmpleadosDeUsuarios` pasó a `empleados` a los usuarios que
tenían CURP o RFC (con números `EMP-0001`, `EMP-0002`, ...) y quitó esos datos de
`usuarios`. Su `down` los regresa a los usuarios ligados.

**En la Matriz PLD (denuncias-app)** hay que apuntar los empleados al nuevo endpoint:
`EMPLEADOS_SERVICE_URL=http://localhost:3001/empleados`. Su `EmpleadoExternoAdapter`
lee `id`, `nombre`, `rfc` y `activo`, que `/empleados` devuelve igual; el área la
toma de `rol`, que aquí se llama `area`, así que hay que ajustar ese mapeo para no
perderla.

## Caja de prueba

`/caja` simula la caja de la SOFOM: manda los movimientos a la Matriz PLD con el
token de sistema del satélite (`POST {url}/{tenantId}/oauth/token`, scope
`operaciones:write`). Solo ADMIN.

La conexión con la SOFOM se captura en el panel, sección **Conexión con SOFOM**, y
se guarda en la tabla `conexion_pld` (una sola SOFOM activa). El `clientSecret` no
se devuelve nunca; al actualizar se puede omitir para conservar el guardado.

```bash
GET  /conexion-pld          # { configurada, url, tenantId, clientId, tieneSecreto, actualizadoEn }
PUT  /conexion-pld          # { url, tenantId, clientId, clientSecret? }
POST /conexion-pld/prueba   # pide un token a la Matriz con lo guardado
```

```bash
# 1. Movimiento: toma del acreditado nombre, RFC, tipo de persona y crédito.
POST /caja/movimientos
{ "acreditadoId": "001-00270-02", "tipoMovimiento": "GARANTÍA LÍQUIDA",
  "tipoGarantia": "GARANTIA EXHIBIDA", "importe": 4000000, "moneda": "MXN", "formaPago": "E" }
# → { folioOperacion, operacion, evaluacion: { requiereAutorizacion, alertas, ... } }

# 2. Si requiereAutorizacion: la decisión de caja (empleados por id o número).
POST /caja/movimientos/{folioOperacion}/autorizacion
{ "estatus": "AUTORIZADO", "solicitanteId": "EMP-0001", "autorizanteId": "EMP-0002" }
```

Los tipos de movimiento son los tipos de operación del perfil transaccional: `ABONO A CRÉDITO`,
`DESEMBOLSO`, `GARANTÍA LÍQUIDA`, `OTROS INGRESOS` e `INVERSIONES`; en garantía líquida
`tipoGarantia` (`GARANTIA EXHIBIDA` o `GARANTIA ADICIONAL`) es obligatorio. El ejecutivo
declara el perfil por líneas (`perfilTransaccional.lineas`: tipo de operación, tipo de
garantía, periodicidad, operaciones por mes, importe mensual y formas de pago) y la Matriz
compara cada movimiento con la línea de su tipo.

`pnpm run seed:caja [codigoAcreditado]` manda tres movimientos (autorizado,
rechazado y cancelado) del acreditado `001-00270-02` para la Revisión de Alertas
de Autorización. Los folios son fijos, así que repetirlo no duplica nada.

`pnpm run seed:alertas [CLI-923 CLI-944 ...]` manda a la SOFOM de la conexión guardada
las operaciones de caja de los acreditados de prueba inusuales y relevantes (montos,
país, perfil transaccional, lazos, tercero no declarado y relevante en USD), para
que la Matriz PLD genere sus alertas. Corre antes `seed:data`. Los folios son
fijos; las de seguimiento las manda `seed:seguimiento`.

Los casos de promedio (CLI-928 a CLI-933) tienen fecha de alta de hace 4 u 8
meses: `seed:alertas` manda primero un abono por mes desde el alta y luego la
operación de hoy, que la Matriz compara contra lo declarado y contra el promedio
desde el alta. Si la base se sembró antes de este cambio, vuelve a correr
`seed:data` para que les ponga la fecha de alta.

## Migraciones

Siguiendo la misma convención que en `denuncias-app`: migraciones manuales
(nunca `synchronize: true`, nunca `migration:generate` a ciegas), con
guardas `IF NOT EXISTS` para poder re-ejecutarlas sin romper nada.

Las pendientes se aplican solas al arrancar el servicio (`migrationsRun: true`).
La migración de renombrado conserva los UUID, datos y relaciones existentes, y
asigna códigos públicos a los acreditados que ya estaban guardados.
Las nuevas columnas `pais_nacimiento` y `fecha_inicio_actividad` son opcionales
y se agregan mediante una migración compatible con los datos existentes.
Cada migración nueva se registra en `src/migrations/index.ts`.

```bash
pnpm run migration:run      # aplica migraciones pendientes sin levantar el servicio
pnpm run migration:revert   # revierte la última
```

## Próximos pasos posibles (fuera del alcance de esta primera versión)

- Módulo de `listas` (OFAC, PEP, listas internas) y `consultas` para el
  historial de auditoría de búsquedas — se dejó fuera a propósito por ahora.
- Fuzzy matching con `pg_trgm` sobre `acreditados`/`personas_relacionadas`.
