import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Not, Repository } from 'typeorm';
import { ProductoCredito } from './entities/producto-credito.entity';
import { CreateProductoCreditoDto } from './dto/create-producto-credito.dto';
import { UpdateProductoCreditoDto } from './dto/update-producto-credito.dto';

@Injectable()
export class ProductosCreditoService {
  constructor(
    @InjectRepository(ProductoCredito)
    private readonly productosRepo: Repository<ProductoCredito>,
  ) {}

  async create(dto: CreateProductoCreditoDto): Promise<ProductoCredito> {
    const producto = this.productosRepo.create(dto);
    await this.validar(producto);
    return this.productosRepo.save(producto);
  }

  /** `q` filtra por clave o descripción; `soloActivos` deja fuera los dados de baja. */
  findAll(q?: string, soloActivos = false): Promise<ProductoCredito[]> {
    const texto = q?.trim();
    const base = soloActivos ? { activo: true } : {};
    const where = texto
      ? [{ ...base, descripcion: ILike(`%${texto}%`) }, ...(/^\d+$/.test(texto) ? [{ ...base, id: Number(texto) }] : [])]
      : base;
    return this.productosRepo.find({ where, order: { id: 'ASC' } });
  }

  async findOne(id: number): Promise<ProductoCredito> {
    const producto = await this.productosRepo.findOne({ where: { id } });
    if (!producto) throw new NotFoundException('Producto de crédito no encontrado');
    return producto;
  }

  async update(id: number, dto: UpdateProductoCreditoDto): Promise<ProductoCredito> {
    const producto = await this.findOne(id);
    Object.assign(producto, dto);
    await this.validar(producto);
    return this.productosRepo.save(producto);
  }

  /** No se borra: los créditos de los acreditados lo siguen citando. Queda inactivo. */
  async remove(id: number): Promise<ProductoCredito> {
    const producto = await this.findOne(id);
    producto.activo = false;
    return this.productosRepo.save(producto);
  }

  async existe(id: number): Promise<boolean> {
    return this.productosRepo.exists({ where: { id } });
  }

  private async validar(p: ProductoCredito): Promise<void> {
    if (p.tasaInteresNormalMinima > p.tasaInteresNormalMaxima) {
      throw new BadRequestException('La tasa de interés normal mínima no puede ser mayor que la máxima');
    }
    if (p.tasaInteresMoratorioMinima > p.tasaInteresMoratorioMaxima) {
      throw new BadRequestException('La tasa de interés moratorio mínima no puede ser mayor que la máxima');
    }
    if (p.importeMinimo != null && p.importeMaximo != null && p.importeMinimo > p.importeMaximo) {
      throw new BadRequestException('El importe mínimo no puede ser mayor que el máximo');
    }
    const repetido = await this.productosRepo.exists({
      where: p.id
        ? { descripcion: ILike(p.descripcion), id: Not(p.id) }
        : { descripcion: ILike(p.descripcion) },
    });
    if (repetido) throw new ConflictException(`Ya existe el producto ${p.descripcion}`);
  }
}
