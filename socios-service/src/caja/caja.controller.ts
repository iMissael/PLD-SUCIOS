import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { RolUsuario } from '../usuarios/entities/usuario.entity';
import { CajaService } from './caja.service';
import { RegistrarAutorizacionDto } from './dto/registrar-autorizacion.dto';
import { RegistrarMovimientoDto } from './dto/registrar-movimiento.dto';

// Caja de prueba: lo que aquí se registra se evalúa en la Matriz PLD con el token de sistema del satélite.
@Controller('caja')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RolUsuario.ADMIN)
export class CajaController {
  constructor(private readonly caja: CajaService) {}

  @Post('movimientos')
  registrarMovimiento(@Body() dto: RegistrarMovimientoDto) {
    return this.caja.registrarMovimiento(dto);
  }

  @Post('movimientos/:folio/autorizacion')
  registrarAutorizacion(@Param('folio') folio: string, @Body() dto: RegistrarAutorizacionDto) {
    return this.caja.registrarAutorizacion(folio, dto);
  }
}
