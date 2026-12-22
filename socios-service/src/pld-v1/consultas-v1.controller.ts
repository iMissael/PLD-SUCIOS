import { Controller, Get, HttpException, HttpStatus, Param, Query, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { FindOptionsWhere, ILike, Repository } from 'typeorm';
import { Acreditado } from '../acreditados/entities/acreditado.entity';
import { Empleado } from '../empleados/entities/empleado.entity';
import { ProductoCredito } from '../productos-credito/entities/producto-credito.entity';
import { PREFIJO_INTERNO } from './pld-v1.config';
import {
  acreditadoDetalle,
  acreditadoResumen,
  empleadoV1,
  paginacion,
  PaginaV1,
  productoCreditoV1,
} from './presentacion-v1';
import { SistemaTokenGuard } from './sistema-token.guard';

/**
 * Consultas del contrato v1 para la Matriz PLD. Se llaman como `/acreditados`, `/empleados` y
 * `/productos-credito` con token de sistema (ver `rutaContratoPld`). Listados: `q` (texto), `page` (desde 1) y `size`; responden
 * `{contenido, pagina, tamanio, total}`. Detalle inexistente: 404, que PLD lee como "no existe".
 */
@Controller(PREFIJO_INTERNO)
@UseGuards(SistemaTokenGuard)
export class ConsultasV1Controller {
  constructor(
    @InjectRepository(Acreditado) private readonly acreditados: Repository<Acreditado>,
    @InjectRepository(Empleado) private readonly empleados: Repository<Empleado>,
    @InjectRepository(ProductoCredito) private readonly productos: Repository<ProductoCredito>,
  ) {}

  @Get('acreditados')
  async listarAcreditados(@Query('q') q?: string, @Query('page') page?: string, @Query('size') size?: string) {
    const { pagina, tamanio } = paginacion(page, size);
    const texto = q?.trim();
    const where: FindOptionsWhere<Acreditado>[] | undefined = texto
      ? ['nombre', 'apellidoPaterno', 'apellidoMaterno', 'rfc', 'curp', 'codigo'].map(
          (campo) => ({ [campo]: ILike(`%${texto}%`) }) as FindOptionsWhere<Acreditado>,
        )
      : undefined;
    const [filas, total] = await this.acreditados.findAndCount({
      where,
      order: { codigo: 'ASC' },
      skip: (pagina - 1) * tamanio,
      take: tamanio,
    });
    return pagina_(filas.map(acreditadoResumen), pagina, tamanio, total);
  }

  /** `incluir` acepta `creditos`, `perfil` o ambos separados por coma. */
  @Get('acreditados/:referencia')
  async acreditado(@Param('referencia') referencia: string, @Query('incluir') incluir?: string) {
    const where: FindOptionsWhere<Acreditado>[] = [{ codigo: referencia }];
    if (isUUID(referencia)) where.push({ id: referencia });
    const acreditado = await this.acreditados.findOne({ where });
    if (!acreditado) throw noEncontrado('ACREDITADO_NO_ENCONTRADO', 'Acreditado no encontrado.');
    const partes = new Set(
      (incluir ?? '')
        .split(',')
        .map((p) => p.trim().toLowerCase())
        .filter(Boolean),
    );
    return acreditadoDetalle(acreditado, partes);
  }

  @Get('empleados')
  async listarEmpleados(@Query('q') q?: string, @Query('page') page?: string, @Query('size') size?: string) {
    const { pagina, tamanio } = paginacion(page, size);
    const texto = q?.trim();
    const where: FindOptionsWhere<Empleado>[] | undefined = texto
      ? ['nombre', 'rfc', 'curp', 'numeroEmpleado'].map(
          (campo) => ({ [campo]: ILike(`%${texto}%`) }) as FindOptionsWhere<Empleado>,
        )
      : undefined;
    const [filas, total] = await this.empleados.findAndCount({
      where,
      order: { nombre: 'ASC', id: 'ASC' },
      skip: (pagina - 1) * tamanio,
      take: tamanio,
    });
    return pagina_(filas.map(empleadoV1), pagina, tamanio, total);
  }

  /** Por id interno (el que devuelve el listado) o por número de empleado. */
  @Get('empleados/:id')
  async empleado(@Param('id') id: string) {
    const where: FindOptionsWhere<Empleado>[] = [{ numeroEmpleado: id.toUpperCase() }];
    if (isUUID(id)) where.push({ id });
    const empleado = await this.empleados.findOne({ where });
    if (!empleado) throw noEncontrado('EMPLEADO_NO_ENCONTRADO', 'Empleado no encontrado.');
    return empleadoV1(empleado);
  }

  @Get('productos-credito')
  async listarProductos(@Query('q') q?: string, @Query('page') page?: string, @Query('size') size?: string) {
    const { pagina, tamanio } = paginacion(page, size);
    const texto = q?.trim();
    const where: FindOptionsWhere<ProductoCredito>[] | undefined = texto
      ? [
          { descripcion: ILike(`%${texto}%`) },
          ...(/^\d+$/.test(texto) ? [{ id: Number(texto) }] : []),
        ]
      : undefined;
    const [filas, total] = await this.productos.findAndCount({
      where,
      order: { id: 'ASC' },
      skip: (pagina - 1) * tamanio,
      take: tamanio,
    });
    return pagina_(filas.map(productoCreditoV1), pagina, tamanio, total);
  }

  @Get('productos-credito/:id')
  async producto(@Param('id') id: string) {
    const producto = /^\d+$/.test(id) ? await this.productos.findOne({ where: { id: Number(id) } }) : null;
    if (!producto) throw noEncontrado('PRODUCTO_NO_ENCONTRADO', 'Producto de crédito no encontrado.');
    return productoCreditoV1(producto);
  }
}

function pagina_<T>(contenido: T[], pagina: number, tamanio: number, total: number): PaginaV1<T> {
  return { contenido, pagina, tamanio, total };
}

function noEncontrado(code: string, message: string) {
  return new HttpException({ status: 404, code, message }, HttpStatus.NOT_FOUND);
}
