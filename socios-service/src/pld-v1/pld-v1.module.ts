import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Acreditado } from '../acreditados/entities/acreditado.entity';
import { Empleado } from '../empleados/entities/empleado.entity';
import { ProductoCredito } from '../productos-credito/entities/producto-credito.entity';
import { ConsultasV1Controller } from './consultas-v1.controller';
import { OauthController } from './oauth.controller';
import { secretoTokenV1 } from './pld-v1.config';
import { SistemaTokenGuard } from './sistema-token.guard';

/** Contrato v1 que consume la Matriz PLD: token de sistema y consultas de solo lectura. */
@Module({
  imports: [
    TypeOrmModule.forFeature([Acreditado, Empleado, ProductoCredito]),
    JwtModule.registerAsync({ useFactory: () => ({ secret: secretoTokenV1() }) }),
  ],
  controllers: [OauthController, ConsultasV1Controller],
  providers: [SistemaTokenGuard],
  exports: [JwtModule],
})
export class PldV1Module {}
