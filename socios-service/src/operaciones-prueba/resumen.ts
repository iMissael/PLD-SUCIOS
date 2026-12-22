/** Escribe una línea del avance del envío (la consola en los seeds, la respuesta en el botón del panel). */
export type Bitacora = (linea: string) => void;

/** Cuánto se mandó a la Matriz PLD y qué regresó. */
export interface ResumenEnvio {
  operaciones: number;
  alertas: number;
  errores: number;
}

export const resumenVacio = (): ResumenEnvio => ({ operaciones: 0, alertas: 0, errores: 0 });

export function sumarResumen(a: ResumenEnvio, b: ResumenEnvio): ResumenEnvio {
  return { operaciones: a.operaciones + b.operaciones, alertas: a.alertas + b.alertas, errores: a.errores + b.errores };
}

/** Fecha de hoy en la Ciudad de México (AAAA-MM-DD): se calcula en cada envío, no al arrancar el servicio. */
export function hoyEnMexico(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());
}
