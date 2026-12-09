import { Body, Controller, Delete, Get, HttpCode, Post, Put, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { RolUsuario } from '../usuarios/entities/usuario.entity';
import { ConexionPldService } from './conexion-pld.service';
import { GuardarConexionPldDto } from './dto/guardar-conexion-pld.dto';
import { OperacionesPruebaService } from '../operaciones-prueba/operaciones-prueba.service';

// Conexión con la SOFOM en la Matriz PLD: solo ADMIN la consulta y la cambia; el secreto nunca se devuelve.
@Controller('conexion-pld')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RolUsuario.ADMIN)
export class ConexionPldController {
  constructor(
    private readonly conexion: ConexionPldService,
    private readonly operacionesPrueba: OperacionesPruebaService,
  ) {}

  @Get()
  obtener() {
    return this.conexion.obtener();
  }

  @Put()
  guardar(@Body() dto: GuardarConexionPldDto) {
    return this.conexion.guardar(dto);
  }

  /** Borra la conexión actual para conectar el servicio a otra SOFOM. */
  @Delete()
  desconectar() {
    return this.conexion.desconectar();
  }

  @Post('prueba')
  @HttpCode(200)
  probar() {
    return this.conexion.probar();
  }

  /** Manda a la SOFOM conectada las operaciones de prueba (autorización, inusuales/relevantes y seguimiento). */
  @Post('operaciones-prueba')
  @HttpCode(200)
  enviarOperacionesPrueba() {
    return this.operacionesPrueba.enviarTodas();
  }
}
