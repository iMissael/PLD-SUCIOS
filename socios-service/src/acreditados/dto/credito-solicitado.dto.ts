import {
  IsInt,
  IsNumber,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreditoSolicitadoDto {
  @IsString()
  referencia: string;

  @IsInt()
  @Min(1)
  @Max(3)
  tipoCreditoId: number;

  @IsNumber()
  @Min(0.01)
  monto: number;

  // Ids de cat_origen_recurso (1-5) y cat_destino_recurso (1-4) de la Matriz PLD.
  @IsInt()
  @Min(1)
  @Max(5)
  origenRecursosId: number;

  @IsInt()
  @Min(1)
  @Max(4)
  destinoRecursosId: number;

  @IsInt()
  @Min(1)
  @Max(3)
  canalPagoId: number;
}
