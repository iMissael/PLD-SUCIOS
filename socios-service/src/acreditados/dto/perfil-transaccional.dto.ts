import { Type } from 'class-transformer';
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
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { FORMAS_PAGO, GARANTIA_LIQUIDA, PERIODICIDADES, TIPOS_GARANTIA, TIPOS_OPERACION } from '../catalogos-perfil';

const sinLineas = (o: PerfilTransaccionalDto) => !o.lineas || o.lineas.length === 0;

/** Lo que el acreditado declara para un tipo de operación (una fila de la tabla del perfil). */
export class LineaPerfilDto {
  @IsIn(TIPOS_OPERACION)
  tipoOperacion: string;

  // Obligatorio solo en garantía líquida.
  @ValidateIf((l: LineaPerfilDto) => l.tipoOperacion === GARANTIA_LIQUIDA)
  @IsIn(TIPOS_GARANTIA, { message: 'tipoGarantia es obligatorio en garantía líquida: GARANTIA EXHIBIDA o GARANTIA ADICIONAL' })
  tipoGarantia?: string;

  @IsIn(PERIODICIDADES)
  periodicidad: string;

  @IsInt()
  @Min(0)
  numeroOperacionesMes: number;

  // Importe mensual declarado, en la moneda del perfil.
  @IsNumber()
  @Min(0)
  importe: number;

  @IsArray()
  @ArrayNotEmpty()
  @IsIn(FORMAS_PAGO, { each: true })
  formasPago: string[];
}

/**
 * Perfil transaccional declarado por el ejecutivo: lo que el acreditado dice que va a operar, por tipo de operación
 * (lineas). La Matriz PLD compara cada movimiento de caja con la línea de su tipo para alertar si se excede.
 * Sin líneas vale el bloque general (disponibilidad, operaciones, periodicidad y formas de pago) para los abonos.
 */
export class PerfilTransaccionalDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LineaPerfilDto)
  lineas?: LineaPerfilDto[];

  // ¿Pretende realizar prepagos o pagar anticipadamente el crédito?
  @IsOptional()
  @IsBoolean()
  pretendePrepagos?: boolean;

  // Monto mensual que declara poder pagar, en la moneda del perfil; obligatorio sin líneas.
  @ValidateIf(sinLineas)
  @IsNumber()
  @Min(0)
  disponibilidad?: number;

  // Ingresos mensuales que declara, en la moneda del perfil. La Matriz compara cada abono contra ellos más el
  // umbral de Parámetros de alertas (alerta 30); sin ellos esa alerta no se evalúa.
  @IsOptional()
  @IsNumber()
  @Min(0)
  ingresosDeclarados?: number;

  @IsOptional()
  @IsIn(['MXN', 'USD'])
  moneda?: string;

  @ValidateIf(sinLineas)
  @IsInt()
  @Min(0)
  numeroOperacionesMes?: number;

  // MENSUAL, QUINCENAL, SEMANAL, etc., como lo acepta la Matriz.
  @IsOptional()
  @IsString()
  periodicidad?: string;

  // E efectivo, T transferencia, * otras; obligatorio sin líneas.
  @ValidateIf(sinLineas)
  @IsArray()
  @ArrayNotEmpty()
  @IsIn(FORMAS_PAGO, { each: true })
  formasPago?: string[];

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
