import { IsInt, IsNotEmpty, IsOptional, IsString, Matches, Min } from 'class-validator';
import { OBLIGATORIO } from './obligatorio';

/**
 * Domicilio del acreditado. A diferencia del de usuarios (DomicilioDto), exige lo
 * que la Matriz PLD usa al evaluar: la localidad y la dirección. Municipio, entidad
 * y país son opcionales porque la Matriz los saca de la localidad.
 */
export class DomicilioAcreditadoDto {
  // Id de cat_localidad de la Matriz (hoy va de 1 a 360517). No se pone tope:
  // la Matriz revisa que exista y esté activa al importar al acreditado.
  @Min(1)
  @IsInt({ message: '$property es obligatorio (id de cat_localidad de la Matriz PLD)' })
  localidadId: number;

  @IsString()
  @IsNotEmpty(OBLIGATORIO)
  calle: string;

  @IsString()
  @IsNotEmpty(OBLIGATORIO)
  numeroExterior: string;

  @IsOptional()
  @IsString()
  numeroInterior?: string;

  @IsString()
  @IsNotEmpty(OBLIGATORIO)
  colonia: string;

  @Matches(/^\d{5}$/, { message: 'codigoPostal debe tener 5 dígitos' })
  @IsNotEmpty(OBLIGATORIO)
  codigoPostal: string;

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
