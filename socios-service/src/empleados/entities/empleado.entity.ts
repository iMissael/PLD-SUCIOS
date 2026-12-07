import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Domicilio } from '../../common/domicilio/domicilio.embedded';

/**
 * Empleado de la institución. La Matriz PLD (denuncias-app) los cruza contra
 * listas igual que a los acreditados. Es distinto de `usuarios`, que solo son
 * las cuentas para entrar al sistema; un empleado puede o no tener cuenta.
 */
@Entity('empleados')
export class Empleado {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'numero_empleado', unique: true })
  numeroEmpleado: string;

  // Nombre completo en un solo campo: así lo busca la Matriz al cruzar contra listas.
  @Column()
  nombre: string;

  @Column({ nullable: true })
  curp?: string;

  @Column({ nullable: true })
  rfc?: string;

  @Column({ nullable: true })
  puesto?: string;

  @Column({ nullable: true })
  area?: string;

  @Column({ nullable: true })
  sucursal?: string;

  @Column({ name: 'fecha_ingreso', type: 'date', nullable: true })
  fechaIngreso?: string;

  @Column({ nullable: true })
  email?: string;

  @Column({ nullable: true })
  telefono?: string;

  @Column({ default: true })
  activo: boolean;

  @Column(() => Domicilio, { prefix: false })
  domicilio: Domicilio;

  // Cuenta de acceso (usuarios.id) del empleado, si tiene.
  @Column({ name: 'usuario_id', type: 'uuid', nullable: true })
  usuarioId?: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
