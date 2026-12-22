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
 * Manda a la Matriz PLD las operaciones de caja que disparan las alertas inusuales (I) y relevantes (R) de los
 * acreditados de prueba de seed:data, una o varias por regla. Las de seguimiento las manda seed:seguimiento y las de
 * autorización seed:caja.
 *
 * Los folios son fijos: volver a correrlo no registra operaciones nuevas, la Matriz reevalúa las que ya tiene.
 * La fecha es la de hoy para que las acumuladas del mes caigan en el mismo periodo; las de USD necesitan tipo de
 * cambio de hoy en la Matriz. Una regla inactiva en la SOFOM no genera su alerta.
 *
 * Las de perfil (1, 2, 12, 13 y 30) leen el perfil de este servicio: tiene que estar levantado (pnpm run start:dev).
 * Las acumuladas aplican la tolerancia de la SOFOM (Parámetros de alertas, 20% por omisión): los casos la rebasan.
 * La de lazos (20) además necesita que la Matriz ya tenga confirmadas las coincidencias de las personas relacionadas
 * (revisión de personas relacionadas); sin ellas el abono no genera alerta.
 *
 * Uso: pnpm run seed:alertas [CLI-923 CLI-944 ...]   (sin argumentos, todos)
 *
 * Las de promedio (CLI-928 a CLI-933) primero mandan un abono por mes desde la fecha de alta del cliente (hasta el mes
 * pasado) y después la operación de hoy: cumplidos 6 meses del alta, la Matriz compara contra lo declarado y contra el
 * promedio de esos abonos. La fecha de alta la pone seed:data; si se corrió antes de este cambio, hay que volver a
 * correrlo para que la actualice.
 *
 * No incluye las listas bloqueadas (CLI-910 a CLI-913) ni la nacionalidad de riesgo (CLI-919): salen al confirmar la
 * coincidencia del escaneo.
 */

const ABONO = 'ABONO A CRÉDITO';

interface Caso {
  acreditado: string;
  regla: string;
  movimientos: (Movimiento & { folioOperacion: string })[];
  /** Un abono por mes desde el alta hasta el mes pasado, para que la Matriz tenga de dónde sacar el promedio. */
  abonoMensualDesdeAlta?: { prefijo: string; importe: number; formaPago: string };
}

/** El mismo día de cada mes desde el alta (máximo el 28), mientras caiga antes del mes en curso. */
function fechasMensualesDesde(alta: string, hoy: string): string[] {
  const [anio, mes, dia] = alta.slice(0, 10).split('-').map(Number);
  const inicioMesActual = `${hoy.slice(0, 7)}-01`;
  const fechas: string[] = [];
  for (let k = 0; ; k++) {
    const fecha = new Date(Date.UTC(anio, mes - 1 + k, Math.min(dia, 28))).toISOString().slice(0, 10);
    if (fecha >= inicioMesActual) return fechas;
    fechas.push(fecha);
  }
}

const CASOS: Caso[] = [
  {
    acreditado: 'CLI-915',
    regla: '5, 6 y 7 · efectivo de 300 mil y 500 mil pesos y 500 USD en un movimiento (hoy inactivas)',
    movimientos: [
      { folioOperacion: 'SEED-ALE-05-1', tipoMovimiento: ABONO, importe: 300000, formaPago: 'E' },
      { folioOperacion: 'SEED-ALE-07-1', tipoMovimiento: ABONO, importe: 500000, formaPago: 'E' },
      { folioOperacion: 'SEED-ALE-06-1', tipoMovimiento: ABONO, importe: 500, moneda: 'USD', formaPago: 'E' },
    ],
  },
  {
    acreditado: 'CLI-916',
    regla: '3 y 16 · pagos en USD que suman más de 7,500 y en distintas sucursales',
    movimientos: [1, 2, 3].map((n) => ({
      folioOperacion: `SEED-ALE-03-${n}`, tipoMovimiento: ABONO, importe: 2800, moneda: 'USD', formaPago: 'E',
      sucursal: `SUCURSAL ${n}`,
    })),
  },
  {
    acreditado: 'CLI-917',
    regla: '17 · operación con país de régimen fiscal preferente (Bahamas)',
    movimientos: [{ folioOperacion: 'SEED-ALE-17-1', tipoMovimiento: ABONO, importe: 600000, formaPago: 'T', pais: 'BHS' }],
  },
  {
    acreditado: 'CLI-918',
    regla: '18 · operación con país no cooperante GAFI (Cuba)',
    movimientos: [{ folioOperacion: 'SEED-ALE-18-1', tipoMovimiento: ABONO, importe: 50000, formaPago: 'T', pais: 'CUB' }],
  },
  {
    acreditado: 'CLI-923',
    regla: 'perfil · abono único mayor a la disponibilidad declarada (10,000 MXN)',
    movimientos: [{ folioOperacion: 'SEED-ALE-PF1-1', tipoMovimiento: ABONO, importe: 15000, formaPago: 'E' }],
  },
  {
    acreditado: 'CLI-924',
    regla: 'perfil · abonos del mes que suman más que la disponibilidad declarada (15,000 MXN, 18,000 con tolerancia)',
    movimientos: [1, 2, 3].map((n) => ({
      folioOperacion: `SEED-ALE-PF2-${n}`, tipoMovimiento: ABONO, importe: 9000, formaPago: 'T',
    })),
  },
  {
    acreditado: 'CLI-925',
    regla: 'perfil · más abonos al mes de los declarados (2, hasta 3 con tolerancia)',
    movimientos: [1, 2, 3, 4].map((n) => ({
      folioOperacion: `SEED-ALE-PF3-${n}`, tipoMovimiento: ABONO, importe: 10000, formaPago: 'T',
    })),
  },
  {
    acreditado: 'CLI-926',
    regla: 'perfil · forma de pago fuera del perfil (declara T, paga en efectivo)',
    movimientos: [{ folioOperacion: 'SEED-ALE-PF4-1', tipoMovimiento: ABONO, importe: 5000, formaPago: 'E' }],
  },
  {
    acreditado: 'CLI-927',
    regla: 'perfil · operación dentro del perfil (no debe generar alerta)',
    movimientos: [{ folioOperacion: 'SEED-ALE-PF5-1', tipoMovimiento: ABONO, importe: 10000, formaPago: 'T' }],
  },
  {
    acreditado: 'CLI-928',
    regla: 'promedio · rebasa solo el promedio desde el alta (5,000 al mes), no lo declarado (20,000)',
    abonoMensualDesdeAlta: { prefijo: 'SEED-ALE-PR1', importe: 5000, formaPago: 'T' },
    movimientos: [{ folioOperacion: 'SEED-ALE-PR1-HOY', tipoMovimiento: ABONO, importe: 8000, formaPago: 'T' }],
  },
  {
    acreditado: 'CLI-929',
    regla: 'promedio · rebasa lo declarado (5,000) y el promedio (4,000): una sola alerta',
    abonoMensualDesdeAlta: { prefijo: 'SEED-ALE-PR2', importe: 4000, formaPago: 'T' },
    movimientos: [{ folioOperacion: 'SEED-ALE-PR2-HOY', tipoMovimiento: ABONO, importe: 9000, formaPago: 'T' }],
  },
  {
    acreditado: 'CLI-930',
    regla: 'promedio en cero · sin abonos desde el alta, solo cuenta lo declarado (no debe generar alerta)',
    movimientos: [{ folioOperacion: 'SEED-ALE-PR3-HOY', tipoMovimiento: ABONO, importe: 8000, formaPago: 'T' }],
  },
  {
    acreditado: 'CLI-931',
    regla: 'promedio · alta hace 4 meses, todavía no se compara (no debe generar alerta)',
    abonoMensualDesdeAlta: { prefijo: 'SEED-ALE-PR4', importe: 2000, formaPago: 'T' },
    movimientos: [{ folioOperacion: 'SEED-ALE-PR4-HOY', tipoMovimiento: ABONO, importe: 6000, formaPago: 'T' }],
  },
  {
    acreditado: 'CLI-932',
    regla: '13 · número de pagos del mes contra el promedio (1 al mes); el tercer abono de hoy alerta',
    abonoMensualDesdeAlta: { prefijo: 'SEED-ALE-PR5', importe: 30000, formaPago: 'T' },
    movimientos: [1, 2, 3].map((n) => ({
      folioOperacion: `SEED-ALE-PR5-HOY-${n}`, tipoMovimiento: ABONO, importe: 5000, formaPago: 'T',
    })),
  },
  {
    acreditado: 'CLI-933',
    regla: 'promedio · dentro de lo declarado y del promedio (no debe generar alerta)',
    abonoMensualDesdeAlta: { prefijo: 'SEED-ALE-PR6', importe: 10000, formaPago: 'T' },
    movimientos: [{ folioOperacion: 'SEED-ALE-PR6-HOY', tipoMovimiento: ABONO, importe: 10000, formaPago: 'T' }],
  },
  {
    acreditado: 'CLI-938',
    regla: '20 · lazos con personal de la SOFOM (su aval es cajera)',
    movimientos: [{ folioOperacion: 'SEED-ALE-20-1', tipoMovimiento: ABONO, importe: 5000, formaPago: 'T' }],
  },
  {
    acreditado: 'CLI-939',
    regla: '20 · lazos entre acreditados (declara como aval a CLI-940; la alerta sale cuando los dos operan en el mes)',
    movimientos: [{ folioOperacion: 'SEED-ALE-20-2', tipoMovimiento: ABONO, importe: 5000, formaPago: 'T' }],
  },
  {
    acreditado: 'CLI-940',
    regla: '20 · lazos entre acreditados (CLI-939 lo declaró como aval)',
    movimientos: [{ folioOperacion: 'SEED-ALE-20-3', tipoMovimiento: ABONO, importe: 5000, formaPago: 'T' }],
  },
  {
    acreditado: 'CLI-944',
    regla: '19 · tercero no declarado (declara a JUAN PEREZ; el segundo abono lo paga alguien no declarado)',
    movimientos: [
      {
        folioOperacion: 'SEED-ALE-19-DECLARADO', tipoMovimiento: ABONO, importe: 5000, formaPago: 'E',
        pagadorNombre: 'JUAN PEREZ',
      },
      {
        folioOperacion: 'SEED-ALE-19-TERCERO', tipoMovimiento: ABONO, importe: 5000, formaPago: 'E',
        pagadorNombre: 'PEDRO TERCERO PAGADOR', pagadorRfc: 'TEPP800101AB2',
      },
    ],
  },
  {
    acreditado: 'CLI-945',
    regla: '30 · abono mayor a los ingresos declarados más el umbral (20,000 MXN, 24,000 con el umbral)',
    movimientos: [{ folioOperacion: 'SEED-ALE-30-1', tipoMovimiento: ABONO, importe: 30000, formaPago: 'T' }],
  },
  {
    acreditado: 'CLI-941',
    regla: '4 (relevante) · depósito en efectivo de 8,000 USD',
    movimientos: [{ folioOperacion: 'SEED-ALE-04-1', tipoMovimiento: ABONO, importe: 8000, moneda: 'USD', formaPago: 'E' }],
  },
];

/**
 * Manda a la SOFOM de `pld` las operaciones de los casos (todos, o los acreditados de `pedidos`). La usan este seed y
 * el botón "Enviar operaciones de prueba" del panel.
 */
export async function enviarOperacionesDeAlertas(
  dataSource: DataSource,
  pld: PldCajaClient,
  log: Bitacora = console.log,
  pedidos: string[] = [],
): Promise<ResumenEnvio> {
  const casos = pedidos.length ? CASOS.filter((c) => pedidos.includes(c.acreditado)) : CASOS;
  if (casos.length === 0) throw new Error(`Ningún caso coincide con: ${pedidos.join(', ')}`);
  const hoy = hoyEnMexico();
  const resumen = resumenVacio();
  for (const caso of casos) {
    const acreditado = await dataSource.getRepository(Acreditado).findOneBy({ codigo: caso.acreditado });
    if (!acreditado) {
      log(`${caso.acreditado}: no existe en la base; corre primero pnpm run seed:data`);
      resumen.errores++;
      continue;
    }
    log(`\n${caso.acreditado} · alerta ${caso.regla}`);
    const historicos = caso.abonoMensualDesdeAlta
      ? fechasMensualesDesde(String(acreditado.fechaAlta), hoy).map((fecha, k) => ({
          folioOperacion: `${caso.abonoMensualDesdeAlta!.prefijo}-H${k + 1}`, tipoMovimiento: ABONO, fecha,
          importe: caso.abonoMensualDesdeAlta!.importe, formaPago: caso.abonoMensualDesdeAlta!.formaPago,
        }))
      : [];
    if (caso.abonoMensualDesdeAlta && historicos.length === 0) {
      log(`  ${caso.acreditado}: su fecha de alta (${acreditado.fechaAlta}) es de este mes; corre seed:data para darle antigüedad`);
    }
    for (const movimiento of [...historicos, ...caso.movimientos]) {
      resumen.operaciones++;
      try {
        const evaluacion = await pld.evaluar(operacionPld(acreditado, { fecha: hoy, ...movimiento }));
        const alertas = evaluacion.alertas.map((a) => `#${a.folio} ${a.descripcion ?? ''}`.trim());
        resumen.alertas += alertas.length;
        const avisos = evaluacion.advertencias.length ? ` (avisos: ${evaluacion.advertencias.join('; ')})` : '';
        log(`    ${movimiento.folioOperacion}: ${alertas.length ? alertas.join(' | ') : 'sin alertas'}${avisos}`);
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
    const { errores } = await enviarOperacionesDeAlertas(dataSource, pld, console.log, pedidos);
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
