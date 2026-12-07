import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { FindOptionsWhere, Not, Repository } from 'typeorm';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { Empleado } from './entities/empleado.entity';
import { CreateEmpleadoDto } from './dto/create-empleado.dto';
import { UpdateEmpleadoDto } from './dto/update-empleado.dto';

/** Se piden en el alta y no se pueden vaciar después. */
const CAMPOS_OBLIGATORIOS = ['numeroEmpleado', 'nombre', 'curp', 'rfc'] as const;

@Injectable()
export class EmpleadosService {
  constructor(
    @InjectRepository(Empleado)
    private readonly empleadosRepo: Repository<Empleado>,
    @InjectRepository(Usuario)
    private readonly usuariosRepo: Repository<Usuario>,
  ) {}

  async create(dto: CreateEmpleadoDto): Promise<Empleado> {
    const empleado = this.empleadosRepo.create(dto);
    await this.validarUnicos(empleado);
    return this.empleadosRepo.save(empleado);
  }

  findAll(): Promise<Empleado[]> {
    return this.empleadosRepo.find({ order: { numeroEmpleado: 'ASC' } });
  }

  /** Acepta el UUID o el número de empleado. */
  async findOne(id: string): Promise<Empleado> {
    const where: FindOptionsWhere<Empleado>[] = [{ numeroEmpleado: id.toUpperCase() }];
    if (isUUID(id)) where.push({ id });
    const empleado = await this.empleadosRepo.findOne({ where });
    if (!empleado) throw new NotFoundException('Empleado no encontrado');
    return empleado;
  }

  async update(id: string, dto: UpdateEmpleadoDto): Promise<Empleado> {
    const vaciados = CAMPOS_OBLIGATORIOS.filter(
      (campo) => campo in dto && (dto[campo] === null || dto[campo] === ''),
    );
    if (vaciados.length > 0) {
      throw new BadRequestException(vaciados.map((campo) => `${campo} es obligatorio`));
    }
    const empleado = await this.findOne(id);
    Object.assign(empleado, dto);
    await this.validarUnicos(empleado);
    return this.empleadosRepo.save(empleado);
  }

  async remove(id: string): Promise<void> {
    const empleado = await this.findOne(id);
    await this.empleadosRepo.remove(empleado);
  }

  /** Número de empleado, CURP y cuenta de acceso no se pueden repetir entre empleados. */
  private async validarUnicos(empleado: Empleado): Promise<void> {
    const otro = (where: FindOptionsWhere<Empleado>) =>
      this.empleadosRepo.exists({
        where: empleado.id ? { ...where, id: Not(empleado.id) } : where,
      });

    if (await otro({ numeroEmpleado: empleado.numeroEmpleado })) {
      throw new ConflictException(`Ya existe un empleado con el número ${empleado.numeroEmpleado}`);
    }
    if (empleado.curp && (await otro({ curp: empleado.curp }))) {
      throw new ConflictException('Ya existe un empleado con esa CURP');
    }
    if (empleado.usuarioId) {
      if (!(await this.usuariosRepo.exists({ where: { id: empleado.usuarioId } }))) {
        throw new BadRequestException('usuarioId no corresponde a ningún usuario');
      }
      if (await otro({ usuarioId: empleado.usuarioId })) {
        throw new ConflictException('Esa cuenta de acceso ya está ligada a otro empleado');
      }
    }
  }
}
