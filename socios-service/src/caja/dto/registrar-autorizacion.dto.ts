import { IsDateString, IsIn, IsOptional, IsString } from 'class-validator';

/** Decisión de caja sobre un movimiento que pidió autorización. */
export class RegistrarAutorizacionDto {
  @IsIn(['AUTORIZADO', 'RECHAZADO', 'CANCELADO'])
  estatus: 'AUTORIZADO' | 'RECHAZADO' | 'CANCELADO';

  /** Id o número de empleado de quien pidió la autorización. */
  @IsString()
  solicitanteId: string;

  /** Id o número de empleado de quien decidió; opcional solo para CANCELADO. */
  @IsOptional()
  @IsString()
  autorizanteId?: string;

  @IsOptional()
  @IsDateString()
  fechaSolicitud?: string;

  @IsOptional()
  @IsDateString()
  fechaAutorizacion?: string;
}
