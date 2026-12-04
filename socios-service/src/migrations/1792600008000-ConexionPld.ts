import { MigrationInterface, QueryRunner } from 'typeorm';

/** Una sola fila (id = 1): la SOFOM a la que la caja manda los movimientos. Reemplaza a las variables PLD_*. */
export class ConexionPld1792600008000 implements MigrationInterface {
  name = 'ConexionPld1792600008000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "conexion_pld" (
        "id" integer PRIMARY KEY DEFAULT 1 CHECK ("id" = 1),
        "url" varchar NOT NULL,
        "tenant_id" varchar NOT NULL,
        "client_id" varchar NOT NULL,
        "client_secret" varchar NOT NULL,
        "actualizado_en" timestamptz NOT NULL DEFAULT now()
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "conexion_pld";`);
  }
}
