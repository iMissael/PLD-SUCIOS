import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsDefined,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateIf,
  ValidateBy,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import {
  EstatusAcreditado,
  NivelRiesgo,
  TipoPersona,
} from '../entities/acreditado.entity';
import { IsCurp } from '../../common/curp/is-curp.decorator';
import { CreditoSolicitadoDto } from './credito-solicitado.dto';
import { DomicilioAcreditadoDto } from './domicilio-acreditado.dto';
import { HistorialCrediticioDto } from './historial-crediticio.dto';
import { OBLIGATORIO } from './obligatorio';
import { PerfilTransaccionalDto } from './perfil-transaccional.dto';

const mayusculas = Transform(({ value }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value,
);

/** Clave SAT de cat_actividad_economica de la Matriz PLD (6 o 7 dígitos). */
function IsClaveActividadEconomica() {
  return ValidateBy({
    name: 'isClaveActividadEconomica',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'string' &&
        /^\d{6,7}$/.test(value) &&
        Number(value) >= 100008 &&
        Number(value) <= 9999999,
      defaultMessage: () =>
        'actividadEconomica debe ser una clave SAT de 6 o 7 dígitos entre 100008 y 9999999 (ej. 8400004)',
    },
  });
}

const RFC_FISICA = /^[A-ZÑ&]{4}\d{6}[A-Z\d]{3}$/;
const RFC_MORAL = /^[A-ZÑ&]{3}\d{6}[A-Z\d]{3}$/;

/** RFC de 13 caracteres en personas físicas y de 12 en morales. */
function IsRfcAcreditado() {
  return ValidateBy({
    name: 'isRfcAcreditado',
    validator: {
      validate: (value: unknown, args) => {
        if (typeof value !== 'string') return false;
        const tipo = (args?.object as { tipoPersona?: TipoPersona }).tipoPersona;
        if (tipo === TipoPersona.MORAL) return RFC_MORAL.test(value);
        if (tipo) return RFC_FISICA.test(value);
        // En un PATCH sin tipoPersona no se sabe cuál aplica.
        return RFC_FISICA.test(value) || RFC_MORAL.test(value);
      },
      defaultMessage: (args) =>
        (args?.object as { tipoPersona?: TipoPersona }).tipoPersona === TipoPersona.MORAL
          ? 'rfc de persona moral debe tener 12 caracteres (ej. IPA120601HT7)'
          : 'rfc de persona física debe tener 13 caracteres (ej. PELJ850101AB1)',
    },
  });
}

/**
 * Alta de acreditado. Son obligatorios los datos que la Matriz PLD usa para
 * evaluar el crédito y generar alertas: identificación, nacionalidad, actividad,
 * domicilio con localidad y crédito solicitado. El historial es opcional.
 */
export class CreateAcreditadoDto {
  @IsOptional()
  @IsString()
  codigo?: string;

  @IsEnum(TipoPersona)
  tipoPersona: TipoPersona;

  @IsString()
  @IsNotEmpty(OBLIGATORIO)
  nombre: string;

  // Obligatorio en personas físicas; las morales no llevan apellidos.
  @ValidateIf((o: CreateAcreditadoDto) => o.tipoPersona !== TipoPersona.MORAL)
  @IsString()
  @IsNotEmpty(OBLIGATORIO)
  apellidoPaterno?: string;

  @IsOptional()
  @IsString()
  apellidoMaterno?: string;

  @mayusculas
  @IsRfcAcreditado()
  @IsNotEmpty(OBLIGATORIO)
  rfc: string;

  // Opcional: los extranjeros no tienen CURP.
  @IsOptional()
  @ValidateIf((_object, value) => value !== '')
  @IsCurp()
  curp?: string;

  // En personas morales es la fecha de constitución.
  @IsDateString({}, { message: '$property debe ser una fecha AAAA-MM-DD' })
  @IsNotEmpty(OBLIGATORIO)
  fechaNacimiento: string;

  // País: clave ISO-3 (MEX), gentilicio (MEXICANA) o nombre (MEXICO); así lo acepta la Matriz.
  @IsString()
  @IsNotEmpty(OBLIGATORIO)
  paisNacimiento: string;

  @IsString()
  @IsNotEmpty(OBLIGATORIO)
  nacionalidad: string;

  @IsOptional()
  @IsString()
  zonaGeografica?: string;

  @IsOptional()
  @IsString()
  pais?: string;

  @IsOptional()
  @IsString()
  localidad?: string;

  @IsOptional()
  @IsString()
  entidad?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  tiempoConstitucion?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  experienciaActividad?: number;

  @IsClaveActividadEconomica()
  @IsNotEmpty(OBLIGATORIO)
  actividadEconomica: string;

  @IsDateString({}, { message: '$property debe ser una fecha AAAA-MM-DD' })
  @IsNotEmpty(OBLIGATORIO)
  fechaInicioActividad: string;

  @IsOptional()
  @IsBoolean()
  tieneHistorial?: boolean;

  @IsOptional()
  @IsString()
  origenRecursos?: string;

  @IsOptional()
  @IsString()
  destinoRecursos?: string;

  @ValidateNested()
  @Type(() => DomicilioAcreditadoDto)
  @IsDefined(OBLIGATORIO)
  domicilio: DomicilioAcreditadoDto;

  @ValidateNested()
  @Type(() => CreditoSolicitadoDto)
  @IsDefined(OBLIGATORIO)
  creditoSolicitado: CreditoSolicitadoDto;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => HistorialCrediticioDto)
  historialCrediticio?: HistorialCrediticioDto[];

  // Opcional: lo declara el ejecutivo y la Matriz PLD lo usa en las alertas de perfil transaccional.
  @IsOptional()
  @ValidateNested()
  @Type(() => PerfilTransaccionalDto)
  perfilTransaccional?: PerfilTransaccionalDto;

  @IsOptional()
  @IsString()
  telefono?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  // Si no viene, la base de datos usa la fecha del día (CURRENT_DATE).
  @IsOptional()
  @IsDateString()
  fechaAlta?: string;

  @IsOptional()
  @IsEnum(EstatusAcreditado)
  estatus?: EstatusAcreditado;

  @IsOptional()
  @IsEnum(NivelRiesgo)
  nivelRiesgo?: NivelRiesgo;

  @IsOptional()
  @IsBoolean()
  esPep?: boolean;
}
