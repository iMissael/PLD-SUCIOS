import React, { useEffect, useMemo, useState } from 'react';
import FormularioAcreditado from './FormularioAcreditado';
import FormularioMovimiento from './FormularioMovimiento';
import {
  CANALES_PAGO,
  DESTINOS_RECURSOS,
  ORIGENES_RECURSOS,
  nombreCatalogo,
} from '../lib/catalogosPld';
import { opcionesProductos, useProductosCredito } from '../lib/productosCredito';
import { TablaDetalle, formatearDomicilio, formatearMonto, valorMostrable } from '../lib/formato';

const camposAcreditado = (tiposCredito) => [
  ['tipoPersona', 'Tipo de persona'],
  ['rfc', 'RFC'],
  ['curp', 'CURP'],
  ['fechaNacimiento', 'Fecha de nacimiento'],
  ['paisNacimiento', 'País de nacimiento'],
  ['nacionalidad', 'Nacionalidad'],
  ['zonaGeografica', 'Zona geográfica'],
  ['pais', 'País'],
  ['localidad', 'Localidad'],
  ['entidad', 'Entidad'],
  ['tiempoConstitucion', 'Tiempo de constitución (años)'],
  ['experienciaActividad', 'Experiencia en su actividad (años)'],
  ['actividadEconomica', 'Actividad económica'],
  ['fechaInicioActividad', 'Fecha de inicio de actividad'],
  ['domicilio', 'Domicilio', formatearDomicilio],
  ['creditoSolicitado', 'Crédito solicitado', (c) => formatearCreditoSolicitado(c, tiposCredito)],
  ['historialCrediticio', 'Historial crediticio', (h) => formatearHistorialCrediticio(h, tiposCredito)],
  ['telefono', 'Teléfono'],
  ['email', 'Email'],
  ['fechaAlta', 'Fecha de alta'],
  ['estatus', 'Estatus'],
  ['nivelRiesgo', 'Nivel de riesgo'],
  ['tieneHistorial', 'Tiene historial'],
  ['origenRecursos', 'Origen de recursos'],
  ['destinoRecursos', 'Destino de recursos'],
];

function formatearCreditoSolicitado(c, tiposCredito) {
  if (!c) return null;
  return [
    `Referencia: ${c.referencia}`,
    `Monto: ${formatearMonto(c.monto)}`,
    `Tipo de crédito: ${nombreCatalogo(tiposCredito, c.tipoCreditoId)}`,
    `Origen de recursos: ${nombreCatalogo(ORIGENES_RECURSOS, c.origenRecursosId)}`,
    `Destino de recursos: ${nombreCatalogo(DESTINOS_RECURSOS, c.destinoRecursosId)}`,
    `Canal de pago: ${nombreCatalogo(CANALES_PAGO, c.canalPagoId)}`,
  ].join('\n');
}

function formatearHistorialCrediticio(historial, tiposCredito) {
  if (!historial || historial.length === 0) return null;
  return historial
    .map(
      (h) =>
        `• ${h.referencia} — ${formatearMonto(h.monto)}, ${nombreCatalogo(tiposCredito, h.tipoCreditoId)}, ` +
        `otorgado ${h.fechaOtorgamiento}, ${h.estatus}`,
    )
    .join('\n');
}

export default function SeccionAcreditados({ apiUrl, token }) {
  const [acreditados, setAcreditados] = useState([]);
  const [error, setError] = useState('');
  const [expandidoId, setExpandidoId] = useState(null);
  // null = solo listado; { acreditado: null } = alta; { acreditado } = edición.
  const [formulario, setFormulario] = useState(null);
  // Acreditado al que se le registra un movimiento de caja para generar alertas en la Matriz PLD.
  const [movimientoDe, setMovimientoDe] = useState(null);
  const productos = useProductosCredito(apiUrl, token);
  const tiposCredito = useMemo(() => opcionesProductos(productos), [productos]);
  const campos = useMemo(() => camposAcreditado(tiposCredito), [tiposCredito]);

  async function cargarAcreditados() {
    const res = await fetch(`${apiUrl}/acreditados`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('No se pudieron cargar los acreditados');
    setAcreditados(await res.json());
  }

  useEffect(() => {
    cargarAcreditados().catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function handleGuardado() {
    setFormulario(null);
    await cargarAcreditados();
  }

  async function handleEliminar(s) {
    const relacionadas = s.personasRelacionadas?.length ?? 0;
    const nombre = [s.nombre, s.apellidoPaterno, s.apellidoMaterno].filter(Boolean).join(' ');
    const aviso = relacionadas > 0 ? `\n\nTambién se eliminarán sus ${relacionadas} personas relacionadas.` : '';
    if (!window.confirm(`¿Eliminar a ${nombre} (${s.id})?${aviso}`)) return;
    setError('');
    try {
      const res = await fetch(`${apiUrl}/acreditados/${s.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('No se pudo eliminar el acreditado');
      if (formulario?.acreditado?.id === s.id) setFormulario(null);
      await cargarAcreditados();
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleDetalle(id) {
    setExpandidoId((actual) => (actual === id ? null : id));
  }

  return (
    <section>
      <div style={{ margin: '16px 0', display: 'flex', gap: 8 }}>
        <button
          onClick={() => setFormulario({ acreditado: null })}
          disabled={!!formulario}
          style={{ padding: '6px 16px' }}
        >
          Nuevo acreditado
        </button>
      </div>

      {error && <p style={{ color: 'crimson' }}>{error}</p>}

      {formulario && (
        <FormularioAcreditado
          // key: al cambiar de acreditado se reinicia el estado del formulario
          key={formulario.acreditado?.id ?? 'alta'}
          apiUrl={apiUrl}
          token={token}
          acreditado={formulario.acreditado}
          onGuardado={handleGuardado}
          onCancelar={() => setFormulario(null)}
          tiposCredito={tiposCredito}
        />
      )}

      {movimientoDe && (
        <FormularioMovimiento
          key={movimientoDe.id}
          apiUrl={apiUrl}
          token={token}
          acreditado={movimientoDe}
          onCerrar={() => setMovimientoDe(null)}
        />
      )}

      <table border="1" cellPadding="6" style={{ borderCollapse: 'collapse', marginTop: 16, width: '100%' }}>
        <thead>
          <tr>
            <th>Nombre / Razón social</th>
            <th>Tipo</th>
            <th>RFC</th>
            <th>Entidad</th>
            <th>Actividad económica</th>
            <th>Nivel de riesgo</th>
            <th>PEP</th>
            <th>Estatus</th>
            <th>Relacionados</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {acreditados.map((s) => (
            <React.Fragment key={s.id}>
              <tr>
                <td>
                  {s.nombre} {s.apellidoPaterno || ''} {s.apellidoMaterno || ''}
                </td>
                <td>{s.tipoPersona}</td>
                <td>{s.rfc}</td>
                <td>{s.entidad}</td>
                <td>{s.actividadEconomica}</td>
                <td>{s.nivelRiesgo}</td>
                <td>{s.esPep ? 'Sí' : 'No'}</td>
                <td>{s.estatus}</td>
                <td>{s.personasRelacionadas?.length ?? 0}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button onClick={() => toggleDetalle(s.id)} style={{ padding: '2px 10px' }}>
                    {expandidoId === s.id ? 'Ocultar' : 'Ver detalle'}
                  </button>{' '}
                  <button
                    onClick={() => {
                      setFormulario({ acreditado: s });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    style={{ padding: '2px 10px' }}
                  >
                    Editar
                  </button>{' '}
                  <button
                    onClick={() => {
                      setMovimientoDe(s);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    style={{ padding: '2px 10px' }}
                  >
                    Crear alerta
                  </button>{' '}
                  <button onClick={() => handleEliminar(s)} style={{ padding: '2px 10px', color: 'crimson' }}>
                    Eliminar
                  </button>
                </td>
              </tr>

              {expandidoId === s.id && (
                <tr>
                  <td colSpan={10} style={{ background: '#fafafa' }}>
                    <div style={{ display: 'flex', gap: 32, padding: 12, flexWrap: 'wrap' }}>
                      <div style={{ minWidth: 320 }}>
                        <h3 style={{ marginTop: 0 }}>Datos completos del acreditado</h3>
                        <TablaDetalle campos={campos} registro={s} />
                      </div>

                      <div style={{ minWidth: 320, flex: 1 }}>
                        <h3 style={{ marginTop: 0 }}>Personas relacionadas</h3>
                        {(!s.personasRelacionadas || s.personasRelacionadas.length === 0) && (
                          <p>No tiene personas relacionadas registradas.</p>
                        )}
                        {s.personasRelacionadas && s.personasRelacionadas.length > 0 && (
                          <table border="1" cellPadding="6" style={{ borderCollapse: 'collapse', width: '100%' }}>
                            <thead>
                              <tr>
                                <th>Relación</th>
                                <th>Nombre</th>
                                <th>RFC</th>
                                <th>CURP</th>
                                <th>Parentesco</th>
                                <th>Teléfono</th>
                                <th>Email</th>
                              </tr>
                            </thead>
                            <tbody>
                              {s.personasRelacionadas.map((p) => (
                                <tr key={p.id}>
                                  <td>{p.tipoRelacion}</td>
                                  <td>
                                    {p.nombre} {p.apellidoPaterno || ''} {p.apellidoMaterno || ''}
                                  </td>
                                  <td>{valorMostrable(p.rfc)}</td>
                                  <td>{valorMostrable(p.curp)}</td>
                                  <td>{valorMostrable(p.parentesco)}</td>
                                  <td>{valorMostrable(p.telefono)}</td>
                                  <td>{valorMostrable(p.email)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </section>
  );
}
