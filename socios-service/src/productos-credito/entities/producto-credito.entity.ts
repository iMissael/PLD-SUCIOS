import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** numeric de Postgres llega como texto; aquí se expone como número. */
const numero = {
  to: (valor?: number | null) => valor,
  from: (valor?: string | null) => (valor === null || valor === undefined ? null : Number(valor)),
};

/**
 * Producto de crédito del módulo ejecutivo (CREDINOMINA, CREDIPLUS...). La Matriz PLD no los
 * crea: los consulta y a cada uno le asigna su nivel de riesgo. El `id` es la clave del producto
 * y es el `tipoCreditoId` de los créditos de los acreditados.
 */
@Entity('productos_credito')
export class ProductoCredito {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  descripcion: string;

  @Column({ name: 'tasa_interes_normal_minima', type: 'numeric', precision: 7, scale: 2, transformer: numero })
  tasaInteresNormalMinima: number;

  @Column({ name: 'tasa_interes_normal_maxima', type: 'numeric', precision: 7, scale: 2, transformer: numero })
  tasaInteresNormalMaxima: number;

  @Column({ name: 'tasa_interes_moratorio_minima', type: 'numeric', precision: 7, scale: 2, transformer: numero })
  tasaInteresMoratorioMinima: number;

  @Column({ name: 'tasa_interes_moratorio_maxima', type: 'numeric', precision: 7, scale: 2, transformer: numero })
  tasaInteresMoratorioMaxima: number;

  @Column({ name: 'importe_minimo', type: 'numeric', precision: 14, scale: 2, nullable: true, transformer: numero })
  importeMinimo?: number | null;

  @Column({ name: 'importe_maximo', type: 'numeric', precision: 14, scale: 2, nullable: true, transformer: numero })
  importeMaximo?: number | null;

  @Column({ default: true })
  activo: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
