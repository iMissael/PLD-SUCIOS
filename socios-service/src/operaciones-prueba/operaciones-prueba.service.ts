import { ConflictException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ConexionPldService } from '../conexion-pld/conexion-pld.service';
import { enviarOperacionesDeAlertas } from '../seeds/seed-alertas';
import { enviarOperacionesDeAutorizacion } from '../seeds/seed-caja';
import { enviarOperacionesDeSeguimiento } from '../seeds/seed-seguimiento';
import { resumenVacio, sumarResumen, type Bitacora, type ResumenEnvio } from './resumen';

export interface ResultadoEnvio extends ResumenEnvio {
  tenantId: string;
  lineas: string[];
}

/**
 * Manda a la SOFOM conectada las operaciones de prueba de seed:caja, seed:alertas y seed:seguimiento, para que la
 * Matriz genere sus alertas. Los folios son fijos: repetirlo reevalúa lo mismo, no duplica operaciones.
 */
@Injectable()
export class OperacionesPruebaService {
  private enCurso = false;

  constructor(
    private readonly dataSource: DataSource,
    private readonly conexion: ConexionPldService,
  ) {}

  async enviarTodas(): Promise<ResultadoEnvio> {
    if (this.enCurso) {
      throw new ConflictException('Ya se están enviando las operaciones de prueba; espera a que termine.');
    }
    this.enCurso = true;
    try {
      const pld = await this.conexion.clienteActivo();
      const lineas: string[] = [];
      const log: Bitacora = (linea) => lineas.push(linea);
      const grupos: [string, () => Promise<ResumenEnvio>][] = [
        ['Autorización', () => enviarOperacionesDeAutorizacion(this.dataSource, pld, log)],
        ['Inusuales y relevantes', () => enviarOperacionesDeAlertas(this.dataSource, pld, log)],
        ['Seguimiento', () => enviarOperacionesDeSeguimiento(this.dataSource, pld, log)],
      ];
      let total = resumenVacio();
      for (const [nombre, enviar] of grupos) {
        log(`\n== ${nombre}`);
        try {
          total = sumarResumen(total, await enviar());
        } catch (e) {
          total.errores++;
          log(`ERROR ${e instanceof Error ? e.message : String(e)}`);
        }
      }
      return { tenantId: pld.tenantId, ...total, lineas };
    } finally {
      this.enCurso = false;
    }
  }
}
