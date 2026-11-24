import {
  IsDateString,
  IsInt,
  IsNumber,
  IsString,
  Min,
} from 'class-validator';

export class HistorialCrediticioDto {
  @IsString()
  referencia: string;

  // Clave del producto de crédito (productos_credito.id); el servicio valida que exista.
  @IsInt()
  @Min(1)
  tipoCreditoId: number;

  @IsNumber()
  @Min(0)
  monto: number;

  @IsDateString()
  fechaOtorgamiento: string;

  @IsString()
  estatus: string;
}
