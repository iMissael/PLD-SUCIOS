import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { FindOptionsWhere, MoreThan, Repository } from 'typeorm';
import { fechaNacimientoDeCurp } from '../common/curp/curp';
import { Acreditado, TipoPersona } from './entities/acreditado.entity';
import { CreateAcreditadoDto } from './dto/create-acreditado.dto';
import { ProductosCreditoService } from '../productos-credito/productos-credito.service';
import { UpdateAcreditadoDto } from './dto/update-acreditado.dto';

/** Datos que la Matriz PLD necesita para evaluar: se piden en el alta y no se pueden vaciar después. */
const CAMPOS_EVALUACION = [
  'rfc',
  'fechaNacimiento',
  'paisNacimiento',
  'nacionalidad',
  'actividadEconomica',
  'fechaInicioActividad',
  'domicilio',
  'creditoSolicitado',
] as const;

const LIMITE_MAXIMO_PAGINA = 1000;

@Injectable()
export class AcreditadosService {
  constructor(
    @InjectRepository(Acreditado)
    private readonly acreditadosRepo: Repository<Acreditado>,
    private readonly productosCredito: ProductosCreditoService,
  ) {}

  async create(dto: CreateAcreditadoDto): Promise<Acreditado> {
    const acreditado = this.acreditadosRepo.create({
      ...dto,
      codigo: dto.codigo ?? `ACR-${randomUUID()}`,
      // Sin fechaAlta (o con null) se omite la columna y aplica el DEFAULT CURRENT_DATE.
      fechaAlta: dto.fechaAlta ?? undefined,
      tieneHistorial:
        dto.tieneHistorial ?? (dto.historialCrediticio?.length ?? 0) > 0,
    });
    this.validarCurp(acreditado);
    await this.validarTiposCredito(acreditado);
    return this.acreditadosRepo.save(acreditado);
  }

  findAll(): Promise<Acreditado[]> {
    return this.acreditadosRepo.find({ relations: ['personasRelacionadas'] });
  }

  /** Página por cursor: los acreditados con código mayor a `despuesDe`, en orden de código. */
  findPagina(despuesDe: string | undefined, limite: string): Promise<Acreditado[]> {
    const tamanio = Number(limite);
    if (!Number.isInteger(tamanio) || tamanio < 1 || tamanio > LIMITE_MAXIMO_PAGINA) {
      throw new BadRequestException(
        `limite debe ser un entero entre 1 y ${LIMITE_MAXIMO_PAGINA}`,
      );
    }
    const cursor = despuesDe?.trim();
    return this.acreditadosRepo.find({
      where: cursor ? { codigo: MoreThan(cursor) } : {},
      order: { codigo: 'ASC' },
      take: tamanio,
    });
  }

  async findOne(id: string): Promise<Acreditado> {
    const acreditado = await this.acreditadosRepo.findOne({
      where: this.busquedaPorId(id),
      relations: ['personasRelacionadas'],
    });
    if (!acreditado) throw new NotFoundException('Acreditado no encontrado');
    return acreditado;
  }

  async update(id: string, dto: UpdateAcreditadoDto): Promise<Acreditado> {
    const acreditado = await this.findOne(id);
    Object.assign(acreditado, dto);
    this.validarDatosEvaluacion(dto, acreditado);
    this.validarCurp(acreditado);
    await this.validarTiposCredito(acreditado);
    return this.acreditadosRepo.save(acreditado);
  }

  async remove(id: string): Promise<void> {
    const acreditado = await this.findOne(id);
    await this.acreditadosRepo.remove(acreditado);
  }

  private busquedaPorId(id: string): FindOptionsWhere<Acreditado>[] {
    const where: FindOptionsWhere<Acreditado>[] = [{ codigo: id }];
    if (isUUID(id)) where.push({ id });
    return where;
  }

  private validarDatosEvaluacion(
    dto: UpdateAcreditadoDto,
    acreditado: Acreditado,
  ): void {
    const vaciados: string[] = CAMPOS_EVALUACION.filter(
      (campo) => campo in dto && (dto[campo] === null || dto[campo] === ''),
    );
    if (
      acreditado.tipoPersona !== TipoPersona.MORAL &&
      'apellidoPaterno' in dto &&
      !dto.apellidoPaterno
    ) {
      vaciados.push('apellidoPaterno');
    }
    if (vaciados.length > 0) {
      throw new BadRequestException(
        vaciados.map((campo) => `${campo} es obligatorio para la evaluación PLD`),
      );
    }
  }

  /** El tipo de crédito del crédito solicitado y del historial es la clave de un producto de crédito. */
  private async validarTiposCredito(acreditado: Acreditado): Promise<void> {
    const claves = new Set<number>(
      [acreditado.creditoSolicitado?.tipoCreditoId, ...(acreditado.historialCrediticio ?? []).map((h) => h.tipoCreditoId)]
        .filter((clave): clave is number => typeof clave === 'number'),
    );
    for (const clave of claves) {
      if (!(await this.productosCredito.existe(clave))) {
        throw new BadRequestException(`tipoCreditoId ${clave} no corresponde a ningún producto de crédito`);
      }
    }
  }

  private validarCurp(acreditado: Acreditado): void {
    if (!acreditado.curp) return;
    if (acreditado.tipoPersona === TipoPersona.MORAL) {
      throw new BadRequestException('Una persona moral no tiene CURP');
    }
    if (
      acreditado.fechaNacimiento &&
      fechaNacimientoDeCurp(acreditado.curp) !== acreditado.fechaNacimiento
    ) {
      throw new BadRequestException(
        `La fecha de la CURP (${fechaNacimientoDeCurp(acreditado.curp)}) no coincide con fechaNacimiento (${acreditado.fechaNacimiento})`,
      );
    }
  }
}
