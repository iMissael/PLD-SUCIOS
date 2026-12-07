import { MigrationInterface, QueryRunner } from 'typeorm';

export class PerfilTransaccionalAcreditados1792600006000
  implements MigrationInterface
{
  name = 'PerfilTransaccionalAcreditados1792600006000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "acreditados"
        ADD COLUMN IF NOT EXISTS "perfil_transaccional" jsonb;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "acreditados"
        DROP COLUMN IF EXISTS "perfil_transaccional";
    `);
  }
}
