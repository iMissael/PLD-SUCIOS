import { BadGatewayException, BadRequestException, HttpException, Injectable, Logger } from '@nestjs/common';
import { AcreditadosService } from '../acreditados/acreditados.service';
import { EmpleadosService } from '../empleados/empleados.service';
import { autorizacionPld, operacionPld } from './caja.mapeo';
import { RegistrarAutorizacionDto } from './dto/registrar-autorizacion.dto';
import { RegistrarMovimientoDto } from './dto/registrar-movimiento.dto';
import { ErrorPld, PldCajaClient } from './pld-caja.client';

/**
 * Simula la caja de la SOFOM: manda los movimientos y las autorizaciones a la Matriz PLD. Si PLD_TENANT_ID trae varias
 * SOFOMs, la respuesta es la de la primera y el movimiento se replica a las demás (para pruebas en todas).
 */
@Injectable()
export class CajaService {
  private readonly log = new Logger(CajaService.name);
  private clientes: PldCajaClient[] | null = null;

  constructor(
    private readonly acreditados: AcreditadosService,
    private readonly empleados: EmpleadosService,
  ) {}

  async registrarMovimiento(dto: RegistrarMovimientoDto) {
    const acreditado = await this.acreditados.findOne(dto.acreditadoId);
    const operacion = operacionPld(acreditado, dto);
    const { principal: evaluacion, replicas } = await this.conPld((pld) => pld.evaluar(operacion));
    return { folioOperacion: operacion.folioOperacion, operacion, evaluacion, replicas };
  }

  async registrarAutorizacion(folioOperacion: string, dto: RegistrarAutorizacionDto) {
    if (dto.estatus !== 'CANCELADO' && !dto.autorizanteId) {
      throw new BadRequestException(`autorizanteId es obligatorio para ${dto.estatus}`);
    }
    const solicitante = await this.empleados.findOne(dto.solicitanteId);
    const autorizante = dto.autorizanteId ? await this.empleados.findOne(dto.autorizanteId) : null;
    const autorizacion = autorizacionPld(dto.estatus, solicitante, autorizante, dto);
    return (await this.conPld((pld) => pld.registrarAutorizacion(folioOperacion, autorizacion))).principal;
  }

  /** Los errores de validación de la Matriz se devuelven tal cual; los demás como 502. */
  private async conPld<T>(
    llamada: (pld: PldCajaClient) => Promise<T>,
  ): Promise<{ principal: T; replicas: { tenantId: string; ok: boolean; error?: string }[] }> {
    try {
      this.clientes ??= PldCajaClient.todosDesdeEntorno();
      const [principal, ...otros] = this.clientes;
      const resultado = await llamada(principal);
      const replicas = await Promise.all(
        otros.map(async (pld) => {
          try {
            await llamada(pld);
            return { tenantId: pld.tenantId, ok: true };
          } catch (e) {
            const error = e instanceof Error ? e.message : String(e);
            this.log.warn(`No se replicó a la SOFOM ${pld.tenantId}: ${error}`);
            return { tenantId: pld.tenantId, ok: false, error };
          }
        }),
      );
      return { principal: resultado, replicas };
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
