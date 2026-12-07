import { IsInt, IsOptional, IsString, Matches, Min } from 'class-validator';

export class DomicilioDto {
  // Id de cat_localidad de la Matriz PLD (hoy va de 1 a 360517). No se pone tope:
  // la Matriz revisa que exista y esté activa al importar al acreditado.
  @IsOptional()
  @IsInt()
  @Min(1)
  localidadId?: number;

  @IsOptional()
  @IsString()
  calle?: string;

  @IsOptional()
  @IsString()
  numeroExterior?: string;

  @IsOptional()
  @IsString()
  numeroInterior?: string;

  @IsOptional()
  @IsString()
  colonia?: string;

  @IsOptional()
  @Matches(/^\d{5}$/, { message: 'codigoPostal debe tener 5 dígitos' })
  codigoPostal?: string;

  @IsOptional()
  @IsString()
  municipio?: string;

  @IsOptional()
  @IsString()
  entidad?: string;

  @IsOptional()
  @IsString()
  pais?: string;
}
