import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

/**
 * Perfil transaccional declarado por el ejecutivo: lo que el acreditado dice que va a pagar.
 * La Matriz PLD lo compara contra los abonos de crédito para alertar si se excede.
 */
export class PerfilTransaccionalDto {
  // Monto mensual que declara poder pagar, en la moneda del perfil.
  @IsNumber()
  @Min(0)
  disponibilidad: number;

  @IsOptional()
  @IsIn(['MXN', 'USD'])
  moneda?: string;

  @IsInt()
  @Min(0)
  numeroOperacionesMes: number;

  // MENSUAL, QUINCENAL, SEMANAL, etc., como lo acepta la Matriz.
  @IsOptional()
  @IsString()
  periodicidad?: string;

  // E efectivo, T transferencia, * otras.
  @IsArray()
  @ArrayNotEmpty()
  @IsIn(['E', 'T', '*'], { each: true })
  formasPago: string[];

  @IsOptional()
  @IsString()
  naturalezaCredito?: string;

  @IsOptional()
  @IsString()
  tipoCredito?: string;

  @IsOptional()
  @IsString()
  actividadEconomica?: string;

  @IsOptional()
  @IsString()
  destinoRecursos?: string;

  @IsOptional()
  @IsString()
  observacionesEjecutivo?: string;

  @IsOptional()
  @IsBoolean()
  terceroBeneficiario?: boolean;

  @IsOptional()
  @IsString()
  tercerosBeneficiarios?: string;

  @IsOptional()
  @IsBoolean()
  terceroAportaRecursos?: boolean;

  @IsOptional()
  @IsString()
  tercerosAportanRecursos?: string;
}
