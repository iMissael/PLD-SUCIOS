import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Catálogo de productos de crédito del módulo ejecutivo. El id es la clave del producto: es el
 * `tipoCreditoId` de los créditos de los acreditados. Se cargan los productos de ejemplo con las
 * claves 1 a 4 (los acreditados de prueba usan las 1 a 3).
 */
export class ProductosCredito1792600007000 implements MigrationInterface {
  name = 'ProductosCredito1792600007000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "productos_credito" (
        "id" SERIAL PRIMARY KEY,
        "descripcion" varchar NOT NULL UNIQUE,
        "tasa_interes_normal_minima" numeric(7,2) NOT NULL,
        "tasa_interes_normal_maxima" numeric(7,2) NOT NULL,
        "tasa_interes_moratorio_minima" numeric(7,2) NOT NULL,
        "tasa_interes_moratorio_maxima" numeric(7,2) NOT NULL,
        "importe_minimo" numeric(14,2),
        "importe_maximo" numeric(14,2),
        "activo" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now()
      );
    `);
    await queryRunner.query(`
      INSERT INTO "productos_credito" ("id", "descripcion", "tasa_interes_normal_minima", "tasa_interes_normal_maxima",
                                       "tasa_interes_moratorio_minima", "tasa_interes_moratorio_maxima",
                                       "importe_minimo", "importe_maximo")
      VALUES (1, 'CREDINOMINA SICANET', 10, 100, 29, 220, 3000, 100000),
             (2, 'CREDITO EMPRESARIAL', 18, 28, 36, 56, NULL, NULL),
             (3, 'CREDIPLUS', 75, 75, 150, 150, NULL, NULL),
             (4, 'CREDIMAX', 4, 5, 10, 15, NULL, NULL)
      ON CONFLICT ("id") DO NOTHING;
    `);
    await queryRunner.query(`
      SELECT setval(pg_get_serial_sequence('productos_credito', 'id'),
                    GREATEST((SELECT MAX("id") FROM "productos_credito"), 1));
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "productos_credito";`);
  }
}
