import { Transform } from 'class-transformer';
import { IsBoolean, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

const mayusculas = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class CreateProductoCreditoDto {
  @Transform(mayusculas)
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  descripcion: string;

  @IsNumber()
  @Min(0)
  tasaInteresNormalMinima: number;

  @IsNumber()
  @Min(0)
  tasaInteresNormalMaxima: number;

  @IsNumber()
  @Min(0)
  tasaInteresMoratorioMinima: number;

  @IsNumber()
  @Min(0)
  tasaInteresMoratorioMaxima: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  importeMinimo?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  importeMaximo?: number;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}
