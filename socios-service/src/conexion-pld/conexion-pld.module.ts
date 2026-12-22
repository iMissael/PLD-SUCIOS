import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConexionPldController } from './conexion-pld.controller';
import { ConexionPld } from './conexion-pld.entity';
import { ConexionPldService } from './conexion-pld.service';
import { OperacionesPruebaService } from '../operaciones-prueba/operaciones-prueba.service';

@Module({
  imports: [TypeOrmModule.forFeature([ConexionPld])],
  controllers: [ConexionPldController],
  providers: [ConexionPldService, OperacionesPruebaService],
  exports: [ConexionPldService],
})
export class ConexionPldModule {}
