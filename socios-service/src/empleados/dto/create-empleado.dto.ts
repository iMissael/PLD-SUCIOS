import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { DomicilioDto } from '../../common/domicilio/domicilio.dto';
import { IsCurp } from '../../common/curp/is-curp.decorator';

const OBLIGATORIO = { message: '$property es obligatorio' };

export class CreateEmpleadoDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @IsNotEmpty(OBLIGATORIO)
  numeroEmpleado: string;

  // Nombre completo (nombre y apellidos).
  @IsString()
  @IsNotEmpty(OBLIGATORIO)
  nombre: string;

  // CURP y RFC son con los que la Matriz PLD cruza al empleado contra listas.
  @IsCurp()
  @IsNotEmpty(OBLIGATORIO)
  curp: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @Matches(/^[A-ZÑ&]{4}\d{6}[A-Z\d]{3}$/, {
    message: 'rfc debe tener 13 caracteres de persona física (ej. TOLA900412AB1)',
  })
  @IsNotEmpty(OBLIGATORIO)
  rfc: string;

  @IsOptional()
  @IsString()
  puesto?: string;

  @IsOptional()
  @IsString()
  area?: string;

  @IsOptional()
  @IsString()
  sucursal?: string;

  @IsOptional()
  @IsDateString({}, { message: '$property debe ser una fecha AAAA-MM-DD' })
  fechaIngreso?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  telefono?: string;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => DomicilioDto)
  domicilio?: DomicilioDto;

  // Cuenta de acceso del empleado (id de /usuarios), si tiene.
  @IsOptional()
  @IsUUID()
  usuarioId?: string;
}
