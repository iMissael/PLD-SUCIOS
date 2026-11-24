import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductoCredito } from './entities/producto-credito.entity';
import { ProductosCreditoController } from './productos-credito.controller';
import { ProductosCreditoService } from './productos-credito.service';

@Module({
  imports: [TypeOrmModule.forFeature([ProductoCredito])],
  controllers: [ProductosCreditoController],
  providers: [ProductosCreditoService],
  exports: [ProductosCreditoService],
})
export class ProductosCreditoModule {}
