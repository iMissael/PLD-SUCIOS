import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

/** Solo deja pasar tokens emitidos por `/v1/oauth/token`; las sesiones del panel no sirven aquí. */
@Injectable()
export class SistemaTokenGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  canActivate(contexto: ExecutionContext): boolean {
    const peticion = contexto.switchToHttp().getRequest();
    const encabezado: string = peticion.headers?.authorization ?? '';
    const [esquema, token] = encabezado.split(' ');
    if (esquema?.toLowerCase() !== 'bearer' || !token) throw noAutorizado();
    try {
      const payload = this.jwtService.verify<{ sub: string; tipo?: string }>(token);
      if (payload.tipo !== 'sistema') throw noAutorizado();
      peticion.user = { clientId: payload.sub, tipo: 'sistema' };
      return true;
    } catch {
      throw noAutorizado();
    }
  }
}

function noAutorizado() {
  return new HttpException(
    { status: 401, code: 'TOKEN_INVALIDO', message: 'Token de sistema ausente, vencido o inválido.' },
    HttpStatus.UNAUTHORIZED,
  );
}
