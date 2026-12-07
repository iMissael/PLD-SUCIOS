import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

@Entity('conexion_pld')
export class ConexionPld {
  @PrimaryColumn({ default: 1 })
  id: number;

  @Column()
  url: string;

  @Column({ name: 'tenant_id' })
  tenantId: string;

  @Column({ name: 'client_id' })
  clientId: string;

  /** Nunca sale en las respuestas de la API. */
  @Column({ name: 'client_secret' })
  clientSecret: string;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date;
}
