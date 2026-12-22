import { JwtService } from '@nestjs/jwt';
import type { NextFunction, Request, Response } from 'express';
import { PREFIJO_INTERNO } from './pld-v1.config';

/** Rutas que comparten la Matriz PLD (contrato v1) y el panel/caja (formato propio). */
const RUTAS_COMPARTIDAS = /^\/(acreditados|empleados|productos-credito)(\/|\?|$)/;

/**
 * La Matriz PLD consulta `{url}/acreditados`, `{url}/empleados` y `{url}/productos-credito`, las mismas rutas
 * que usan el panel y la caja con otra forma de respuesta. Si la consulta es GET y trae un token de sistema
 * (emitido por `/oauth/token`), se manda a los controladores del contrato; con la sesión del panel, o sin
 * token, sigue a las rutas de siempre.
 */
export function rutaContratoPld(jwtService: JwtService) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (req.method === 'GET' && RUTAS_COMPARTIDAS.test(req.url) && esTokenDeSistema(jwtService, req)) {
      req.url = `/${PREFIJO_INTERNO}${req.url}`;
    }
    next();
  };
}

function esTokenDeSistema(jwtService: JwtService, req: Request): boolean {
  const [esquema, token] = (req.headers.authorization ?? '').split(' ');
  if (esquema?.toLowerCase() !== 'bearer' || !token) return false;
  try {
    return jwtService.verify<{ tipo?: string }>(token).tipo === 'sistema';
  } catch {
    return false;
  }
}
