// Formatos para mostrar datos de acreditados y empleados.
import React from 'react';

export function valorMostrable(valor) {
  if (valor === null || valor === undefined || valor === '') return '—';
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  return valor;
}

export function formatearDomicilio(d) {
  if (!d) return null;
  const numero = [d.numeroExterior, d.numeroInterior && `Int. ${d.numeroInterior}`].filter(Boolean).join(' ');
  const partes = [
    d.localidadId && `Localidad ID ${d.localidadId}`,
    [d.calle, numero].filter(Boolean).join(' '),
    d.colonia && `Col. ${d.colonia}`,
    d.codigoPostal && `C.P. ${d.codigoPostal}`,
    d.municipio,
    d.entidad,
    d.pais,
  ].filter(Boolean);
  return partes.join(', ');
}

const formatoMoneda = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

export function formatearMonto(monto) {
  return typeof monto === 'number' ? formatoMoneda.format(monto) : monto;
}

/** Tabla de dos columnas (etiqueta, valor) para el detalle de un registro. */
export function TablaDetalle({ campos, registro }) {
  return (
    <table className="detail-table">
      <tbody>
        {campos.map(([campo, etiqueta, formatear]) => (
          <tr key={campo}>
            <td className="detail-table__label">{etiqueta}</td>
            <td className="detail-table__value">
              {valorMostrable(formatear ? formatear(registro[campo]) : registro[campo])}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
