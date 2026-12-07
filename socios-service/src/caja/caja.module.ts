import { Module } from '@nestjs/common';
import { AcreditadosModule } from '../acreditados/acreditados.module';
import { ConexionPldModule } from '../conexion-pld/conexion-pld.module';
import { EmpleadosModule } from '../empleados/empleados.module';
import { CajaController } from './caja.controller';
import { CajaService } from './caja.service';

@Module({
  imports: [AcreditadosModule, EmpleadosModule, ConexionPldModule],
  controllers: [CajaController],
  providers: [CajaService],
})
export class CajaModule {}
