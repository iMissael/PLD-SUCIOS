import { BadGatewayException, BadRequestException, HttpException, Injectable } from '@nestjs/common';
import { AcreditadosService } from '../acreditados/acreditados.service';
import { EmpleadosService } from '../empleados/empleados.service';
import { autorizacionPld, operacionPld } from './caja.mapeo';
import { RegistrarAutorizacionDto } from './dto/registrar-autorizacion.dto';
import { RegistrarMovimientoDto } from './dto/registrar-movimiento.dto';
import { ErrorPld, PldCajaClient } from './pld-caja.client';

/** Simula la caja de la SOFOM: manda los movimientos y las autorizaciones a la Matriz PLD. */
@Injectable()
export class CajaService {
  private cliente: PldCajaClient | null = null;

  constructor(
    private readonly acreditados: AcreditadosService,
    private readonly empleados: EmpleadosService,
  ) {}

  async registrarMovimiento(dto: RegistrarMovimientoDto) {
    const acreditado = await this.acreditados.findOne(dto.acreditadoId);
    const operacion = operacionPld(acreditado, dto);
    const evaluacion = await this.conPld((pld) => pld.evaluar(operacion));
    return { folioOperacion: operacion.folioOperacion, operacion, evaluacion };
  }

  async registrarAutorizacion(folioOperacion: string, dto: RegistrarAutorizacionDto) {
    if (dto.estatus !== 'CANCELADO' && !dto.autorizanteId) {
      throw new BadRequestException(`autorizanteId es obligatorio para ${dto.estatus}`);
    }
    const solicitante = await this.empleados.findOne(dto.solicitanteId);
    const autorizante = dto.autorizanteId ? await this.empleados.findOne(dto.autorizanteId) : null;
    const autorizacion = autorizacionPld(dto.estatus, solicitante, autorizante, dto);
    return this.conPld((pld) => pld.registrarAutorizacion(folioOperacion, autorizacion));
  }

  /** Los errores de validación de la Matriz se devuelven tal cual; los demás como 502. */
  private async conPld<T>(llamada: (pld: PldCajaClient) => Promise<T>): Promise<T> {
    try {
      this.cliente ??= PldCajaClient.desdeEntorno();
      return await llamada(this.cliente);
    } catch (e) {
      if (e instanceof ErrorPld) {
        if (e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 403) {
          throw new HttpException({ origen: 'Matriz PLD', detalle: e.detalle }, e.status);
        }
        throw new BadGatewayException({ origen: 'Matriz PLD', status: e.status, detalle: e.detalle });
      }
      if (e instanceof HttpException) throw e;
      throw new BadGatewayException(`No se pudo contactar a la Matriz PLD: ${(e as Error).message}`);
    }
  }
}
