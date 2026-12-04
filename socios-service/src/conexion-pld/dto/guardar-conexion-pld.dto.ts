import { IsNotEmpty, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';

export class GuardarConexionPldDto {
  /** Base de la Matriz sin el tenant, p. ej. http://localhost:8080/sicanetsc/pld */
  @IsUrl({ require_tld: false, require_protocol: true }, { message: 'url debe ser una URL con http:// o https://' })
  url: string;

  /** Identificador de la SOFOM en la Matriz. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  tenantId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  clientId: string;

  /** Obligatorio la primera vez; si se omite al actualizar se conserva el guardado. */
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  clientSecret?: string;
}
