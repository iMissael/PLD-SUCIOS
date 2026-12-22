import { Body, Controller, HttpCode, HttpException, HttpStatus, Post } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { timingSafeEqual } from 'crypto';
import { clientesV1, duracionTokenSegundos, PREFIJO_V1 } from './pld-v1.config';

/**
 * `POST /v1/oauth/token` (OAuth2 client credentials). PLD manda un formulario
 * `application/x-www-form-urlencoded` con grant_type, client_id y client_secret.
 */
@Controller(`${PREFIJO_V1}/oauth`)
export class OauthController {
  constructor(private readonly jwtService: JwtService) {}

  @Post('token')
  @HttpCode(200)
  emitir(@Body() cuerpo: Record<string, string | undefined>) {
    if (cuerpo?.grant_type !== 'client_credentials') {
      throw new HttpException(
        { error: 'unsupported_grant_type', error_description: 'Solo se acepta client_credentials.' },
        HttpStatus.BAD_REQUEST,
      );
    }
    const clientId = cuerpo.client_id?.trim() ?? '';
    const clientSecret = cuerpo.client_secret ?? '';
    const valido = clientesV1().some(
      (c) => c.clientId === clientId && mismoTexto(c.clientSecret, clientSecret),
    );
    if (!valido) {
      throw new HttpException(
        { error: 'invalid_client', error_description: 'Credencial de cliente no válida.' },
        HttpStatus.UNAUTHORIZED,
      );
    }
    const segundos = duracionTokenSegundos();
    const accessToken = this.jwtService.sign({ sub: clientId, tipo: 'sistema' }, { expiresIn: segundos });
    return { access_token: accessToken, token_type: 'Bearer', expires_in: segundos };
  }
}

/** Compara sin filtrar por tiempo cuántos caracteres coincidieron. */
function mismoTexto(esperado: string, recibido: string): boolean {
  const a = Buffer.from(esperado);
  const b = Buffer.from(recibido);
  return a.length === b.length && timingSafeEqual(a, b);
}
