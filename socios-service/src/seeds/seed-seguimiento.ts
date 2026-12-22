import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { Acreditado } from '../acreditados/entities/acreditado.entity';
import { Empleado } from '../empleados/entities/empleado.entity';
import { PersonaRelacionada } from '../personas-relacionadas/entities/persona-relacionada.entity';
import { operacionPld, type Movimiento } from '../caja/caja.mapeo';
import { PldCajaClient } from '../caja/pld-caja.client';
import { hoyEnMexico, resumenVacio, type Bitacora, type ResumenEnvio } from '../operaciones-prueba/resumen';


/**
 * Manda a la Matriz PLD las operaciones de caja que disparan las alertas de seguimiento (tipo S), una por regla.
 * Los acreditados salen de seed:data (CLI-920 a CLI-922 y CLI-934 a CLI-937).
 *
 * Los folios son fijos: volver a correrlo no registra operaciones nuevas, la Matriz reevalua las que ya tiene.
 * La fecha es la de hoy para que las acumuladas del mes caigan en el mismo periodo; las de USD necesitan tipo de
 * cambio de hoy en la Matriz.
 *
 * Uso: pnpm run seed:seguimiento [CLI-920 CLI-934 ...]   (sin argumentos, todos)
 *
 * La regla 14 (cambio de grado de riesgo) no se dispara con operaciones: la genera la Matriz cuando el oficial
 * confirma una coincidencia en lista negra.
 */

const ABONO = 'ABONO A CRÉDITO';

interface Caso {
  acreditado: string;
  regla: string;
  movimientos: (Movimiento & { folioOperacion: string })[];
}

const CASOS: Caso[] = [
  {
    acreditado: 'CLI-920',
    regla: '28 · liquidacion anticipada con 35% a 49.99% de las cuotas pagadas (8 de 20)',
    movimientos: [{
      folioOperacion: 'SEED-SEG-28-1', tipoMovimiento: ABONO, importe: 120000, formaPago: 'T',
      esLiquidacion: true, cuotasPagadas: 8, cuotasTotales: 20, montoLiquidacion: 120000,
      totalCredito: 200000, pagadoCredito: 80000,
    }],
  },
  {
    acreditado: 'CLI-921',
    regla: '29 · liquidacion anticipada con 50% o mas de las cuotas pagadas (12 de 20)',
    movimientos: [{
      folioOperacion: 'SEED-SEG-29-1', tipoMovimiento: ABONO, importe: 140000, formaPago: 'T',
      esLiquidacion: true, cuotasPagadas: 12, cuotasTotales: 20, montoLiquidacion: 140000,
      totalCredito: 350000, pagadoCredito: 210000,
    }],
  },
  {
    acreditado: 'CLI-922',
    // La 23 solo cuenta pesos; la 10, segun su configuracion, solo efectivo en moneda extranjera (no MXN).
    regla: '23 y 10 · acumulado de 1,000,000 en el mes (pesos) y depositos en efectivo que lo exceden (USD)',
    movimientos: [
      ...[1, 2, 3].map((n) => ({
        folioOperacion: `SEED-SEG-23-${n}`, tipoMovimiento: ABONO, importe: 400000, formaPago: 'E',
      })),
      ...[1, 2].map((n) => ({
        folioOperacion: `SEED-SEG-10-${n}`, tipoMovimiento: ABONO, importe: 28000, moneda: 'USD', formaPago: 'E',
      })),
    ],
  },
  {
    acreditado: 'CLI-934',
    regla: '11 · una operacion igual o mayor a 300,000 pesos (persona fisica)',
    movimientos: [{ folioOperacion: 'SEED-SEG-11-1', tipoMovimiento: ABONO, importe: 350000, formaPago: 'T' }],
  },
  {
    acreditado: 'CLI-935',
    regla: '21 · 500 USD o mas en efectivo (persona fisica)',
    movimientos: [{ folioOperacion: 'SEED-SEG-21-1', tipoMovimiento: ABONO, importe: 650, moneda: 'USD', formaPago: 'E' }],
  },
  {
    acreditado: 'CLI-936',
    // Su configuracion no admite pesos: cuenta el equivalente en pesos de efectivo en moneda extranjera.
    regla: '22 · efectivo equivalente a 500,000 pesos o mas (persona moral)',
    movimientos: [{ folioOperacion: 'SEED-SEG-22-2', tipoMovimiento: ABONO, importe: 28000, moneda: 'USD', formaPago: 'E' }],
  },
  {
    acreditado: 'CLI-937',
    // Solo cuenta operaciones en pesos cuyo equivalente pasa de 7,500 USD; las de USD caen en la regla 3 (inusual).
    regla: '24 · operaciones fraccionadas en pesos que en el mes exceden 7,500 USD',
    movimientos: [1, 2, 3].map((n) => ({
      folioOperacion: `SEED-SEG-24-M${n}`, tipoMovimiento: ABONO, importe: 55000, formaPago: 'T',
    })),
  },
];

/** Manda a la SOFOM de `pld` las operaciones de seguimiento. La usan este seed y el botón del panel. */
export async function enviarOperacionesDeSeguimiento(
  dataSource: DataSource,
  pld: PldCajaClient,
  log: Bitacora = console.log,
  pedidos: string[] = [],
): Promise<ResumenEnvio> {
  const casos = pedidos.length ? CASOS.filter((c) => pedidos.includes(c.acreditado)) : CASOS;
  if (casos.length === 0) throw new Error(`Ningun caso coincide con: ${pedidos.join(', ')}`);
  const hoy = hoyEnMexico();
  const resumen = resumenVacio();
  for (const caso of casos) {
    const acreditado = await dataSource.getRepository(Acreditado).findOneBy({ codigo: caso.acreditado });
    if (!acreditado) {
      log(`${caso.acreditado}: no existe en la base; corre primero pnpm run seed:data`);
      resumen.errores++;
      continue;
    }
    log(`\n${caso.acreditado} · regla ${caso.regla}`);
    for (const movimiento of caso.movimientos) {
      resumen.operaciones++;
      try {
        const evaluacion = await pld.evaluar(operacionPld(acreditado, { ...movimiento, fecha: hoy }));
        const alertas = evaluacion.alertas.map((a) => `#${a.folio} ${a.descripcion ?? ''}`.trim());
        resumen.alertas += alertas.length;
        log(`    ${movimiento.folioOperacion}: ${alertas.length ? alertas.join(' | ') : 'sin alertas'}`);
      } catch (e) {
        resumen.errores++;
        log(`    ${movimiento.folioOperacion}: ERROR ${e instanceof Error ? e.message : String(e)}`);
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
    const pedidos = process.argv.slice(2).map((c) => c.toUpperCase());
    const { errores } = await enviarOperacionesDeSeguimiento(dataSource, pld, console.log, pedidos);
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
