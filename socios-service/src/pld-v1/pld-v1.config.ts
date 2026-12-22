/**
 * Configuración del contrato v1 que consume la Matriz PLD (sistema-sicanet-pld, adaptadores SicanetPld*).
 *
 * PLD pide un token con client credentials a `{url}/oauth/token` y consulta `{url}/acreditados`,
 * `{url}/empleados` y `{url}/productos-credito`; en PLD la URL del sistema de la SOFOM es `http://localhost:3001`.
 * Esas consultas comparten ruta con el panel: `rutaContratoPld` manda las que traen token de sistema a los
 * controladores del contrato, montados bajo PREFIJO_INTERNO.
 */
export const PREFIJO_INTERNO = 'contrato-pld';

// Funciones y no constantes: el .env se carga después de importar los módulos.

/** Duración del token de sistema, en segundos. */
export function duracionTokenSegundos(): number {
  const segundos = Number(process.env.PLD_V1_TOKEN_SEGUNDOS ?? 3600);
  return Number.isFinite(segundos) && segundos > 0 ? segundos : 3600;
}

/** Firma propia para no mezclar los tokens de sistema con las sesiones del panel. */
export function secretoTokenV1(): string {
  return process.env.PLD_V1_JWT_SECRET ?? `${process.env.JWT_SECRET ?? 'cambia_este_secreto_en_dev'}-pld-v1`;
}

export const TAMANIO_POR_OMISION = 50;
export const TAMANIO_MAXIMO = 200;

export interface ClienteV1 {
  clientId: string;
  clientSecret: string;
}

/**
 * Clientes que pueden pedir token: deben coincidir con lo que PLD guarda en `tenant_sicanet_credentials`
 * (o en `external.sicanet` de su yml). Uno por variable, o varios en `PLD_V1_CLIENTES=id1:secreto1,id2:secreto2`.
 */
export function clientesV1(): ClienteV1[] {
  const clientes: ClienteV1[] = [];
  const id = process.env.PLD_V1_CLIENT_ID?.trim();
  const secreto = process.env.PLD_V1_CLIENT_SECRET?.trim();
  if (id && secreto) clientes.push({ clientId: id, clientSecret: secreto });
  for (const par of (process.env.PLD_V1_CLIENTES ?? '').split(',')) {
    const separador = par.indexOf(':');
    if (separador <= 0) continue;
    const clientId = par.slice(0, separador).trim();
    const clientSecret = par.slice(separador + 1).trim();
    if (clientId && clientSecret) clientes.push({ clientId, clientSecret });
  }
  return clientes;
}
