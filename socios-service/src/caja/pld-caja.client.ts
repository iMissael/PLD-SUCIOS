/**
 * Cliente de la Matriz PLD para la caja: pide el token de sistema (OAuth2 client_credentials) y manda los
 * movimientos y sus autorizaciones. Es una clase sin Nest para poder usarla también desde los seeds.
 */
export interface ConfigPld {
  url: string;
  tenantId: string;
  clientId: string;
  clientSecret: string;
}

export interface OperacionPld {
  folioOperacion: string;
  tipoMovimiento: string;
  acreditadoReferencia: string;
  acreditadoNumero?: string;
  referenciaCredito?: string;
  acreditadoNombre: string;
  acreditadoRfc?: string;
  tipoPersona: string;
  importe: number;
  moneda: string;
  formaPago: string;
  fecha?: string;
  sucursal?: string;
  /** Datos del credito para las reglas de liquidacion anticipada (28 y 29). */
  importeCapital?: number;
  totalCredito?: number;
  pagadoCredito?: number;
  esLiquidacion?: boolean;
  cuotasPagadas?: number;
  cuotasTotales?: number;
  montoLiquidacion?: number;
  pais?: string;
  /** Quien entrega el dinero, si no es el titular: la regla 19 (tercero no declarado) lo compara con su perfil. */
  pagadorNombre?: string;
  pagadorRfc?: string;
}

export interface EvaluacionPld {
  generoAlertas: boolean;
  requiereAutorizacion: boolean;
  alertas: { folio: number; descripcion?: string; tipoAlerta?: unknown }[];
  advertencias: string[];
}

export interface AutorizacionPld {
  estatus: 'AUTORIZADO' | 'RECHAZADO' | 'CANCELADO';
  usuarioSolicitante: string;
  nombreSolicitante?: string;
  fechaSolicitud?: string;
  usuarioAutorizante?: string;
  nombreAutorizante?: string;
  fechaAutorizacion?: string;
}

export class ErrorPld extends Error {
  constructor(
    readonly status: number,
    readonly detalle: unknown,
  ) {
    super(`La Matriz PLD respondió ${status}: ${JSON.stringify(detalle)}`);
  }
}

/** Margen para renovar el token antes de que caduque. */
const MARGEN_MS = 60_000;

export class PldCajaClient {
  private token: { valor: string; venceEn: number } | null = null;

  constructor(private readonly config: ConfigPld) {}

  /** Cliente de la SOFOM principal: la primera de PLD_TENANT_ID. */
  static desdeEntorno(): PldCajaClient {
    return PldCajaClient.todosDesdeEntorno()[0];
  }

  /**
   * Un cliente por SOFOM de PLD_TENANT_ID (separadas por comas): en pruebas, el mismo movimiento se manda a varias
   * SOFOMs para que cada una genere y muestre sus propias alertas. La primera es la principal.
   */
  static todosDesdeEntorno(): PldCajaClient[] {
    const faltantes = ['PLD_URL', 'PLD_TENANT_ID', 'PLD_CLIENT_ID', 'PLD_CLIENT_SECRET'].filter(
      (k) => !process.env[k],
    );
    if (faltantes.length > 0) {
      throw new Error(`Faltan variables de entorno para la Matriz PLD: ${faltantes.join(', ')}`);
    }
    const tenants = [...new Set(process.env.PLD_TENANT_ID!.split(',').map((t) => t.trim()).filter(Boolean))];
    if (tenants.length === 0) throw new Error('PLD_TENANT_ID no trae ninguna SOFOM');
    return tenants.map(
      (tenantId) =>
        new PldCajaClient({
          url: process.env.PLD_URL!.replace(/\/+$/, ''),
          tenantId,
          clientId: process.env.PLD_CLIENT_ID!,
          clientSecret: process.env.PLD_CLIENT_SECRET!,
        }),
    );
  }

  get tenantId(): string {
    return this.config.tenantId;
  }

  evaluar(operacion: OperacionPld): Promise<EvaluacionPld> {
    return this.llamar('POST', '/operaciones/evaluaciones', operacion);
  }

  registrarAutorizacion(folioOperacion: string, autorizacion: AutorizacionPld): Promise<unknown> {
    return this.llamar(
      'POST',
      `/operaciones/${encodeURIComponent(folioOperacion)}/autorizacion`,
      autorizacion,
    );
  }

  private get base(): string {
    return `${this.config.url}/${this.config.tenantId}`;
  }

  private async obtenerToken(): Promise<string> {
    if (this.token && Date.now() < this.token.venceEn - MARGEN_MS) return this.token.valor;
    const respuesta = await fetch(`${this.base}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'client_credentials',
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
      }),
    });
    const cuerpo = await leer(respuesta);
    if (!respuesta.ok) throw new ErrorPld(respuesta.status, cuerpo);
    const { access_token, expires_in } = cuerpo as { access_token: string; expires_in: number };
    this.token = { valor: access_token, venceEn: Date.now() + expires_in * 1000 };
    return access_token;
  }

  private async llamar<T>(metodo: string, ruta: string, cuerpo: unknown): Promise<T> {
    const respuesta = await fetch(`${this.base}${ruta}`, {
      method: metodo,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${await this.obtenerToken()}`,
      },
      body: JSON.stringify(cuerpo),
    });
    const datos = await leer(respuesta);
    if (!respuesta.ok) throw new ErrorPld(respuesta.status, datos);
    return datos as T;
  }
}

async function leer(respuesta: Response): Promise<unknown> {
  const texto = await respuesta.text();
  try {
    return texto ? JSON.parse(texto) : null;
  } catch {
    return texto;
  }
}
