import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { GARANTIA_LIQUIDA, TIPOS_GARANTIA, TIPOS_OPERACION } from '../../acreditados/catalogos-perfil';

/** Movimiento de caja que se manda a la Matriz PLD para evaluarlo. */
export class RegistrarMovimientoDto {
  /** Id o código del acreditado (p. ej. 001-00270-02). */
  @IsString()
  acreditadoId: string;

  @IsIn(TIPOS_OPERACION)
  tipoMovimiento: string;

  /** Solo en garantía líquida: elige la línea del perfil con que la Matriz lo compara. */
  @ValidateIf((m: RegistrarMovimientoDto) => m.tipoMovimiento === GARANTIA_LIQUIDA)
  @IsIn(TIPOS_GARANTIA, { message: 'tipoGarantia es obligatorio en garantía líquida: GARANTIA EXHIBIDA o GARANTIA ADICIONAL' })
  tipoGarantia?: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  importe: number;

  @IsOptional()
  @IsIn(['MXN', 'USD'])
  moneda?: string;

  /** E = efectivo, T = transferencia, * = otras. */
  @IsOptional()
  @IsIn(['E', 'T', '*'])
  formaPago?: string;

  /** Si no viene se usa el crédito solicitado del acreditado. */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  referenciaCredito?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  acreditadoNumero?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  sucursal?: string;

  /** Fecha del movimiento (YYYY-MM-DD); por omisión hoy. */
  @IsOptional()
  @IsDateString()
  fecha?: string;

  /** Si no viene se genera uno nuevo. */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  folioOperacion?: string;

  // --- Datos del crédito para las reglas de liquidación anticipada (28 y 29). Con esLiquidacion la Matriz usa las
  //     cuotas; sin él, compara lo pagado más este abono contra el total del crédito. ---

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  importeCapital?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  totalCredito?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  pagadoCredito?: number;

  /** El abono liquida el crédito. */
  @IsOptional()
  @IsBoolean()
  esLiquidacion?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  cuotasPagadas?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  cuotasTotales?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  montoLiquidacion?: number;

  /** País de la operación, para las reglas de país (17 y 18). */
  @IsOptional()
  @IsString()
  @MaxLength(50)
  pais?: string;

  /** Quien entrega el dinero, si no es el titular; la Matriz lo compara con los terceros de su perfil (regla 19). */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  pagadorNombre?: string;

  @IsOptional()
  @IsString()
  @MaxLength(13)
  pagadorRfc?: string;
}
