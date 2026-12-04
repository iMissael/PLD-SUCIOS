import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConexionPldController } from './conexion-pld.controller';
import { ConexionPld } from './conexion-pld.entity';
import { ConexionPldService } from './conexion-pld.service';

@Module({
  imports: [TypeOrmModule.forFeature([ConexionPld])],
  controllers: [ConexionPldController],
  providers: [ConexionPldService],
  exports: [ConexionPldService],
})
export class ConexionPldModule {}
