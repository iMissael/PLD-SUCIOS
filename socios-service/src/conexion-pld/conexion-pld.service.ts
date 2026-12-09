import { BadGatewayException, BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ErrorPld, PldCajaClient } from '../caja/pld-caja.client';
import { GuardarConexionPldDto } from './dto/guardar-conexion-pld.dto';
import { ConexionPld } from './conexion-pld.entity';

/** Lo que el panel puede ver de la conexión: todo menos el secreto. */
export interface ConexionPldVista {
  configurada: boolean;
  url: string | null;
  tenantId: string | null;
  clientId: string | null;
  tieneSecreto: boolean;
  actualizadoEn: Date | null;
}

/**
 * Credenciales de la SOFOM (client_credentials de la Matriz PLD) capturadas en el panel. La caja manda los
 * movimientos con ellas; el secreto se guarda en la base del servicio y nunca se devuelve.
 */
@Injectable()
export class ConexionPldService {
  private cliente: PldCajaClient | null = null;

  constructor(@InjectRepository(ConexionPld) private readonly repo: Repository<ConexionPld>) {}

  async obtener(): Promise<ConexionPldVista> {
    return vista(await this.repo.findOneBy({ id: 1 }));
  }

  async guardar(dto: GuardarConexionPldDto): Promise<ConexionPldVista> {
    const actual = await this.repo.findOneBy({ id: 1 });
    const otraSofom =
      actual !== null && (actual.tenantId !== dto.tenantId.trim() || actual.clientId !== dto.clientId.trim());
    // El secreto guardado es de la SOFOM anterior: con otra SOFOM o client ID hay que capturar el suyo.
    const clientSecret = dto.clientSecret?.trim() || (otraSofom ? undefined : actual?.clientSecret);
    if (!clientSecret) {
      throw new BadRequestException(
        otraSofom
          ? 'Cambiaste de SOFOM o de client ID: captura el client secret de la nueva conexión.'
          : 'clientSecret es obligatorio la primera vez',
      );
    }
    await this.repo.save({
      id: 1,
      url: dto.url.trim().replace(/\/+$/, ''),
      tenantId: dto.tenantId.trim(),
      clientId: dto.clientId.trim(),
      clientSecret,
    });
    this.cliente = null;
    return vista(await this.repo.findOneBy({ id: 1 }));
  }

  /** Borra la conexión para capturar la de otra SOFOM; la caja deja de mandar movimientos hasta entonces. */
  async desconectar(): Promise<ConexionPldVista> {
    await this.repo.delete({ id: 1 });
    this.cliente = null;
    return vista(null);
  }

  /** Pide un token a la Matriz con las credenciales guardadas. */
  async probar(): Promise<{ ok: true; tenantId: string }> {
    const cliente = await this.clienteActivo();
    try {
      await cliente.probar();
      return { ok: true, tenantId: cliente.tenantId };
    } catch (e) {
      if (e instanceof ErrorPld && e.status === 404) {
        throw new BadGatewayException({
          origen: 'Matriz PLD',
          status: 404,
          detalle:
            `no existe ${cliente.urlToken}. Revisa que la URL sea la del backend de la Matriz ` +
            '(p. ej. http://localhost:8080/sicanetsc/pld, no la del front) y que el tenant exista.',
        });
      }
      if (e instanceof ErrorPld) {
        throw new BadGatewayException({ origen: 'Matriz PLD', status: e.status, detalle: e.detalle });
      }
      throw new BadGatewayException(`No se pudo contactar a la Matriz PLD: ${(e as Error).message}`);
    }
  }

  /** Cliente de la Matriz con la conexión guardada; se reutiliza (y su token) hasta que cambie la conexión. */
  async clienteActivo(): Promise<PldCajaClient> {
    if (this.cliente) return this.cliente;
    const conexion = await this.repo.findOneBy({ id: 1 });
    if (!conexion) {
      throw new NotFoundException('No hay conexión con la SOFOM: captúrala en la sección Conexión con SOFOM.');
    }
    this.cliente = new PldCajaClient(conexion);
    return this.cliente;
  }
}

function vista(c: ConexionPld | null): ConexionPldVista {
  return {
    configurada: c !== null,
    url: c?.url ?? null,
    tenantId: c?.tenantId ?? null,
    clientId: c?.clientId ?? null,
    tieneSecreto: Boolean(c?.clientSecret),
    actualizadoEn: c?.actualizadoEn ?? null,
  };
}
