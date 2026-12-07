import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { RolUsuario } from '../usuarios/entities/usuario.entity';
import { CreateProductoCreditoDto } from './dto/create-producto-credito.dto';
import { UpdateProductoCreditoDto } from './dto/update-producto-credito.dto';
import { ProductosCreditoService } from './productos-credito.service';

// Catálogo de productos de crédito (módulo ejecutivo). Lo consultan ADMIN y ANALISTA; solo ADMIN
// lo modifica. La Matriz PLD entra con la cuenta de administrador y solo lo consulta.
@Controller('productos-credito')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProductosCreditoController {
  constructor(private readonly productosService: ProductosCreditoService) {}

  @Post()
  @Roles(RolUsuario.ADMIN)
  create(@Body() dto: CreateProductoCreditoDto) {
    return this.productosService.create(dto);
  }

  @Get()
  @Roles(RolUsuario.ADMIN, RolUsuario.ANALISTA)
  findAll(@Query('q') q?: string, @Query('activos') activos?: string) {
    return this.productosService.findAll(q, activos === 'true');
  }

  @Get(':id')
  @Roles(RolUsuario.ADMIN, RolUsuario.ANALISTA)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.productosService.findOne(id);
  }

  @Patch(':id')
  @Roles(RolUsuario.ADMIN)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProductoCreditoDto) {
    return this.productosService.update(id, dto);
  }

  @Delete(':id')
  @Roles(RolUsuario.ADMIN)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.productosService.remove(id);
  }
}
