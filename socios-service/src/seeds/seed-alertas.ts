import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { Acreditado } from '../acreditados/entities/acreditado.entity';
import { Empleado } from '../empleados/entities/empleado.entity';
import { PersonaRelacionada } from '../personas-relacionadas/entities/persona-relacionada.entity';
import { operacionPld, type Movimiento } from '../caja/caja.mapeo';
import { PldCajaClient } from '../caja/pld-caja.client';

config();

/**
 * Manda a la Matriz PLD las operaciones de caja que disparan las alertas inusuales (I) y relevantes (R) de los
 * acreditados de prueba de seed:data, una o varias por regla. Las de seguimiento las manda seed:seguimiento y las de
 * autorización seed:caja.
 *
 * Los folios son fijos: volver a correrlo no registra operaciones nuevas, la Matriz reevalúa las que ya tiene.
 * La fecha es la de hoy para que las acumuladas del mes caigan en el mismo periodo; las de USD necesitan tipo de
 * cambio de hoy en la Matriz. Una regla inactiva en la SOFOM no genera su alerta.
 *
 * Las de perfil (1, 2, 12 y 13) leen el perfil de este servicio: tiene que estar levantado (pnpm run start:dev).
 * Las acumuladas aplican la tolerancia de la SOFOM (Parámetros de alertas, 20% por omisión): los casos la rebasan.
 * La de lazos (20) además necesita que la Matriz ya tenga confirmadas las coincidencias de las personas relacionadas
 * (revisión de personas relacionadas); sin ellas el abono no genera alerta.
 *
 * Uso: pnpm run seed:alertas [CLI-923 CLI-944 ...]   (sin argumentos, todos)
 *
 * No incluye las listas bloqueadas (CLI-910 a CLI-913), la nacionalidad de riesgo (CLI-919) ni el perfil operado
 * (CLI-928 a CLI-933): las primeras salen al confirmar la coincidencia del escaneo y el perfil operado necesita un
 * perfil declarado con más de seis meses.
 */

const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());
const ABONO = 'ABONO A CRÉDITO';

interface Caso {
  acreditado: string;
  regla: string;
  movimientos: (Movimiento & { folioOperacion: string })[];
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
    acreditado: 'CLI-941',
    regla: '4 (relevante) · depósito en efectivo de 8,000 USD',
    movimientos: [{ folioOperacion: 'SEED-ALE-04-1', tipoMovimiento: ABONO, importe: 8000, moneda: 'USD', formaPago: 'E' }],
  },
];

async function run() {
  const pedidos = process.argv.slice(2).map((c) => c.toUpperCase());
  const casos = pedidos.length ? CASOS.filter((c) => pedidos.includes(c.acreditado)) : CASOS;
  if (casos.length === 0) throw new Error(`Ningún caso coincide con: ${pedidos.join(', ')}`);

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
  const sofoms = PldCajaClient.todosDesdeEntorno();
  let fallidos = 0;
  try {
    for (const caso of casos) {
      const acreditado = await dataSource.getRepository(Acreditado).findOneBy({ codigo: caso.acreditado });
      if (!acreditado) {
        console.log(`${caso.acreditado}: no existe en la base; corre primero pnpm run seed:data`);
        fallidos++;
        continue;
      }
      console.log(`\n${caso.acreditado} · regla ${caso.regla}`);
      for (const pld of sofoms) {
        if (sofoms.length > 1) console.log(`  SOFOM ${pld.tenantId}`);
        for (const movimiento of caso.movimientos) {
          try {
            const evaluacion = await pld.evaluar(operacionPld(acreditado, { ...movimiento, fecha: hoy }));
            const alertas = evaluacion.alertas.map((a) => `#${a.folio} ${a.descripcion ?? ''}`.trim());
            const avisos = evaluacion.advertencias.length ? ` (avisos: ${evaluacion.advertencias.join('; ')})` : '';
            console.log(`    ${movimiento.folioOperacion}: ${alertas.length ? alertas.join(' | ') : 'sin alertas'}${avisos}`);
          } catch (e) {
            fallidos++;
            console.log(`    ${movimiento.folioOperacion}: ERROR ${e instanceof Error ? e.message : String(e)}`);
          }
        }
      }
    }
  } finally {
    await dataSource.destroy();
  }
  if (fallidos) process.exitCode = 1;
}

run().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
