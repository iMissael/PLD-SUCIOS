import { MigrationInterface, QueryRunner } from 'typeorm';

const COLUMNAS_DOMICILIO = [
  'domicilio_localidad_id',
  'domicilio_calle',
  'domicilio_numero_exterior',
  'domicilio_numero_interior',
  'domicilio_colonia',
  'domicilio_codigo_postal',
  'domicilio_municipio',
  'domicilio_entidad',
  'domicilio_pais',
];
const DOMICILIO = COLUMNAS_DOMICILIO.map((c) => `"${c}"`).join(', ');
const DOMICILIO_U = COLUMNAS_DOMICILIO.map((c) => `u."${c}"`).join(', ');

const DEFINICION_DOMICILIO = `
  "domicilio_localidad_id" integer,
  "domicilio_calle" varchar,
  "domicilio_numero_exterior" varchar,
  "domicilio_numero_interior" varchar,
  "domicilio_colonia" varchar,
  "domicilio_codigo_postal" varchar(5),
  "domicilio_municipio" varchar,
  "domicilio_entidad" varchar,
  "domicilio_pais" varchar`;

/**
 * Separa a los empleados de las cuentas de acceso:
 * - Crea `empleados` (número de empleado, nombre, CURP, RFC, puesto, área,
 *   sucursal, domicilio, ...).
 * - Copia ahí a los usuarios que tenían CURP o RFC, ligados por `usuario_id`.
 * - Quita CURP, RFC y domicilio de `usuarios`, que queda solo para login y rol.
 */
export class SepararEmpleadosDeUsuarios1792600005000 implements MigrationInterface {
  name = 'SepararEmpleadosDeUsuarios1792600005000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "empleados" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "numero_empleado" varchar NOT NULL,
        "nombre" varchar NOT NULL,
        "curp" varchar,
        "rfc" varchar,
        "puesto" varchar,
        "area" varchar,
        "sucursal" varchar,
        "fecha_ingreso" date,
        "email" varchar,
        "telefono" varchar,
        "activo" boolean NOT NULL DEFAULT true,
        ${DEFINICION_DOMICILIO},
        "usuario_id" uuid,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_empleados_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_empleados_numero_empleado" UNIQUE ("numero_empleado"),
        CONSTRAINT "FK_empleados_usuario" FOREIGN KEY ("usuario_id")
          REFERENCES "usuarios" ("id") ON DELETE SET NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_empleados_curp"
        ON "empleados" ("curp") WHERE "curp" IS NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_empleados_usuario_id"
        ON "empleados" ("usuario_id") WHERE "usuario_id" IS NOT NULL;
    `);

    // Solo si usuarios todavía tiene las columnas (la migración puede re-ejecutarse).
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'usuarios' AND column_name = 'curp'
        ) THEN
          INSERT INTO "empleados" (
            "numero_empleado", "nombre", "curp", "rfc", "email", "activo", "usuario_id",
            ${DOMICILIO}, "created_at", "updated_at"
          )
          SELECT 'EMP-' || LPAD((ROW_NUMBER() OVER (ORDER BY u."created_at", u."id"))::text, 4, '0'),
                 u."nombre", u."curp", u."rfc", u."email", u."activo", u."id",
                 ${DOMICILIO_U}, u."created_at", u."updated_at"
            FROM "usuarios" u
           WHERE (u."curp" IS NOT NULL OR u."rfc" IS NOT NULL)
             AND NOT EXISTS (SELECT 1 FROM "empleados" e WHERE e."usuario_id" = u."id");

          ALTER TABLE "usuarios"
            DROP COLUMN IF EXISTS "curp",
            DROP COLUMN IF EXISTS "rfc",
            ${COLUMNAS_DOMICILIO.map((c) => `DROP COLUMN IF EXISTS "${c}"`).join(',\n            ')};
        END IF;
      END $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Regresa CURP, RFC y domicilio a los usuarios ligados. Los empleados sin
    // cuenta de acceso no tienen a dónde regresar y se pierden con la tabla.
    await queryRunner.query(`
      ALTER TABLE "usuarios"
        ADD COLUMN IF NOT EXISTS "curp" varchar,
        ADD COLUMN IF NOT EXISTS "rfc" varchar,
        ${DEFINICION_DOMICILIO.split(',').map((c) => `ADD COLUMN IF NOT EXISTS ${c.trim()}`).join(',\n        ')};

      UPDATE "usuarios" u
         SET "curp" = e."curp",
             "rfc" = e."rfc",
             ${COLUMNAS_DOMICILIO.map((c) => `"${c}" = e."${c}"`).join(',\n             ')}
        FROM "empleados" e
       WHERE e."usuario_id" = u."id";

      DROP TABLE IF EXISTS "empleados";
    `);
  }
}
