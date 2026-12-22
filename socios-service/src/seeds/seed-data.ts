import { config } from 'dotenv';
import { DataSource, Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { Usuario, RolUsuario } from '../usuarios/entities/usuario.entity';
import { Empleado } from '../empleados/entities/empleado.entity';
import {
  Acreditado,
  EstatusAcreditado,
  HistorialCrediticio,
  NivelRiesgo,
  PerfilTransaccional,
  TipoPersona,
} from '../acreditados/entities/acreditado.entity';
import {
  PersonaRelacionada,
  TipoRelacion,
} from '../personas-relacionadas/entities/persona-relacionada.entity';
import { digitoVerificadorCurp } from '../common/curp/curp';

config();

/**
 * Seed de datos de prueba: 5 usuarios, acreditados variados y sus
 * personas relacionadas (aval/cónyuge/representante legal/beneficiario).
 *
 * Uso: pnpm run seed:data
 *
 * Es idempotente a nivel acreditados: conserva los registros existentes y
 * asegura los tres acreditados de integración con sus datos actualizados.
 */

function randomFrom<T>(arr: T[], seed: number): T {
  return arr[seed % arr.length];
}

function rfcDeCurp(curp: string, idx: number): string {
  return `${curp.slice(0, 10)}XX${idx % 10}`;
}

/** RFC de persona física con formato válido: 4 letras, fecha AAMMDD real y homoclave. */
function fakeRfc(nombre: string, apellido: string, idx: number): string {
  const letras = sinAcentosRfc(apellido.slice(0, 2) + nombre.slice(0, 2)).padEnd(4, 'X');
  const fecha = `8${idx % 10}${String((idx % 12) + 1).padStart(2, '0')}${String((idx % 28) + 1).padStart(2, '0')}`;
  return `${letras}${fecha}${homoclave(idx)}`;
}

/** RFC de persona moral con formato válido: 3 letras, fecha AAMMDD real y homoclave. */
function rfcMoral(razonSocial: string, idx: number): string {
  const letras = sinAcentosRfc(razonSocial).slice(0, 3).padEnd(3, 'X');
  const fecha = `0${idx % 10}${String((idx % 12) + 1).padStart(2, '0')}${String((idx % 28) + 1).padStart(2, '0')}`;
  return `${letras}${fecha}${homoclave(idx)}`;
}

function sinAcentosRfc(texto: string): string {
  return texto.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-ZÑ&]/g, '');
}

function homoclave(idx: number): string {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  return `${letras[idx % letras.length]}${letras[(idx * 7) % letras.length]}${idx % 10}`;
}

const PATRON_RFC_FISICA = /^[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}$/;
const PATRON_RFC_MORAL = /^[A-ZÑ&]{3}\d{6}[A-Z0-9]{3}$/;

/** Código postal de la cabecera de cada entidad (para el domicilio de los acreditados de prueba). */
const CP_POR_ENTIDAD_PRUEBA: Record<string, string> = {
  'CIUDAD DE MEXICO': '03100', JALISCO: '45100', 'NUEVO LEON': '66220', PUEBLA: '72000', GUANAJUATO: '37000',
  YUCATAN: '97000', SONORA: '83000', CHIAPAS: '29000', QUERETARO: '76000', VERACRUZ: '91000',
};

/** Teléfono de 10 dígitos que sale del código del acreditado: CLI-910 → 5590000910. */
function telefonoDePrueba(codigo: string): string {
  return `55${String(90000000 + Number(codigo.replace(/\D/g, '')) % 10000000).slice(0, 8)}`;
}

/**
 * Acreditados para probar las alertas inusuales y de seguimiento de la Matriz PLD. Cada uno está pensado para una
 * regla (ver `escenario`); las alertas se disparan al mandar operaciones de caja con su referencia.
 * Los de listas bloqueadas coinciden con las personas sembradas en public.persona_bloqueada.
 */
interface AcreditadoPrueba {
  codigo: string;
  escenario: string;
  tipoPersona: TipoPersona;
  nombre: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  rfc: string;
  curp?: string;
  fechaNacimiento: string;
  nacionalidad?: string;
  paisNacimiento?: string;
  actividadEconomica: string;
  fechaInicioActividad: string;
  localidadId: number;
  municipio: string;
  entidad: string;
  credito: { tipoCreditoId: number; monto: number; origenRecursosId: number; destinoRecursosId: number; canalPagoId: number };
  perfilTransaccional?: PerfilTransaccional;
  historial?: HistorialCrediticio[];
  /** Fecha de alta del cliente (AAAA-MM-DD); sin ella la base pone la del día en que se crea. */
  fechaAlta?: string;
}

/**
 * Fecha de hace {@code meses} meses (AAAA-MM-DD, hora de México), con día máximo 28 para que sumarle meses no
 * brinque al mes siguiente. Sirve para dar de alta clientes con antigüedad.
 */
export function mesesAtras(meses: number): string {
  const [anio, mes, dia] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' })
    .format(new Date()).split('-').map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1 - meses, Math.min(dia, 28)));
  return fecha.toISOString().slice(0, 10);
}

/** CURP de 17 caracteres más su dígito verificador. */
function curpCon(curp17: string): string {
  return curp17 + digitoVerificadorCurp(curp17);
}

function acreditadoPrueba(a: AcreditadoPrueba) {
  const { escenario: _escenario, credito, localidadId, municipio, entidad, historial, ...datos } = a;
  return {
    apellidoPaterno: '',
    apellidoMaterno: '',
    curp: '',
    nacionalidad: 'MEXICANA',
    paisNacimiento: 'MEXICO',
    ...datos,
    creditoSolicitado: { referencia: `CRED-${a.codigo}`, ...credito },
    historialCrediticio: historial ?? [],
    ...(historial?.length ? { tieneHistorial: true } : {}),
    estatus: EstatusAcreditado.ACTIVO,
    telefono: telefonoDePrueba(a.codigo),
    email: `${a.codigo.toLowerCase()}@correo-prueba.com`,
    domicilio: {
      localidadId,
      calle: 'AVENIDA JUAREZ',
      numeroExterior: String(100 + Number(a.codigo.slice(-2))),
      colonia: 'CENTRO',
      codigoPostal: CP_POR_ENTIDAD_PRUEBA[entidad],
      municipio,
      entidad,
      pais: 'MEXICO',
    },
  };
}

// =====================================================================================================================
// Acreditados para probar las alertas de la Matriz PLD, separados por tipo de alerta. Cada uno está pensado para una
// regla (ver `escenario`; el número es el id de la regla en Configuración de alertas de la SOFOM). Casi todas se
// disparan al mandar operaciones de caja con su referencia; las de listas y país, al confirmar la coincidencia del
// escaneo. Las Internas Preocupantes (IP) se capturan a mano sobre empleados (EMP-0001 a EMP-0005), no sobre acreditados.
// =====================================================================================================================

/** INUSUALES (I) · Listas bloqueadas (regla 15, fracción XIII): coinciden con las personas de public.persona_bloqueada. */
const inusualesListasBloqueadas = [
  acreditadoPrueba({
    codigo: 'CLI-910', escenario: 'Lista bloqueada SAT: coincide exacto (RFC/CURP) con FELICIANA CANTÓN AMAYA',
    tipoPersona: TipoPersona.FISICA, nombre: 'FELICIANA', apellidoPaterno: 'CANTÓN', apellidoMaterno: 'AMAYA',
    rfc: 'CAAF910223Y6D', curp: 'FACA910223HNLAJI1', fechaNacimiento: '1991-02-23',
    actividadEconomica: '6400006', fechaInicioActividad: '2016-05-01',
    localidadId: 201945, municipio: 'SAN PEDRO GARZA GARCIA', entidad: 'NUEVO LEON',
    credito: { tipoCreditoId: 2, monto: 250000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
  }),
  acreditadoPrueba({
    codigo: 'CLI-911', escenario: 'Lista bloqueada PEP: coincide con TELMO ANTÓN ANDRÉS',
    tipoPersona: TipoPersona.FISICA, nombre: 'TELMO', apellidoPaterno: 'ANTÓN', apellidoMaterno: 'ANDRÉS',
    rfc: 'ANAT470122UZB', curp: 'TAAA470122HMOKW55', fechaNacimiento: '1947-01-22',
    actividadEconomica: '8400004', fechaInicioActividad: '1990-01-15',
    localidadId: 276407, municipio: 'HERMOSILLO', entidad: 'SONORA',
    credito: { tipoCreditoId: 3, monto: 400000, origenRecursosId: 1, destinoRecursosId: 1, canalPagoId: 2 },
  }),
  acreditadoPrueba({
    codigo: 'CLI-912', escenario: 'Lista bloqueada por alias: LEONARDO HIERRO GODOY es alias de FELICIANA CANTÓN AMAYA',
    tipoPersona: TipoPersona.FISICA, nombre: 'LEONARDO', apellidoPaterno: 'HIERRO', apellidoMaterno: 'GODOY',
    rfc: 'HIGL500307PQK', curp: 'LIHG500307HCASAH8', fechaNacimiento: '1950-03-07',
    actividadEconomica: '7129019', fechaInicioActividad: '2001-07-01',
    localidadId: 166401, municipio: 'ZAPOPAN', entidad: 'JALISCO',
    credito: { tipoCreditoId: 2, monto: 80000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 3 },
  }),
  acreditadoPrueba({
    codigo: 'CLI-913', escenario: 'Lista bloqueada BM y nacionalidad de país GAFI (Cuba): LEOPOLDO CORTÉS GARRIDO',
    tipoPersona: TipoPersona.FISICA, nombre: 'LEOPOLDO', apellidoPaterno: 'CORTÉS', apellidoMaterno: 'GARRIDO',
    rfc: 'COGL051027NVQ', curp: 'LOCG051027HCHW2P1', fechaNacimiento: '2005-10-27',
    nacionalidad: 'CUBANA', paisNacimiento: 'CUBA',
    actividadEconomica: '8700008', fechaInicioActividad: '2024-02-01',
    localidadId: 343187, municipio: 'MERIDA', entidad: 'YUCATAN',
    credito: { tipoCreditoId: 1, monto: 35000, origenRecursosId: 4, destinoRecursosId: 4, canalPagoId: 2 },
  }),
  acreditadoPrueba({
    codigo: 'CLI-914', escenario: 'Homónimo: mismo nombre que NOELIA CUERVO ROCAMORA pero otro RFC/CURP/fecha (el oficial descarta)',
    tipoPersona: TipoPersona.FISICA, nombre: 'NOELIA', apellidoPaterno: 'CUERVO', apellidoMaterno: 'ROCAMORA',
    rfc: 'CURN800101AB1', curp: 'CURN800101MDFRCL01', fechaNacimiento: '1980-01-01',
    actividadEconomica: '8400004', fechaInicioActividad: '2010-09-01',
    localidadId: 105249, municipio: 'BENITO JUAREZ', entidad: 'CIUDAD DE MEXICO',
    credito: { tipoCreditoId: 1, monto: 60000, origenRecursosId: 4, destinoRecursosId: 3, canalPagoId: 1 },
  }),
];

/** INUSUALES (I) · Montos: efectivo (reglas 5, 6 y 7, hoy inactivas), fraccionadas en USD (3) y sucursales (16). */
const inusualesMontos = [
  acreditadoPrueba({
    codigo: 'CLI-915', escenario: 'Efectivo: depósitos de 300 mil y 500 mil pesos (reglas 5 y 7) y USD 500 en un movimiento (regla 6)',
    tipoPersona: TipoPersona.FISICA, nombre: 'ALBERTO', apellidoPaterno: 'MÁRQUEZ', apellidoMaterno: 'SOLÍS',
    rfc: 'MASA780910KJ2', curp: 'MASA780910HDFRLL04', fechaNacimiento: '1978-09-10',
    actividadEconomica: '6400006', fechaInicioActividad: '2008-03-01',
    localidadId: 228187, municipio: 'PUEBLA', entidad: 'PUEBLA',
    credito: { tipoCreditoId: 3, monto: 900000, origenRecursosId: 5, destinoRecursosId: 2, canalPagoId: 2 },
  }),
  acreditadoPrueba({
    codigo: 'CLI-916', escenario: 'Fraccionadas: varios pagos en USD que suman más de 7,500 (regla 3) y en distintas sucursales (regla 16)',
    tipoPersona: TipoPersona.FISICA, nombre: 'PATRICIA', apellidoPaterno: 'ROJAS', apellidoMaterno: 'IBARRA',
    rfc: 'ROIP850412TQ5', curp: 'ROIP850412MJCJBT03', fechaNacimiento: '1985-04-12',
    actividadEconomica: '8200008', fechaInicioActividad: '2012-11-01',
    localidadId: 122322, municipio: 'LEON', entidad: 'GUANAJUATO',
    credito: { tipoCreditoId: 2, monto: 1500000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
  }),
];

/**
 * INUSUALES (I) · País: régimen fiscal preferente (17) y sin medidas GAFI (18). Las de operación llevan el país en la
 * operación de caja; la de nacionalidad sale al confirmar la coincidencia de país del escaneo (ver también CLI-913).
 */
const inusualesPais = [
  acreditadoPrueba({
    codigo: 'CLI-917', escenario: 'Persona moral: operaciones grandes en efectivo y con país de régimen fiscal preferente (regla 17)',
    tipoPersona: TipoPersona.MORAL, nombre: 'IMPORTADORA DEL PACÍFICO S.A. DE C.V.',
    rfc: 'IPA120601HT7', fechaNacimiento: '2012-06-01',
    actividadEconomica: '6600002', fechaInicioActividad: '2012-06-01',
    localidadId: 319718, municipio: 'XALAPA', entidad: 'VERACRUZ',
    credito: { tipoCreditoId: 3, monto: 2500000, origenRecursosId: 5, destinoRecursosId: 2, canalPagoId: 1 },
  }),
  acreditadoPrueba({
    codigo: 'CLI-918', escenario: 'País: operaciones con país no cooperante GAFI (regla 18) o paraíso fiscal (regla 17)',
    tipoPersona: TipoPersona.FISICA, nombre: 'RICARDO', apellidoPaterno: 'SALAZAR', apellidoMaterno: 'VEGA',
    rfc: 'SAVR820315PL8', curp: 'SAVR820315HQTLGC02', fechaNacimiento: '1982-03-15',
    actividadEconomica: '7400005', fechaInicioActividad: '2009-01-01',
    localidadId: 235061, municipio: 'SANTIAGO DE QUERETARO', entidad: 'QUERETARO',
    credito: { tipoCreditoId: 2, monto: 750000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
  }),
  acreditadoPrueba({
    codigo: 'CLI-919', escenario: 'Extranjera de paraíso fiscal (Costa Rica): incidencia de riesgo-país al escanear',
    tipoPersona: TipoPersona.FISICA, nombre: 'ANA LUCÍA', apellidoPaterno: 'BERMÚDEZ', apellidoMaterno: 'PRIETO',
    rfc: 'BEPA900720XY1', fechaNacimiento: '1990-07-20',
    nacionalidad: 'COSTARRICENSE', paisNacimiento: 'COSTA RICA',
    actividadEconomica: '8400004', fechaInicioActividad: '2018-04-01',
    localidadId: 71327, municipio: 'TUXTLA GUTIERREZ', entidad: 'CHIAPAS',
    credito: { tipoCreditoId: 1, monto: 15000, origenRecursosId: 4, destinoRecursosId: 4, canalPagoId: 3 },
  }),
];

/** INUSUALES (I) · Perfil transaccional declarado (reglas 1, 2, 12 y 13). */
const inusualesPerfil = [
  acreditadoPrueba({
    codigo: 'CLI-923', escenario: 'Perfil transaccional: abono único mayor a la disponibilidad declarada (perfil: 10,000 MXN al mes, 2 pagos, E/T)',
    tipoPersona: TipoPersona.FISICA, nombre: 'ADRIANA', apellidoPaterno: 'SALGADO', apellidoMaterno: 'PINEDA',
    rfc: 'SAPA850412KD7', curp: 'SAPA850412MDFLNR03', fechaNacimiento: '1985-04-12',
    actividadEconomica: '6400006', fechaInicioActividad: '2012-03-01',
    localidadId: 105249, municipio: 'BENITO JUAREZ', entidad: 'CIUDAD DE MEXICO',
    credito: { tipoCreditoId: 2, monto: 120000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
    perfilTransaccional: { disponibilidad: 10000, moneda: 'MXN', numeroOperacionesMes: 2, periodicidad: 'MENSUAL', formasPago: ['E', 'T'], observacionesEjecutivo: 'Perfil de prueba' },
  }),
  acreditadoPrueba({
    codigo: 'CLI-924', escenario: 'Perfil transaccional: abonos del mes que suman más que la disponibilidad declarada (perfil: 15,000 MXN al mes, 2 pagos, E/T)',
    tipoPersona: TipoPersona.FISICA, nombre: 'RODRIGO', apellidoPaterno: 'ZAMORA', apellidoMaterno: 'IBARRA',
    rfc: 'ZAIR800922PL5', curp: 'ZAIR800922HJCMBD09', fechaNacimiento: '1980-09-22',
    actividadEconomica: '8200008', fechaInicioActividad: '2010-07-01',
    localidadId: 166401, municipio: 'ZAPOPAN', entidad: 'JALISCO',
    credito: { tipoCreditoId: 2, monto: 150000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
    perfilTransaccional: { disponibilidad: 15000, moneda: 'MXN', numeroOperacionesMes: 2, periodicidad: 'MENSUAL', formasPago: ['E', 'T'], observacionesEjecutivo: 'Perfil de prueba' },
  }),
  acreditadoPrueba({
    codigo: 'CLI-925', escenario: 'Perfil transaccional: más abonos al mes de los declarados (perfil: 2 operaciones al mes, 50,000 MXN, E/T)',
    tipoPersona: TipoPersona.FISICA, nombre: 'PATRICIA', apellidoPaterno: 'LUNA', apellidoMaterno: 'CERVANTES',
    rfc: 'LUCP780305HV2', curp: 'LUCP780305MGTNRT04', fechaNacimiento: '1978-03-05',
    actividadEconomica: '6600002', fechaInicioActividad: '2008-01-01',
    localidadId: 122322, municipio: 'LEON', entidad: 'GUANAJUATO',
    credito: { tipoCreditoId: 3, monto: 400000, origenRecursosId: 5, destinoRecursosId: 2, canalPagoId: 2 },
    perfilTransaccional: { disponibilidad: 50000, moneda: 'MXN', numeroOperacionesMes: 2, periodicidad: 'MENSUAL', formasPago: ['E', 'T'], observacionesEjecutivo: 'Perfil de prueba' },
  }),
  acreditadoPrueba({
    codigo: 'CLI-926', escenario: 'Perfil transaccional: forma de pago fuera del perfil (perfil: solo transferencia T; el abono llega en efectivo E)',
    tipoPersona: TipoPersona.FISICA, nombre: 'SERGIO', apellidoPaterno: 'BRAVO', apellidoMaterno: 'MONTES',
    rfc: 'BAMS820714QX1', curp: 'BAMS820714HDFRNR07', fechaNacimiento: '1982-07-14',
    actividadEconomica: '6400006', fechaInicioActividad: '2014-05-01',
    localidadId: 105249, municipio: 'BENITO JUAREZ', entidad: 'CIUDAD DE MEXICO',
    credito: { tipoCreditoId: 2, monto: 90000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
    perfilTransaccional: { disponibilidad: 40000, moneda: 'MXN', numeroOperacionesMes: 4, periodicidad: 'MENSUAL', formasPago: ['T'], observacionesEjecutivo: 'Perfil de prueba' },
  }),
  acreditadoPrueba({
    codigo: 'CLI-927', escenario: 'Perfil transaccional: operación dentro del perfil, no debe generar alerta (perfil: 40,000 MXN al mes, 4 pagos, E/T)',
    tipoPersona: TipoPersona.FISICA, nombre: 'LUCIA', apellidoPaterno: 'ARREOLA', apellidoMaterno: 'SOTO',
    rfc: 'AESL900118MN6', curp: 'AESL900118MJCRTC02', fechaNacimiento: '1990-01-18',
    actividadEconomica: '8200008', fechaInicioActividad: '2016-09-01',
    localidadId: 166401, municipio: 'ZAPOPAN', entidad: 'JALISCO',
    credito: { tipoCreditoId: 2, monto: 80000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
    perfilTransaccional: { disponibilidad: 40000, moneda: 'MXN', numeroOperacionesMes: 4, periodicidad: 'MENSUAL', formasPago: ['E', 'T'], observacionesEjecutivo: 'Perfil de prueba' },
  }),
];

/**
 * INUSUALES (I) · Perfil transaccional contra el promedio: cumplidos 6 meses del alta del cliente, las reglas de monto
 * y número de pagos (1, 2 y 13) comparan contra lo declarado y contra el promedio mensual de lo abonado desde el
 * alta (recalculado en cada revisión). Rebasar cualquiera de los dos alerta, en una sola alerta; un promedio en cero
 * no se compara. seed:alertas manda un abono por mes desde el alta y la operación de hoy.
 */
const inusualesPerfilPromedio = [
  acreditadoPrueba({
    codigo: 'CLI-928', escenario: 'Promedio: rebasa solo el promedio (declara 20,000 MXN al mes; abona 5,000 al mes desde hace 8 meses; hoy paga 8,000)',
    tipoPersona: TipoPersona.FISICA, nombre: 'MAURICIO', apellidoPaterno: 'REYES', apellidoMaterno: 'OCHOA',
    rfc: 'REOM830615AB3', curp: curpCon('REOM830615HDFYCR0'), fechaNacimiento: '1983-06-15',
    actividadEconomica: '6400006', fechaInicioActividad: '2011-02-01', fechaAlta: mesesAtras(8),
    localidadId: 105249, municipio: 'BENITO JUAREZ', entidad: 'CIUDAD DE MEXICO',
    credito: { tipoCreditoId: 2, monto: 100000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
    perfilTransaccional: { disponibilidad: 20000, moneda: 'MXN', numeroOperacionesMes: 2, periodicidad: 'MENSUAL', formasPago: ['E', 'T'], observacionesEjecutivo: 'Perfil de prueba' },
  }),
  acreditadoPrueba({
    codigo: 'CLI-929', escenario: 'Promedio: rebasa lo declarado y el promedio, una sola alerta (declara 5,000 MXN al mes; abona 4,000 al mes desde hace 8 meses; hoy paga 9,000)',
    tipoPersona: TipoPersona.FISICA, nombre: 'GABRIELA', apellidoPaterno: 'NUÑEZ', apellidoMaterno: 'TORRES',
    rfc: 'NUTG871102KL8', curp: curpCon('NUTG871102MJCXRB0'), fechaNacimiento: '1987-11-02',
    actividadEconomica: '8200008', fechaInicioActividad: '2013-06-01', fechaAlta: mesesAtras(8),
    localidadId: 166401, municipio: 'ZAPOPAN', entidad: 'JALISCO',
    credito: { tipoCreditoId: 2, monto: 90000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
    perfilTransaccional: { disponibilidad: 5000, moneda: 'MXN', numeroOperacionesMes: 2, periodicidad: 'MENSUAL', formasPago: ['E', 'T'], observacionesEjecutivo: 'Perfil de prueba' },
  }),
  acreditadoPrueba({
    codigo: 'CLI-930', escenario: 'Promedio en cero: sin abonos desde el alta (hace 8 meses), solo se compara lo declarado (10,000 MXN al mes); hoy paga 8,000 y no alerta',
    tipoPersona: TipoPersona.FISICA, nombre: 'HECTOR', apellidoPaterno: 'VARGAS', apellidoMaterno: 'LEDESMA',
    rfc: 'VALH750220MN4', curp: curpCon('VALH750220HGTRDC0'), fechaNacimiento: '1975-02-20',
    actividadEconomica: '6600002', fechaInicioActividad: '2006-04-01', fechaAlta: mesesAtras(8),
    localidadId: 122322, municipio: 'LEON', entidad: 'GUANAJUATO',
    credito: { tipoCreditoId: 3, monto: 250000, origenRecursosId: 5, destinoRecursosId: 2, canalPagoId: 2 },
    perfilTransaccional: { disponibilidad: 10000, moneda: 'MXN', numeroOperacionesMes: 2, periodicidad: 'MENSUAL', formasPago: ['E', 'T'], observacionesEjecutivo: 'Perfil de prueba' },
  }),
  acreditadoPrueba({
    codigo: 'CLI-931', escenario: 'Promedio: todavía no aplica, alta hace 4 meses (declara 10,000 MXN al mes; abona 2,000 al mes; hoy paga 6,000 y no alerta)',
    tipoPersona: TipoPersona.FISICA, nombre: 'ALEJANDRA', apellidoPaterno: 'MEDINA', apellidoMaterno: 'CORTES',
    rfc: 'MECA910809PQ2', curp: curpCon('MECA910809MDFDRL0'), fechaNacimiento: '1991-08-09',
    actividadEconomica: '8400004', fechaInicioActividad: '2017-01-01', fechaAlta: mesesAtras(4),
    localidadId: 105249, municipio: 'BENITO JUAREZ', entidad: 'CIUDAD DE MEXICO',
    credito: { tipoCreditoId: 2, monto: 180000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
    perfilTransaccional: { disponibilidad: 10000, moneda: 'MXN', numeroOperacionesMes: 2, periodicidad: 'MENSUAL', formasPago: ['T'], observacionesEjecutivo: 'Perfil de prueba' },
  }),
  acreditadoPrueba({
    codigo: 'CLI-932', escenario: 'Promedio en número de pagos (regla 13): declara 10 pagos al mes, abona 1 al mes desde hace 8 meses; hoy hace 3 abonos y el tercero alerta',
    tipoPersona: TipoPersona.MORAL, nombre: 'DISTRIBUIDORA DEL BAJIO S.A. DE C.V.',
    rfc: 'DBA050310RT7', fechaNacimiento: '2005-03-10',
    actividadEconomica: '6600002', fechaInicioActividad: '2005-03-10', fechaAlta: mesesAtras(8),
    localidadId: 122322, municipio: 'LEON', entidad: 'GUANAJUATO',
    credito: { tipoCreditoId: 3, monto: 900000, origenRecursosId: 5, destinoRecursosId: 2, canalPagoId: 2 },
    perfilTransaccional: { disponibilidad: 60000, moneda: 'MXN', numeroOperacionesMes: 10, periodicidad: 'MENSUAL', formasPago: ['T'], observacionesEjecutivo: 'Perfil de prueba' },
  }),
  acreditadoPrueba({
    codigo: 'CLI-933', escenario: 'Promedio: dentro de lo declarado y del promedio, no alerta (declara 20,000 MXN al mes; abona 10,000 al mes desde hace 8 meses; hoy paga 10,000)',
    tipoPersona: TipoPersona.FISICA, nombre: 'OSCAR', apellidoPaterno: 'RIVAS', apellidoMaterno: 'PALOMINO',
    rfc: 'RIPO801201UV9', curp: curpCon('RIPO801201HDFVLS0'), fechaNacimiento: '1980-12-01',
    actividadEconomica: '8200008', fechaInicioActividad: '2009-10-01', fechaAlta: mesesAtras(8),
    localidadId: 105249, municipio: 'BENITO JUAREZ', entidad: 'CIUDAD DE MEXICO',
    credito: { tipoCreditoId: 2, monto: 120000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
    historial: [
      { referencia: 'CRED-CLI-933-H1', tipoCreditoId: 1, monto: 60000, fechaOtorgamiento: '2025-01-15', estatus: 'VIGENTE' },
    ],
    perfilTransaccional: { disponibilidad: 20000, moneda: 'MXN', numeroOperacionesMes: 2, periodicidad: 'MENSUAL', formasPago: ['E', 'T'], observacionesEjecutivo: 'Perfil de prueba' },
  }),
];

/** INUSUALES (I) · Personas que comparten lazos (regla 20); sus personas relacionadas están en `relacionadosDePrueba`. */
const inusualesLazos = [
  acreditadoPrueba({
    codigo: 'CLI-938', escenario: 'Lazos con personal de la SOFOM (regla 20): su aval es ROSA DÍAZ HERRERA, cajera (EMP-0005); cualquier abono dispara la alerta',
    tipoPersona: TipoPersona.FISICA, nombre: 'JULIAN', apellidoPaterno: 'PACHECO', apellidoMaterno: 'ROSAS',
    rfc: 'PARJ840517KM3', curp: curpCon('PARJ840517HDFCSL0'), fechaNacimiento: '1984-05-17',
    actividadEconomica: '6400006', fechaInicioActividad: '2010-02-01',
    localidadId: 105249, municipio: 'BENITO JUAREZ', entidad: 'CIUDAD DE MEXICO',
    credito: { tipoCreditoId: 2, monto: 95000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
  }),
  acreditadoPrueba({
    codigo: 'CLI-939', escenario: 'Lazos entre acreditados (regla 20): declara como aval a ERNESTO VILLA MORAN (CLI-940); la alerta sale cuando los dos operan en el mes',
    tipoPersona: TipoPersona.FISICA, nombre: 'BEATRIZ', apellidoPaterno: 'OLVERA', apellidoMaterno: 'CANO',
    rfc: 'OECB791108P27', curp: curpCon('OECB791108MJCLNT0'), fechaNacimiento: '1979-11-08',
    actividadEconomica: '8200008', fechaInicioActividad: '2012-08-01',
    localidadId: 166401, municipio: 'ZAPOPAN', entidad: 'JALISCO',
    credito: { tipoCreditoId: 2, monto: 110000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
  }),
  acreditadoPrueba({
    codigo: 'CLI-940', escenario: 'Lazos entre acreditados (regla 20): CLI-939 lo declaró como aval; abonar con los dos en el mismo mes',
    tipoPersona: TipoPersona.FISICA, nombre: 'ERNESTO', apellidoPaterno: 'VILLA', apellidoMaterno: 'MORAN',
    rfc: 'VIME770214Q58', curp: curpCon('VIME770214HGTLRR0'), fechaNacimiento: '1977-02-14',
    actividadEconomica: '6600002', fechaInicioActividad: '2006-05-01',
    localidadId: 122322, municipio: 'LEON', entidad: 'GUANAJUATO',
    credito: { tipoCreditoId: 3, monto: 300000, origenRecursosId: 5, destinoRecursosId: 2, canalPagoId: 2 },
  }),
];

/**
 * INUSUALES (I) · Tercero no declarado (regla 19, fracción XI): paga en caja alguien que no es el titular ni aparece
 * entre los terceros que aportan recursos de su perfil. Las operaciones de seed:alertas mandan el pagador.
 */
const inusualesTercero = [
  acreditadoPrueba({
    codigo: 'CLI-944', escenario: 'Tercero no declarado (regla 19): declara que JUAN PEREZ (su padre) aporta recursos; un abono que paga PEDRO TERCERO PAGADOR dispara la alerta y uno que paga JUAN PEREZ no',
    tipoPersona: TipoPersona.FISICA, nombre: 'MARIA', apellidoPaterno: 'CUEVAS', apellidoMaterno: 'LIMON',
    rfc: 'CULM900115QA1', curp: curpCon('CULM900115MDFVMR0'), fechaNacimiento: '1990-01-15',
    actividadEconomica: '6400006', fechaInicioActividad: '2015-06-01',
    localidadId: 105249, municipio: 'BENITO JUAREZ', entidad: 'CIUDAD DE MEXICO',
    credito: { tipoCreditoId: 2, monto: 100000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
    perfilTransaccional: {
      disponibilidad: 100000, moneda: 'MXN', numeroOperacionesMes: 10, periodicidad: 'MENSUAL', formasPago: ['E', 'T'],
      observacionesEjecutivo: 'Perfil de prueba', terceroAportaRecursos: true, tercerosAportanRecursos: 'JUAN PEREZ (PADRE)',
    },
  }),
];

/**
 * INUSUALES (I) · Ingresos declarados (regla 30): un abono mayor a los ingresos que declaró más el umbral de
 * Parámetros de alertas (20% por omisión). La disponibilidad es alta para que solo salga la 30.
 */
const inusualesIngresos = [
  acreditadoPrueba({
    codigo: 'CLI-945', escenario: 'Ingresos declarados (regla 30): declara 20,000 MXN al mes de ingresos (24,000 con el umbral); un abono de 30,000 por transferencia dispara la alerta',
    tipoPersona: TipoPersona.FISICA, nombre: 'ALBERTO', apellidoPaterno: 'RUIZ', apellidoMaterno: 'PEÑA',
    rfc: 'RUPA850310K21', curp: curpCon('RUPA850310HDFZXL0'), fechaNacimiento: '1985-03-10',
    actividadEconomica: '6400006', fechaInicioActividad: '2012-02-01',
    localidadId: 105249, municipio: 'BENITO JUAREZ', entidad: 'CIUDAD DE MEXICO',
    credito: { tipoCreditoId: 2, monto: 200000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
    perfilTransaccional: {
      disponibilidad: 50000, ingresosDeclarados: 20000, moneda: 'MXN', numeroOperacionesMes: 4, periodicidad: 'MENSUAL',
      formasPago: ['E', 'T'], observacionesEjecutivo: 'Perfil de prueba',
    },
  }),
];

/** RELEVANTES (R) · Una operación en efectivo de más de 7,500 USD (regla 4). */
const relevantes = [
  acreditadoPrueba({
    codigo: 'CLI-941', escenario: 'Relevante en un solo movimiento (regla 4): depósito en efectivo de 8,000 USD (más de 7,500 USD); necesita tipo de cambio del día',
    tipoPersona: TipoPersona.FISICA, nombre: 'FRANCISCO', apellidoPaterno: 'IBARRA', apellidoMaterno: 'SOTO',
    rfc: 'IASF810730D91', curp: curpCon('IASF810730HNLBTR0'), fechaNacimiento: '1981-07-30',
    actividadEconomica: '6600002', fechaInicioActividad: '2008-09-01',
    localidadId: 201945, municipio: 'SAN PEDRO GARZA GARCIA', entidad: 'NUEVO LEON',
    credito: { tipoCreditoId: 3, monto: 600000, origenRecursosId: 5, destinoRecursosId: 2, canalPagoId: 2 },
  }),
];

/**
 * SEGUIMIENTO (S): las operaciones las manda `pnpm seed:seguimiento`. La regla 14 (cambio de grado de riesgo) no sale
 * con operaciones: la genera la Matriz cuando el oficial confirma una coincidencia en lista negra (Quién es Quién).
 */
const seguimiento = [
  acreditadoPrueba({
    codigo: 'CLI-920', escenario: 'Seguimiento, liquidación anticipada 35% (regla 28): abono que liquida el crédito con 8 de 20 cuotas pagadas (40%)',
    tipoPersona: TipoPersona.FISICA, nombre: 'GUSTAVO', apellidoPaterno: 'NAVARRO', apellidoMaterno: 'LEAL',
    rfc: 'NALG790218RT4', curp: 'NALG790218HJCVLS06', fechaNacimiento: '1979-02-18',
    actividadEconomica: '6400006', fechaInicioActividad: '2011-06-01',
    localidadId: 166401, municipio: 'ZAPOPAN', entidad: 'JALISCO',
    credito: { tipoCreditoId: 2, monto: 200000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
  }),
  acreditadoPrueba({
    codigo: 'CLI-921', escenario: 'Seguimiento, liquidación anticipada 50% (regla 29): abono que liquida el crédito con 12 de 20 cuotas pagadas (60%)',
    tipoPersona: TipoPersona.FISICA, nombre: 'MARTHA', apellidoPaterno: 'OROZCO', apellidoMaterno: 'FUENTES',
    rfc: 'OOFM830625LK9', curp: 'OOFM830625MGTRNR05', fechaNacimiento: '1983-06-25',
    actividadEconomica: '8200008', fechaInicioActividad: '2013-02-01',
    localidadId: 122322, municipio: 'LEON', entidad: 'GUANAJUATO',
    credito: { tipoCreditoId: 2, monto: 350000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
  }),
  acreditadoPrueba({
    codigo: 'CLI-922', escenario: 'Seguimiento, acumulación (regla 23) de 1,000,000 en el mes con cualquier forma de pago y depósitos en efectivo que exceden 1,000,000 (regla 10)',
    tipoPersona: TipoPersona.FISICA, nombre: 'ENRIQUE', apellidoPaterno: 'CAMACHO', apellidoMaterno: 'DURÁN',
    rfc: 'CADE760930QW3', curp: 'CADE760930HDFMRN08', fechaNacimiento: '1976-09-30',
    actividadEconomica: '6600002', fechaInicioActividad: '2005-08-01',
    localidadId: 105249, municipio: 'BENITO JUAREZ', entidad: 'CIUDAD DE MEXICO',
    credito: { tipoCreditoId: 3, monto: 3000000, origenRecursosId: 5, destinoRecursosId: 2, canalPagoId: 2 },
  }),
  acreditadoPrueba({
    codigo: 'CLI-934', escenario: 'Seguimiento, una operacion igual o mayor a 300,000 pesos (regla 11): transferencia de 350,000 de persona fisica',
    tipoPersona: TipoPersona.FISICA, nombre: 'RAMIRO', apellidoPaterno: 'ESCOBEDO', apellidoMaterno: 'LUGO',
    rfc: 'EOLR810412TK7', curp: curpCon('EOLR810412HSPSGM0'), fechaNacimiento: '1981-04-12',
    actividadEconomica: '6600002', fechaInicioActividad: '2007-05-01',
    localidadId: 105249, municipio: 'BENITO JUAREZ', entidad: 'CIUDAD DE MEXICO',
    credito: { tipoCreditoId: 3, monto: 1200000, origenRecursosId: 5, destinoRecursosId: 2, canalPagoId: 2 },
  }),
  acreditadoPrueba({
    codigo: 'CLI-935', escenario: 'Seguimiento, operacion de 500 USD o mas en efectivo de persona fisica (regla 21): deposito de 650 USD',
    tipoPersona: TipoPersona.FISICA, nombre: 'SILVIA', apellidoPaterno: 'GALINDO', apellidoMaterno: 'NAJERA',
    rfc: 'GANS880923QM4', curp: curpCon('GANS880923MBCLJL0'), fechaNacimiento: '1988-09-23',
    actividadEconomica: '6400006', fechaInicioActividad: '2015-03-01',
    localidadId: 166401, municipio: 'ZAPOPAN', entidad: 'JALISCO',
    credito: { tipoCreditoId: 2, monto: 85000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
  }),
  acreditadoPrueba({
    codigo: 'CLI-936', escenario: 'Seguimiento, persona moral con efectivo equivalente a 500,000 pesos o mas (regla 22): deposito de 28,000 USD; la regla no admite pesos',
    tipoPersona: TipoPersona.MORAL, nombre: 'COMERCIALIZADORA ALTIPLANO S.A. DE C.V.',
    rfc: 'CAL100815PZ3', fechaNacimiento: '2010-08-15',
    actividadEconomica: '6600002', fechaInicioActividad: '2010-08-15',
    localidadId: 122322, municipio: 'LEON', entidad: 'GUANAJUATO',
    credito: { tipoCreditoId: 3, monto: 2000000, origenRecursosId: 5, destinoRecursosId: 2, canalPagoId: 2 },
  }),
  acreditadoPrueba({
    codigo: 'CLI-937', escenario: 'Seguimiento, operaciones fraccionadas en pesos que en el mes exceden 7,500 USD (regla 24): tres transferencias de 55,000 pesos',
    tipoPersona: TipoPersona.FISICA, nombre: 'TOMAS', apellidoPaterno: 'ALDACO', apellidoMaterno: 'RIVERO',
    rfc: 'AART770308HN2', curp: curpCon('AART770308HCHLVM0'), fechaNacimiento: '1977-03-08',
    actividadEconomica: '8200008', fechaInicioActividad: '2009-09-01',
    localidadId: 105249, municipio: 'BENITO JUAREZ', entidad: 'CIUDAD DE MEXICO',
    credito: { tipoCreditoId: 2, monto: 400000, origenRecursosId: 2, destinoRecursosId: 2, canalPagoId: 1 },
  }),
];

/** AUTORIZACIÓN (A): efectivo que pide autorización antes de aplicarse (reglas 25, 26 y 27). Ver también `pnpm seed:caja`. */
const autorizacion = [
  acreditadoPrueba({
    codigo: 'CLI-942', escenario: 'Autorización de persona física: depósito en efectivo de 350,000 MXN (regla 26) o de 8,000 USD (regla 25); la operación queda en espera de autorización',
    tipoPersona: TipoPersona.FISICA, nombre: 'MONICA', apellidoPaterno: 'TREJO', apellidoMaterno: 'BAEZ',
    rfc: 'TEBM861203H45', curp: curpCon('TEBM861203MPLRZN0'), fechaNacimiento: '1986-12-03',
    actividadEconomica: '6400006', fechaInicioActividad: '2014-01-01',
    localidadId: 228187, municipio: 'PUEBLA', entidad: 'PUEBLA',
    credito: { tipoCreditoId: 3, monto: 700000, origenRecursosId: 5, destinoRecursosId: 2, canalPagoId: 2 },
  }),
  acreditadoPrueba({
    codigo: 'CLI-943', escenario: 'Autorización de persona moral: depósito en efectivo de 550,000 MXN (regla 27)',
    tipoPersona: TipoPersona.MORAL, nombre: 'TRANSPORTES DEL NORTE S.A. DE C.V.',
    rfc: 'TNO080520KJ4', fechaNacimiento: '2008-05-20',
    actividadEconomica: '6600002', fechaInicioActividad: '2008-05-20',
    localidadId: 201945, municipio: 'SAN PEDRO GARZA GARCIA', entidad: 'NUEVO LEON',
    credito: { tipoCreditoId: 3, monto: 2200000, origenRecursosId: 5, destinoRecursosId: 2, canalPagoId: 2 },
  }),
];

const acreditadosAlertas = [
  ...inusualesListasBloqueadas,
  ...inusualesMontos,
  ...inusualesPais,
  ...inusualesPerfil,
  ...inusualesPerfilPromedio,
  ...inusualesLazos,
  ...inusualesTercero,
  ...inusualesIngresos,
  ...relevantes,
  ...seguimiento,
  ...autorizacion,
];

/**
 * Personas relacionadas fijas de los escenarios de lazos. Se comparan por nombre contra empleados y acreditados de la
 * SOFOM, así que llevan el nombre exacto del empleado o acreditado con el que se relacionan.
 */
const relacionadosDePrueba: { codigo: string; personas: Partial<PersonaRelacionada>[] }[] = [
  {
    codigo: 'CLI-938',
    personas: [{ tipoRelacion: TipoRelacion.AVAL, nombre: 'Rosa', apellidoPaterno: 'Díaz', apellidoMaterno: 'Herrera', parentesco: 'No familiar' }],
  },
  {
    codigo: 'CLI-939',
    personas: [{
      tipoRelacion: TipoRelacion.AVAL, nombre: 'ERNESTO', apellidoPaterno: 'VILLA', apellidoMaterno: 'MORAN',
      rfc: 'VIME770214Q58', parentesco: 'No familiar',
    }],
  },
];

const acreditadosIntegracion = [
  {
    codigo: 'CLI-900',
    tipoPersona: TipoPersona.FISICA,
    nombre: 'JUAN',
    apellidoPaterno: 'PEREZ',
    apellidoMaterno: 'LOPEZ',
    rfc: 'PELJ850101AB1',
    curp: 'PELJ850101HDFRPN09',
    fechaNacimiento: '1985-01-01',
    paisNacimiento: 'MEXICO',
    nacionalidad: 'MEXICANA',
    actividadEconomica: '100008',
    fechaInicioActividad: '2015-03-01',
    creditoSolicitado: {
      referencia: 'CRED-0001',
      tipoCreditoId: 2,
      monto: 150000,
      origenRecursosId: 2,
      destinoRecursosId: 2,
      canalPagoId: 1,
    },
    historialCrediticio: [
      {
        referencia: 'CRED-0000',
        tipoCreditoId: 1,
        monto: 20000,
        fechaOtorgamiento: '2023-02-10',
        estatus: 'PAGADO',
      },
    ],
    estatus: EstatusAcreditado.ACTIVO,
    domicilio: {
      localidadId: 105250, // CUAUHTEMOC, CDMX
      calle: 'REFORMA',
      numeroExterior: '100',
      numeroInterior: '2',
      colonia: 'CENTRO',
      codigoPostal: '06000',
      municipio: 'CUAUHTEMOC',
      entidad: 'CDMX',
      pais: 'MEXICO',
    },
  },
  {
    codigo: 'CLI-901',
    tipoPersona: TipoPersona.FISICA,
    nombre: 'RODRIGO',
    apellidoPaterno: 'VILLASEÑOR',
    apellidoMaterno: 'QUINTERO',
    rfc: 'VIQR780213AB1',
    curp: 'VIQR780213HDFLLR05',
    fechaNacimiento: '1978-02-13',
    paisNacimiento: 'MEXICO',
    nacionalidad: 'MEXICANA',
    actividadEconomica: '100008',
    fechaInicioActividad: '2015-03-01',
    creditoSolicitado: {
      referencia: 'CRED-0901',
      tipoCreditoId: 3,
      monto: 400000,
      origenRecursosId: 2,
      destinoRecursosId: 2,
      canalPagoId: 2,
    },
    historialCrediticio: [],
    estatus: EstatusAcreditado.ACTIVO,
    domicilio: {
      localidadId: 105250, // CUAUHTEMOC, CDMX
      calle: 'CALLE 5 DE MAYO',
      numeroExterior: '420',
      colonia: 'CENTRO',
      codigoPostal: '06000',
      municipio: 'CUAUHTEMOC',
      entidad: 'CDMX',
      pais: 'MEXICO',
    },
  },
  {
    codigo: 'CLI-902',
    tipoPersona: TipoPersona.MORAL,
    nombre: 'MEXICO SOLUCIONES S.A. DE C.V.',
    apellidoPaterno: '',
    apellidoMaterno: '',
    rfc: 'MSO980101QW1',
    curp: '',
    fechaNacimiento: '1998-01-01',
    paisNacimiento: 'MEXICO',
    nacionalidad: 'MEXICANA',
    actividadEconomica: '6600002', // COMPRAVENTA DE MATERIAS PRIMAS, MATERIALES Y AUXILIARES
    fechaInicioActividad: '2015-03-01',
    creditoSolicitado: {
      referencia: 'CRED-0902',
      tipoCreditoId: 2,
      monto: 750000,
      origenRecursosId: 5,
      destinoRecursosId: 2,
      canalPagoId: 1,
    },
    historialCrediticio: [],
    estatus: EstatusAcreditado.INACTIVO,
    domicilio: {
      localidadId: 105250, // CUAUHTEMOC, CDMX
      calle: 'AVENIDA INSURGENTES',
      numeroExterior: '1200',
      colonia: 'JUAREZ',
      codigoPostal: '06600',
      municipio: 'CUAUHTEMOC',
      entidad: 'CDMX',
      pais: 'MEXICO',
    },
  },
  ...acreditadosAlertas,
];

function fechaInicioActividadDesdeAntiguedad(
  fechaReferencia: string,
  antiguedad: number,
): string {
  const fecha = new Date(`${fechaReferencia}T00:00:00Z`);
  fecha.setUTCFullYear(fecha.getUTCFullYear() - antiguedad);
  return fecha.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Datos que la Matriz PLD necesita para evaluar sin capturar nada a mano.
// Las claves e ids son los de sus catálogos (cat_actividad_economica.clave_sat,
// cat_localidad.id, cat_tipo_credito, cat_origen_recurso, cat_destino_recurso,
// cat_canal_pago).
// ---------------------------------------------------------------------------

/** Actividad en texto → clave SAT de cat_actividad_economica. */
const CLAVE_SAT_ACTIVIDAD: Record<string, string> = {
  AGRICULTURA: '100008',
  AGROINDUSTRIA: '2000008', // FABRICACIÓN DE ALIMENTOS
  'BIENES RAICES': '8300006', // SERVICIOS RELACIONADOS CON INMUEBLES
  'COMERCIO AL POR MAYOR': '6600002', // COMPRAVENTA DE MATERIAS PRIMAS, MATERIALES Y AUXILIARES
  'COMERCIO AL POR MENOR': '6400006', // COMPRAVENTA EN TIENDAS DE AUTOSERVICIO Y DEPARTAMENTALES
  CONSTRUCCION: '4100004', // CONTRATACIÓN DE OBRAS COMPLETAS DE CONSTRUCCIÓN
  CONSULTORIA: '8400004', // SERVICIOS PROFESIONALES Y TÉCNICOS
  LOGISTICA: '7400005', // SERVICIOS CONEXOS AL TRANSPORTE
  MANUFACTURA: '3900009', // OTRAS INDUSTRIAS MANUFACTURERAS
  RESTAURANTERO: '8700008', // PREPARACIÓN Y SERVICIO DE ALIMENTOS Y BEBIDAS
  'SERVICIOS FINANCIEROS': '8200008', // SERVICIOS COLATERALES A INSTITUCIONES FINANCIERAS
  'SERVICIOS PROFESIONALES': '8400004', // SERVICIOS PROFESIONALES Y TÉCNICOS
  TECNOLOGIA: '8400004', // SERVICIOS PROFESIONALES Y TÉCNICOS
  'TRANSPORTE DE CARGA': '7129019', // TRANSPORTE DE CARGA FORÁNEA
};

function sinAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
}

/** Claves que están dadas de baja en la Matriz (estatus B) → la que las reemplaza. */
const CLAVE_SAT_REEMPLAZO: Record<string, string> = {
  '8400002': '8400004', // ASESORES FISCALES Y FINANCIEROS → SERVICIOS PROFESIONALES Y TÉCNICOS
};

/** Si ya es clave SAT (solo dígitos) se deja igual, salvo que esté dada de baja. */
function claveActividad(actividad?: string): string | undefined {
  if (!actividad) return actividad;
  const valor = actividad.trim();
  if (/^\d+$/.test(valor)) return CLAVE_SAT_REEMPLAZO[valor] ?? valor;
  return CLAVE_SAT_ACTIVIDAD[sinAcentos(valor)] ?? valor;
}

/** Entidad → id de cat_localidad de la ciudad que usa el seed en esa entidad. */
const LOCALIDAD_ID_POR_ENTIDAD: Record<string, number> = {
  'CIUDAD DE MEXICO': 105249, // BENITO JUAREZ
  CDMX: 105250, // CUAUHTEMOC (acreditados de integración)
  JALISCO: 166401, // ZAPOPAN
  'NUEVO LEON': 201945, // SAN PEDRO GARZA GARCIA
  PUEBLA: 228187, // HEROICA PUEBLA DE ZARAGOZA
  GUANAJUATO: 122322, // LEON DE LOS ALDAMA
  YUCATAN: 343187, // MERIDA
  SONORA: 276407, // HERMOSILLO
  CHIAPAS: 71327, // TUXTLA GUTIERREZ
  QUERETARO: 235061, // SANTIAGO DE QUERETARO
  VERACRUZ: 319718, // XALAPA-ENRIQUEZ
};

function localidadIdDe(entidad?: string): number | undefined {
  return entidad ? LOCALIDAD_ID_POR_ENTIDAD[sinAcentos(entidad)] : undefined;
}

// cat_tipo_credito: 1 CREDINOMINA INTELIGENTE (solo física, 3 mil a 100 mil),
// 2 FRANQUIFONDO (5 mil a 20 millones), 3 CREDIPLUS (100 mil a 5 millones).
const MONTOS_POR_TIPO_CREDITO: Record<number, number[]> = {
  1: [15000, 35000, 60000, 95000],
  2: [80000, 250000, 750000, 1500000],
  3: [150000, 400000, 900000, 2500000],
};

/** Crédito que se evalúa; los ids son de cat_origen_recurso (1-5), cat_destino_recurso (1-4) y cat_canal_pago (1-3). */
function creditoDePrueba(i: number, codigo: string, moral: boolean) {
  const tipoCreditoId = moral ? 2 + (i % 2) : 1 + (i % 3);
  return {
    referencia: `CRED-${codigo}`,
    tipoCreditoId,
    monto: randomFrom(MONTOS_POR_TIPO_CREDITO[tipoCreditoId], i),
    origenRecursosId: moral ? 2 + (i % 2) * 3 : 1 + (i % 5), // morales: Capital de Trabajo o Compra de mercancía
    destinoRecursosId: moral ? 2 : 1 + (i % 4),
    canalPagoId: 1 + (i % 3),
  };
}

function historialDePrueba(i: number, codigo: string) {
  const historial = [
    {
      referencia: `CRED-${codigo}-H1`,
      tipoCreditoId: 1,
      monto: 20000 + (i % 5) * 5000,
      fechaOtorgamiento: `${2019 + (i % 4)}-0${1 + (i % 9)}-15`,
      estatus: 'PAGADO',
    },
  ];
  if (i % 3 === 0) {
    historial.push({
      referencia: `CRED-${codigo}-H2`,
      tipoCreditoId: 3,
      monto: 120000 + (i % 4) * 30000,
      fechaOtorgamiento: '2024-06-01',
      estatus: 'VIGENTE',
    });
  }
  return historial;
}

/**
 * Completa lo que la Matriz necesita para evaluar: actividad como clave SAT,
 * localidad del domicilio, fecha de constitución en morales, crédito solicitado
 * e historial. Solo llena lo que falta; no pisa lo que ya tenga el acreditado.
 */
function completarParaEvaluacion(acreditado: Acreditado, i: number): Acreditado {
  const moral = acreditado.tipoPersona === TipoPersona.MORAL;
  const hoy = new Date().toISOString().slice(0, 10);

  acreditado.actividadEconomica = claveActividad(acreditado.actividadEconomica);
  acreditado.paisNacimiento ??= 'MEXICO';
  acreditado.fechaInicioActividad ??= fechaInicioActividadDesdeAntiguedad(
    acreditado.fechaAlta ?? hoy,
    acreditado.experienciaActividad ?? acreditado.tiempoConstitucion ?? 1,
  );
  // En morales fechaNacimiento es la fecha de constitución.
  if (moral) acreditado.fechaNacimiento ??= acreditado.fechaInicioActividad;

  acreditado.domicilio ??= {};
  acreditado.domicilio.localidadId ??= localidadIdDe(acreditado.domicilio.entidad ?? acreditado.entidad);

  // RFC con el formato del SAT (el reporte CNBV descarta los mal formados) y teléfono para la columna 27.
  if (moral && !PATRON_RFC_MORAL.test(acreditado.rfc ?? '')) {
    acreditado.rfc = rfcMoral(acreditado.nombre, i);
  } else if (!moral && !PATRON_RFC_FISICA.test(acreditado.rfc ?? '') && acreditado.apellidoPaterno && acreditado.fechaNacimiento) {
    acreditado.rfc = generarCurp({
      nombre: acreditado.nombre, apellidoPaterno: acreditado.apellidoPaterno,
      apellidoMaterno: acreditado.apellidoMaterno, fechaNacimiento: String(acreditado.fechaNacimiento).slice(0, 10),
      sexo: 'H', entidad: 'Jalisco',
    }).slice(0, 10) + homoclave(i);
  }
  acreditado.telefono ??= telefonoDePrueba(acreditado.codigo);
  if (acreditado.domicilio && !acreditado.domicilio.codigoPostal && acreditado.domicilio.entidad) {
    acreditado.domicilio.codigoPostal =
      CP_POR_ENTIDAD_PRUEBA[sinAcentos(acreditado.domicilio.entidad).toUpperCase()] ??
      CODIGO_POSTAL_POR_ENTIDAD[acreditado.domicilio.entidad];
  }

  acreditado.creditoSolicitado ??= creditoDePrueba(i, acreditado.codigo, moral);
  if (acreditado.tieneHistorial) acreditado.historialCrediticio ??= historialDePrueba(i, acreditado.codigo);
  acreditado.historialCrediticio ??= [];
  return acreditado;
}

const CLAVE_ENTIDAD_CURP: Record<string, string> = {
  'Ciudad de México': 'DF',
  Jalisco: 'JC',
  'Nuevo León': 'NL',
  Puebla: 'PL',
  Guanajuato: 'GT',
  Yucatán: 'YN',
  Sonora: 'SR',
  Chiapas: 'CS',
  Querétaro: 'QT',
  Veracruz: 'VZ',
};

// Mayúsculas, sin acentos; la Ñ se sustituye por X como hace RENAPO.
function normalizar(texto: string): string {
  return texto
    .toUpperCase()
    .replace(/Ñ/g, 'X')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z ]/g, '');
}

function primeraInterna(palabra: string, patron: RegExp): string {
  return palabra.slice(1).match(patron)?.[0] ?? 'X';
}

/**
 * CURP con la estructura real (iniciales, fecha, sexo, entidad, consonantes
 * internas, homoclave y dígito verificador correcto). Simplificada: no
 * aplica la lista de palabras altisonantes ni partículas (DE, DEL, ...).
 */
function generarCurp(p: {
  nombre: string;
  apellidoPaterno: string;
  apellidoMaterno?: string;
  fechaNacimiento: string; // YYYY-MM-DD
  sexo: 'H' | 'M';
  entidad: string;
}): string {
  const paterno = normalizar(p.apellidoPaterno);
  const materno = normalizar(p.apellidoMaterno ?? '');
  // En nombres compuestos se ignoran JOSE y MARIA
  const nombres = normalizar(p.nombre).split(' ').filter(Boolean);
  const nombre =
    nombres.length > 1 && ['JOSE', 'J', 'MARIA', 'MA'].includes(nombres[0]) ? nombres[1] : nombres[0];
  const [anio, mes, dia] = p.fechaNacimiento.split('-');
  const vocal = /[AEIOU]/;
  const consonante = /[B-DF-HJ-NP-TV-Z]/;

  const curp17 =
    paterno[0] +
    primeraInterna(paterno, vocal) +
    (materno[0] ?? 'X') +
    nombre[0] +
    anio.slice(2) +
    mes +
    dia +
    p.sexo +
    CLAVE_ENTIDAD_CURP[p.entidad] +
    primeraInterna(paterno, consonante) +
    primeraInterna(materno, consonante) +
    primeraInterna(nombre, consonante) +
    (Number(anio) < 2000 ? '0' : 'A');

  return curp17 + digitoVerificadorCurp(curp17);
}

const CODIGO_POSTAL_POR_ENTIDAD: Record<string, string> = {
  'Ciudad de México': '03100',
  Jalisco: '45100',
  'Nuevo León': '66220',
  Puebla: '72000',
  Guanajuato: '37000',
  Yucatán: '97000',
  Sonora: '83000',
  Chiapas: '29000',
  Querétaro: '76000',
  Veracruz: '91000',
};

/** Deja las personas relacionadas de los escenarios de lazos tal como las define `relacionadosDePrueba`. */
async function asegurarRelacionadosDePrueba(
  acreditadosRepo: Repository<Acreditado>,
  personasRepo: Repository<PersonaRelacionada>,
): Promise<void> {
  for (const { codigo, personas } of relacionadosDePrueba) {
    const acreditado = await acreditadosRepo.findOne({ where: { codigo } });
    if (!acreditado) continue;
    await personasRepo.delete({ acreditadoId: acreditado.id });
    await personasRepo.save(personas.map((p) => personasRepo.create({ ...p, acreditadoId: acreditado.id })));
  }
  console.log(`Personas relacionadas de los escenarios de lazos: ${relacionadosDePrueba.map((r) => r.codigo).join(', ')}`);
}

async function run() {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5544),
    username: process.env.DB_USER ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgrespassword',
    database: process.env.DB_NAME ?? 'socios_db',
    entities: [Usuario, Empleado, Acreditado, PersonaRelacionada],
  });

  await dataSource.initialize();

  const usuariosRepo = dataSource.getRepository(Usuario);
  const empleadosRepo = dataSource.getRepository(Empleado);
  const acreditadosRepo = dataSource.getRepository(Acreditado);
  const personasRepo = dataSource.getRepository(PersonaRelacionada);

  // --- Usuarios ---
  // Solo cuentas de acceso (login y rol). Los datos personales van en empleados.
  const usuariosDef = [
    { nombre: 'Admin de pruebas', email: 'admin@socios-service.local', rol: RolUsuario.ADMIN, password: 'Admin123!' },
    { nombre: 'Ana Torres', email: 'ana.torres@socios-service.local', rol: RolUsuario.ANALISTA, password: 'Analista123!' },
    { nombre: 'Luis Fernández', email: 'luis.fernandez@socios-service.local', rol: RolUsuario.ANALISTA, password: 'Analista123!' },
    { nombre: 'Karla Mendoza', email: 'karla.mendoza@socios-service.local', rol: RolUsuario.CONSULTA, password: 'Consulta123!' },
    { nombre: 'Jorge Ramírez', email: 'jorge.ramirez@socios-service.local', rol: RolUsuario.CONSULTA, password: 'Consulta123!' },
  ];

  for (const u of usuariosDef) {
    if (await usuariosRepo.exists({ where: { email: u.email } })) continue;
    const passwordHash = await bcrypt.hash(u.password, 10);
    await usuariosRepo.save(
      usuariosRepo.create({ nombre: u.nombre, email: u.email, passwordHash, rol: u.rol }),
    );
  }
  console.log(`Usuarios listos (${usuariosDef.length}):`);
  usuariosDef.forEach((u) => console.log(`  ${u.email} / ${u.password} (${u.rol})`));

  // --- Empleados ---
  // La Matriz PLD los cruza contra listas por nombre, CURP y RFC. `email` liga al
  // empleado con su cuenta de acceso; Rosa Díaz no tiene cuenta.
  const empleadosDef = [
    {
      numeroEmpleado: 'EMP-0001', email: 'ana.torres@socios-service.local',
      puesto: 'Analista PLD', area: 'Cumplimiento', sucursal: 'Guadalajara', fechaIngreso: '2019-03-01',
      curp: { nombre: 'Ana', apellidoPaterno: 'Torres', apellidoMaterno: 'Luna', fechaNacimiento: '1990-04-12', sexo: 'M' as const, entidad: 'Jalisco' },
      domicilio: { calle: 'Av. Patria', numeroExterior: '1520', numeroInterior: '4B', colonia: 'Jardines Universidad', codigoPostal: '45110', municipio: 'Zapopan', entidad: 'Jalisco', pais: 'México' },
    },
    {
      numeroEmpleado: 'EMP-0002', email: 'luis.fernandez@socios-service.local',
      puesto: 'Analista PLD', area: 'Cumplimiento', sucursal: 'Monterrey', fechaIngreso: '2020-08-17',
      curp: { nombre: 'Luis', apellidoPaterno: 'Fernández', apellidoMaterno: 'Ortega', fechaNacimiento: '1988-11-03', sexo: 'H' as const, entidad: 'Nuevo León' },
      domicilio: { calle: 'Calzada del Valle', numeroExterior: '310', colonia: 'Del Valle', codigoPostal: '66220', municipio: 'San Pedro Garza García', entidad: 'Nuevo León', pais: 'México' },
    },
    {
      numeroEmpleado: 'EMP-0003', email: 'karla.mendoza@socios-service.local',
      puesto: 'Ejecutiva de crédito', area: 'Crédito', sucursal: 'Puebla', fechaIngreso: '2021-01-11',
      curp: { nombre: 'Karla', apellidoPaterno: 'Mendoza', apellidoMaterno: 'Ruiz', fechaNacimiento: '1995-07-21', sexo: 'M' as const, entidad: 'Puebla' },
      domicilio: { calle: 'Calle 5 de Mayo', numeroExterior: '208', colonia: 'Centro', codigoPostal: '72000', municipio: 'Puebla', entidad: 'Puebla', pais: 'México' },
    },
    {
      numeroEmpleado: 'EMP-0004', email: 'jorge.ramirez@socios-service.local',
      puesto: 'Gerente de sucursal', area: 'Operaciones', sucursal: 'CDMX Insurgentes', fechaIngreso: '2016-05-02',
      curp: { nombre: 'Jorge', apellidoPaterno: 'Ramírez', apellidoMaterno: 'Soto', fechaNacimiento: '1985-02-28', sexo: 'H' as const, entidad: 'Ciudad de México' },
      domicilio: { calle: 'Insurgentes Sur', numeroExterior: '1605', numeroInterior: '301', colonia: 'San José Insurgentes', codigoPostal: '03900', municipio: 'Benito Juárez', entidad: 'Ciudad de México', pais: 'México' },
    },
    {
      numeroEmpleado: 'EMP-0005', email: undefined,
      puesto: 'Cajera', area: 'Operaciones', sucursal: 'CDMX Insurgentes', fechaIngreso: '2023-09-04',
      curp: { nombre: 'Rosa', apellidoPaterno: 'Díaz', apellidoMaterno: 'Herrera', fechaNacimiento: '1998-12-09', sexo: 'M' as const, entidad: 'Ciudad de México' },
      domicilio: { calle: 'Av. Coyoacán', numeroExterior: '1435', colonia: 'Del Valle Sur', codigoPostal: '03104', municipio: 'Benito Juárez', entidad: 'Ciudad de México', pais: 'México' },
    },
  ];

  for (const [idx, e] of empleadosDef.entries()) {
    const curp = generarCurp(e.curp);
    const datos = {
      puesto: e.puesto,
      area: e.area,
      sucursal: e.sucursal,
      fechaIngreso: e.fechaIngreso,
      domicilio: e.domicilio,
    };
    // Los que vienen de la migración (antes eran usuarios) solo se completan, no se pisan.
    const existente = await empleadosRepo.findOne({
      where: [{ curp }, { numeroEmpleado: e.numeroEmpleado }],
    });
    if (existente) {
      for (const [campo, valor] of Object.entries(datos)) {
        const actual = existente[campo as keyof typeof datos];
        const vacio = !actual || (campo === 'domicilio' && !(actual as { calle?: string }).calle);
        if (vacio) Object.assign(existente, { [campo]: valor });
      }
      await empleadosRepo.save(existente);
      continue;
    }
    const usuario = e.email ? await usuariosRepo.findOne({ where: { email: e.email } }) : null;
    await empleadosRepo.save(
      empleadosRepo.create({
        ...datos,
        numeroEmpleado: e.numeroEmpleado,
        nombre: [e.curp.nombre, e.curp.apellidoPaterno, e.curp.apellidoMaterno].join(' '),
        curp,
        rfc: rfcDeCurp(curp, idx),
        email: e.email,
        usuarioId: usuario?.id ?? null,
      }),
    );
  }
  console.log(`Empleados listos (${empleadosDef.length}).`);

  const acreditadoCountExistente = await acreditadosRepo.count();
  if (acreditadoCountExistente > 0) {
    const existentes = await acreditadosRepo.find({ order: { codigo: 'ASC' } });
    for (const [i, existente] of existentes.entries()) {
      await acreditadosRepo.save(completarParaEvaluacion(existente, i));
    }

    for (const demo of acreditadosIntegracion) {
      const existente = await acreditadosRepo.findOne({
        where: { codigo: demo.codigo },
      });
      if (!existente) {
        await acreditadosRepo.save(acreditadosRepo.create(demo));
        continue;
      }
      Object.assign(existente, demo);
      await acreditadosRepo.save(existente);
    }
    await asegurarRelacionadosDePrueba(acreditadosRepo, personasRepo);
    console.log(
      `Ya existen ${acreditadoCountExistente} acreditados en la base. Se conservaron y se verificaron los datos de integración.`,
    );
    await dataSource.destroy();
    return;
  }

  // --- Datos base para variar los acreditados ---
  const nombresFisica: [string, string, string, 'H' | 'M'][] = [
    ['María', 'González', 'Pérez', 'M'],
    ['Juan', 'Ramírez', 'López', 'H'],
    ['Sofía', 'Hernández', 'Torres', 'M'],
    ['Carlos', 'Martínez', 'Sánchez', 'H'],
    ['Laura', 'García', 'Flores', 'M'],
    ['Miguel', 'Rodríguez', 'Cruz', 'H'],
    ['Daniela', 'López', 'Morales', 'M'],
    ['Fernando', 'Díaz', 'Reyes', 'H'],
    ['Andrea', 'Vázquez', 'Jiménez', 'M'],
    ['Ricardo', 'Ortiz', 'Gómez', 'H'],
    ['Paola', 'Castillo', 'Vargas', 'M'],
    ['Alejandro', 'Romero', 'Chávez', 'H'],
    ['Valeria', 'Mendoza', 'Ríos', 'M'],
    ['Emilio', 'Guzmán', 'Aguilar', 'H'],
    ['Gabriela', 'Moreno', 'Salazar', 'M'],
    ['Héctor', 'Núñez', 'Domínguez', 'H'],
    ['Renata', 'Cabrera', 'Delgado', 'M'],
  ];

  const razonesSociales: string[] = [
    'Comercializadora del Bajío S.A. de C.V.',
    'Grupo Industrial Peninsular S.A. de C.V.',
    'Servicios Logísticos del Norte S. de R.L.',
    'Constructora Altiplano S.A. de C.V.',
    'Tecnología y Soluciones Sureste S.A.P.I.',
    'Distribuidora Occidental S.A. de C.V.',
    'Agroindustrias del Golfo S. de R.L.',
    'Inmobiliaria Costa Pacífico S.A. de C.V.',
  ];

  const entidades = [
    'Ciudad de México', 'Jalisco', 'Nuevo León', 'Puebla', 'Guanajuato',
    'Yucatán', 'Sonora', 'Chiapas', 'Querétaro', 'Veracruz',
  ];
  const zonasGeograficas = ['Centro', 'Occidente', 'Noreste', 'Noroeste', 'Sureste', 'Bajío'];
  const localidadesPorEntidad: Record<string, string> = {
    'Ciudad de México': 'Benito Juárez',
    Jalisco: 'Zapopan',
    'Nuevo León': 'San Pedro Garza García',
    Puebla: 'Puebla de Zaragoza',
    Guanajuato: 'León',
    Yucatán: 'Mérida',
    Sonora: 'Hermosillo',
    Chiapas: 'Tuxtla Gutiérrez',
    Querétaro: 'Santiago de Querétaro',
    Veracruz: 'Xalapa',
  };
  const actividadesEconomicasFisica = [
    'Comercio al por menor', 'Servicios profesionales', 'Transporte de carga',
    'Restaurantero', 'Consultoría', 'Agricultura', 'Construcción', 'Tecnología',
  ];
  const actividadesEconomicasMoral = [
    'Comercio al por mayor', 'Servicios financieros', 'Manufactura',
    'Bienes raíces', 'Logística', 'Agroindustria', 'Construcción', 'Tecnología',
  ];
  const nivelesRiesgo = [NivelRiesgo.BAJO, NivelRiesgo.MEDIO, NivelRiesgo.ALTO];
  const origenesRecursos = [
    'Sueldos y salarios', 'Actividad empresarial', 'Honorarios profesionales',
    'Arrendamiento de inmuebles', 'Venta de bienes', 'Dividendos',
  ];
  const destinosRecursos = [
    'Gastos personales y familiares', 'Reinversión en el negocio',
    'Ahorro e inversión', 'Adquisición de bienes', 'Capital de trabajo',
  ];

  const acreditados: Acreditado[] = [];

  // 17 personas físicas
  nombresFisica.forEach(([nombre, apellidoPaterno, apellidoMaterno, sexo], i) => {
    const entidad = randomFrom(entidades, i);
    const esPep = i === 3 || i === 11; // un par marcados como PEP
    const fechaNacimiento = `19${60 + (i % 35)}-0${(i % 9) + 1}-1${i % 9}`;
    acreditados.push(
      acreditadosRepo.create({
        codigo: `CLI-${1000 + i}`,
        tipoPersona: TipoPersona.FISICA,
        nombre,
        apellidoPaterno,
        apellidoMaterno,
        rfc: generarCurp({ nombre, apellidoPaterno, apellidoMaterno, fechaNacimiento, sexo, entidad }).slice(0, 10) + homoclave(i),
        curp: generarCurp({ nombre, apellidoPaterno, apellidoMaterno, fechaNacimiento, sexo, entidad }),
        fechaNacimiento,
        paisNacimiento: 'MEXICO',
        nacionalidad: 'Mexicana',
        zonaGeografica: randomFrom(zonasGeograficas, i),
        pais: 'México',
        localidad: localidadesPorEntidad[entidad],
        entidad,
        experienciaActividad: 1 + (i % 20),
        fechaInicioActividad: fechaInicioActividadDesdeAntiguedad(
          new Date().toISOString().slice(0, 10),
          1 + (i % 20),
        ),
        actividadEconomica: randomFrom(actividadesEconomicasFisica, i),
        domicilio: {
          calle: `Calle ${10 + i}`,
          numeroExterior: `${100 + i}`,
          colonia: 'Centro',
          codigoPostal: CODIGO_POSTAL_POR_ENTIDAD[entidad],
          municipio: localidadesPorEntidad[entidad],
          entidad,
          pais: 'México',
        },
        telefono: `55${String(10000000 + i * 137).slice(0, 8)}`,
        email: `${nombre.toLowerCase()}.${apellidoPaterno.toLowerCase()}@correo-prueba.com`,
        estatus: i % 9 === 0 ? EstatusAcreditado.INACTIVO : EstatusAcreditado.ACTIVO,
        nivelRiesgo: randomFrom(nivelesRiesgo, i),
        esPep,
        tieneHistorial: i % 2 === 0,
        origenRecursos: randomFrom(origenesRecursos, i),
        destinoRecursos: randomFrom(destinosRecursos, i),
      }),
    );
  });

  // 8 personas morales
  razonesSociales.forEach((razonSocial, i) => {
    const idx = i + 100;
    const entidad = randomFrom(entidades, idx);
    acreditados.push(
      acreditadosRepo.create({
        codigo: `CLI-${1100 + i}`,
        tipoPersona: TipoPersona.MORAL,
        nombre: razonSocial,
        rfc: rfcMoral(razonSocial, i),
        nacionalidad: 'Mexicana',
        paisNacimiento: 'MEXICO',
        zonaGeografica: randomFrom(zonasGeograficas, idx),
        pais: 'México',
        localidad: localidadesPorEntidad[entidad],
        entidad,
        tiempoConstitucion: 1 + (i % 25),
        fechaInicioActividad: fechaInicioActividadDesdeAntiguedad(
          new Date().toISOString().slice(0, 10),
          1 + (i % 25),
        ),
        actividadEconomica: randomFrom(actividadesEconomicasMoral, idx),
        domicilio: {
          calle: 'Av. Industria',
          numeroExterior: `${200 + i}`,
          colonia: 'Parque Industrial',
          codigoPostal: CODIGO_POSTAL_POR_ENTIDAD[entidad],
          municipio: localidadesPorEntidad[entidad],
          entidad,
          pais: 'México',
        },
        telefono: `81${String(20000000 + i * 219).slice(0, 8)}`,
        email: `contacto@${razonSocial.split(' ')[0].toLowerCase()}.com.mx`,
        estatus: EstatusAcreditado.ACTIVO,
        nivelRiesgo: randomFrom(nivelesRiesgo, idx),
        esPep: false,
        tieneHistorial: i % 3 !== 0,
        origenRecursos: 'Ingresos por actividad empresarial',
        destinoRecursos: 'Capital de trabajo y reinversión',
      }),
    );
  });

  acreditados.forEach((acreditado, i) => completarParaEvaluacion(acreditado, i));
  acreditados.push(
    ...acreditadosIntegracion.map((demo) => acreditadosRepo.create(demo)),
  );
  const acreditadosGuardados = await acreditadosRepo.save(acreditados);
  console.log(`Acreditados creados: ${acreditadosGuardados.length}`);

  // --- Personas relacionadas ---
  const personas: PersonaRelacionada[] = [];
  const nombresRelacionados: [string, string, string][] = [
    ['Rosa', 'Jiménez', 'Vega'],
    ['Pedro', 'Aguilar', 'Soto'],
    ['Elena', 'Campos', 'Rivas'],
    ['Raúl', 'Medina', 'Nava'],
    ['Cecilia', 'Rosales', 'Ibarra'],
    ['Arturo', 'Solís', 'Peña'],
  ];

  acreditadosGuardados.forEach((acreditado, i) => {
    if (acreditado.tipoPersona === TipoPersona.FISICA) {
      // A la mitad de las personas físicas les damos aval y/o cónyuge
      if (i % 2 === 0) {
        const [nombre, apellidoPaterno, apellidoMaterno] = randomFrom(nombresRelacionados, i);
        personas.push(
          personasRepo.create({
            acreditadoId: acreditado.id,
            tipoRelacion: TipoRelacion.AVAL,
            nombre,
            apellidoPaterno,
            apellidoMaterno,
            rfc: fakeRfc(nombre, apellidoPaterno, i + 200),
            parentesco: 'No familiar',
            telefono: `55${String(30000000 + i * 91).slice(0, 8)}`,
          }),
        );
      }
      if (i % 3 === 0) {
        const [nombre, apellidoPaterno, apellidoMaterno] = randomFrom(nombresRelacionados, i + 1);
        personas.push(
          personasRepo.create({
            acreditadoId: acreditado.id,
            tipoRelacion: TipoRelacion.CONYUGE,
            nombre,
            apellidoPaterno,
            apellidoMaterno,
            rfc: fakeRfc(nombre, apellidoPaterno, i + 300),
            parentesco: 'Cónyuge',
          }),
        );
      }
    } else {
      // Personas morales: representante legal siempre, beneficiario controlador a veces
      const [nombreRL, apPaternoRL, apMaternoRL] = randomFrom(nombresRelacionados, i);
      personas.push(
        personasRepo.create({
          acreditadoId: acreditado.id,
          tipoRelacion: TipoRelacion.REPRESENTANTE_LEGAL,
          nombre: nombreRL,
          apellidoPaterno: apPaternoRL,
          apellidoMaterno: apMaternoRL,
          rfc: fakeRfc(nombreRL, apPaternoRL, i + 400),
          parentesco: 'N/A',
        }),
      );
      if (i % 2 === 0) {
        const [nombreBC, apPaternoBC, apMaternoBC] = randomFrom(nombresRelacionados, i + 2);
        personas.push(
          personasRepo.create({
            acreditadoId: acreditado.id,
            tipoRelacion: TipoRelacion.BENEFICIARIO_CONTROLADOR,
            nombre: nombreBC,
            apellidoPaterno: apPaternoBC,
            apellidoMaterno: apMaternoBC,
            rfc: fakeRfc(nombreBC, apPaternoBC, i + 500),
            parentesco: 'N/A',
          }),
        );
      }
    }
  });

  await personasRepo.save(personas);
  console.log(`Personas relacionadas creadas: ${personas.length}`);
  await asegurarRelacionadosDePrueba(acreditadosRepo, personasRepo);

  await dataSource.destroy();
  console.log('Seed de datos completo.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
