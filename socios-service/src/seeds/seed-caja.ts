import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { Acreditado } from '../acreditados/entities/acreditado.entity';
import { Empleado } from '../empleados/entities/empleado.entity';
import { PersonaRelacionada } from '../personas-relacionadas/entities/persona-relacionada.entity';
import { autorizacionPld, operacionPld } from '../caja/caja.mapeo';
import { ErrorPld, PldCajaClient, type AutorizacionPld } from '../caja/pld-caja.client';
import { resumenVacio, type Bitacora, type ResumenEnvio } from '../operaciones-prueba/resumen';


/**
 * Manda a la Matriz PLD tres movimientos de caja que piden autorización (autorizado, rechazado y cancelado)
 * para probar la Revisión de Alertas de Autorización. Los folios son fijos: volver a correrlo no duplica nada.
 * Uso: pnpm run seed:caja [codigoAcreditado]   (por omisión 001-00270-02)
 * Usa la conexión con la SOFOM capturada en el panel (sección Conexión con SOFOM).
 */
const ACREDITADO_POR_OMISION = '001-00270-02';
const SOLICITANTE = 'EMP-0001';
const AUTORIZANTE = 'EMP-0002';

const CASOS: { folio: string; tipoMovimiento: string; importe: number; estatus: AutorizacionPld['estatus'] }[] = [
  { folio: 'SEED-AUT-AUTORIZADO-1', tipoMovimiento: 'ABONO A CRÉDITO', importe: 950000, estatus: 'AUTORIZADO' },
  { folio: 'SEED-AUT-RECHAZADO-1', tipoMovimiento: 'GARANTÍA LÍQUIDA', importe: 2500000, estatus: 'RECHAZADO' },
  { folio: 'SEED-AUT-CANCELADO-1', tipoMovimiento: 'GARANTÍA LÍQUIDA', importe: 4000000, estatus: 'CANCELADO' },
];

/**
 * Manda a la SOFOM de `pld` los movimientos que piden autorización y registra su resolución. Repetible: lo que la
 * Matriz ya tiene resuelto se reporta como ya registrado. La usan este seed y el botón del panel.
 */
export async function enviarOperacionesDeAutorizacion(
  dataSource: DataSource,
  pld: PldCajaClient,
  log: Bitacora = console.log,
  codigoAcreditado = ACREDITADO_POR_OMISION,
): Promise<ResumenEnvio> {
  const acreditado = await dataSource.getRepository(Acreditado).findOneBy({ codigo: codigoAcreditado });
  if (!acreditado) throw new Error(`No existe el acreditado ${codigoAcreditado}; corre primero pnpm run seed:data`);
  const empleados = dataSource.getRepository(Empleado);
  const solicitante = await empleados.findOneBy({ numeroEmpleado: SOLICITANTE });
  const autorizante = await empleados.findOneBy({ numeroEmpleado: AUTORIZANTE });
  if (!solicitante || !autorizante) throw new Error(`Faltan los empleados ${SOLICITANTE} y ${AUTORIZANTE}`);

  const resumen = resumenVacio();
  log(`\n${codigoAcreditado} · autorizaciones (autorizada, rechazada y cancelada)`);
  for (const caso of CASOS) {
    resumen.operaciones++;
    try {
      const evaluacion = await pld.evaluar(
        operacionPld(acreditado, {
          folioOperacion: caso.folio,
          tipoMovimiento: caso.tipoMovimiento,
          importe: caso.importe,
          moneda: 'MXN',
          formaPago: 'E',
        }),
      );
      resumen.alertas += evaluacion.alertas.length;
      await pld.registrarAutorizacion(
        caso.folio,
        autorizacionPld(caso.estatus, solicitante, caso.estatus === 'CANCELADO' ? solicitante : autorizante),
      );
      log(`    ${caso.folio}: ${caso.estatus} (requiereAutorizacion=${evaluacion.requiereAutorizacion})`);
    } catch (e) {
      // 409: la autorización ya estaba; 422: la operación ya quedó rechazada o cancelada y la Matriz no la reevalúa.
      if (e instanceof ErrorPld && (e.status === 409 || e.status === 422)) {
        log(`    ${caso.folio}: ya estaba registrado`);
      } else {
        resumen.errores++;
        log(`    ${caso.folio}: ERROR ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }
  return resumen;
}

async function run() {
  config();
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5433),
    username: process.env.DB_USER ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgrespassword',
    database: process.env.DB_NAME ?? 'socios_db',
    entities: [Usuario, Empleado, Acreditado, PersonaRelacionada],
  });
  await dataSource.initialize();
  try {
    const pld = await PldCajaClient.desdeConexionGuardada(dataSource);
    console.log(`SOFOM ${pld.tenantId}`);
    const { errores } = await enviarOperacionesDeAutorizacion(dataSource, pld, console.log, process.argv[2]);
    if (errores) process.exitCode = 1;
  } finally {
    await dataSource.destroy();
  }
}

if (require.main === module) {
  run().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
