import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Acreditado } from './entities/acreditado.entity';
import { ProductosCreditoModule } from '../productos-credito/productos-credito.module';
import { AcreditadosController } from './acreditados.controller';
import { AcreditadosService } from './acreditados.service';

@Module({
  imports: [TypeOrmModule.forFeature([Acreditado]), ProductosCreditoModule],
  controllers: [AcreditadosController],
  providers: [AcreditadosService, JwtAuthGuard],
  exports: [AcreditadosService],
})
export class AcreditadosModule {}
