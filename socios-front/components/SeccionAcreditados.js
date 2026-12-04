import React, { useEffect, useMemo, useState } from 'react';
import FormularioAcreditado from './FormularioAcreditado';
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

const TIPOS_PERSONA = [
  ['FISICA', 'Física'],
  ['FISICA_ACTIVIDAD_EMPRESARIAL', 'Física con actividad empresarial'],
  ['MORAL', 'Moral'],
];

const nombreAcreditado = (acreditado) =>
  [acreditado.nombre, acreditado.apellidoPaterno, acreditado.apellidoMaterno].filter(Boolean).join(' ');

const normalizarBusqueda = (valor) =>
  String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();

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
  const [loading, setLoading] = useState(true);
  const [expandidoId, setExpandidoId] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState('');
  const [estatusFiltro, setEstatusFiltro] = useState('');
  // null = solo listado; { acreditado: null } = alta; { acreditado } = edición.
  const [formulario, setFormulario] = useState(null);
  const productos = useProductosCredito(apiUrl, token);
  const tiposCredito = useMemo(() => opcionesProductos(productos), [productos]);
  const campos = useMemo(() => camposAcreditado(tiposCredito), [tiposCredito]);
  const acreditadosFiltrados = useMemo(() => {
    const termino = normalizarBusqueda(busqueda.trim());
    return acreditados.filter((acreditado) => {
      const nombre = normalizarBusqueda(nombreAcreditado(acreditado));
      const coincideBusqueda =
        !termino ||
        [acreditado.id, acreditado.rfc, nombre].some((valor) => normalizarBusqueda(valor).includes(termino));
      const coincideTipo = !tipoFiltro || acreditado.tipoPersona === tipoFiltro;
      const coincideEstatus = !estatusFiltro || acreditado.estatus === estatusFiltro;
      return coincideBusqueda && coincideTipo && coincideEstatus;
    });
  }, [acreditados, busqueda, tipoFiltro, estatusFiltro]);
  const acreditadoSeleccionado = acreditadosFiltrados.find((acreditado) => acreditado.id === expandidoId) || null;

  async function cargarAcreditados() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${apiUrl}/acreditados`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('No se pudieron cargar los acreditados');
      const registros = await res.json();
      setAcreditados(registros);
      setExpandidoId((actual) =>
        actual && registros.some((acreditado) => acreditado.id === actual) ? actual : registros[0]?.id ?? null,
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargarAcreditados().catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (expandidoId && acreditadosFiltrados.length === 0) {
      setExpandidoId(null);
    } else if (
      expandidoId &&
      acreditadosFiltrados.length > 0 &&
      !acreditadosFiltrados.some((acreditado) => acreditado.id === expandidoId)
    ) {
      setExpandidoId(acreditadosFiltrados[0].id);
    }
  }, [acreditadosFiltrados, expandidoId]);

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
    <section className="registry-section">
      <div className="registry-toolbar">
        <div className="registry-filters">
          <label className="search-field">
            <span className="search-mark" aria-hidden="true" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre, RFC o clave"
              aria-label="Buscar por nombre, RFC o clave"
            />
          </label>
          <label className="visually-hidden" htmlFor="acreditado-tipo">Tipo de persona</label>
          <select
            id="acreditado-tipo"
            className="filter-select"
            value={tipoFiltro}
            onChange={(e) => setTipoFiltro(e.target.value)}
          >
            <option value="">Todos los tipos</option>
            {TIPOS_PERSONA.map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}
          </select>
          <label className="visually-hidden" htmlFor="acreditado-estatus">Estatus</label>
          <select
            id="acreditado-estatus"
            className="filter-select"
            value={estatusFiltro}
            onChange={(e) => setEstatusFiltro(e.target.value)}
          >
            <option value="">Todos los estatus</option>
            <option value="ACTIVO">Activo</option>
            <option value="INACTIVO">Inactivo</option>
          </select>
        </div>
        <button
          className="button button--primary"
          type="button"
          onClick={() => setFormulario({ acreditado: null })}
          disabled={!!formulario}
        >
          Nuevo acreditado
        </button>
      </div>

      {error && <p className="notice notice--error" role="alert">{error}</p>}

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

      <div className="results-heading">
        <h2>Índice de acreditados</h2>
        <span>{loading ? 'Cargando registros…' : `${acreditadosFiltrados.length} resultados`}</span>
      </div>
      <div className="registry-layout">
        <div className="table-scroll">
          <table className="data-table registry-table">
            <thead>
              <tr>
                <th scope="col">Clave / acreditado</th>
                <th scope="col">RFC</th>
                <th scope="col">Actividad económica</th>
                <th scope="col">Nivel de riesgo</th>
                <th scope="col">Estatus</th>
                <th scope="col"><span className="visually-hidden">Acción</span></th>
              </tr>
            </thead>
            <tbody>
              {acreditadosFiltrados.map((acreditado) => (
                <tr
                  key={acreditado.id}
                  className={expandidoId === acreditado.id ? 'is-selected' : ''}
                  aria-selected={expandidoId === acreditado.id}
                >
                  <td>
                    <span className="record-code">{acreditado.id}</span>
                    <span className="record-name">{nombreAcreditado(acreditado)}</span>
                  </td>
                  <td>{valorMostrable(acreditado.rfc)}</td>
                  <td>{valorMostrable(acreditado.actividadEconomica)}</td>
                  <td>{valorMostrable(acreditado.nivelRiesgo)}</td>
                  <td>
                    <span className={`status-badge ${acreditado.estatus === 'INACTIVO' ? 'status-badge--inactive' : ''}`}>
                      {valorMostrable(acreditado.estatus)}
                    </span>
                  </td>
                  <td>
                    <button
                      className="text-action"
                      type="button"
                      aria-pressed={expandidoId === acreditado.id}
                      onClick={() => toggleDetalle(acreditado.id)}
                    >
                      {expandidoId === acreditado.id ? 'Ficha abierta' : 'Abrir ficha'}
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && !error && acreditadosFiltrados.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      <strong>{acreditados.length ? 'Sin coincidencias' : 'No hay acreditados registrados'}</strong>
                      <span>
                        {acreditados.length
                          ? 'Prueba con otro nombre, RFC o clave, o limpia los filtros.'
                          : 'Cuando se carguen registros, aparecerán aquí.'}
                      </span>
                      {acreditados.length > 0 && (
                        <button
                          className="button button--quiet"
                          type="button"
                          onClick={() => {
                            setBusqueda('');
                            setTipoFiltro('');
                            setEstatusFiltro('');
                          }}
                        >
                          Limpiar filtros
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
              {loading && (
                <tr><td colSpan={6}><div className="loading-state">Cargando acreditados…</div></td></tr>
              )}
            </tbody>
          </table>
        </div>

        <aside className="record-panel" aria-live="polite">
          {acreditadoSeleccionado ? (
            <>
              <div className="record-panel__heading">
                <button className="text-action" type="button" onClick={() => setExpandidoId(null)}>Cerrar ficha</button>
                <h2>{nombreAcreditado(acreditadoSeleccionado)}</h2>
                <div className="record-panel__meta">
                  <span className="record-code">{acreditadoSeleccionado.id}</span>
                  <span className={`status-badge ${acreditadoSeleccionado.estatus === 'INACTIVO' ? 'status-badge--inactive' : ''}`}>
                    {valorMostrable(acreditadoSeleccionado.estatus)}
                  </span>
                </div>
              </div>
              <div className="record-actions">
                <button
                  className="button button--secondary"
                  type="button"
                  onClick={() => {
                    setFormulario({ acreditado: acreditadoSeleccionado });
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  Editar
                </button>
                <button
                  className="button button--danger"
                  type="button"
                  onClick={() => handleEliminar(acreditadoSeleccionado)}
                >
                  Eliminar
                </button>
              </div>
              <div className="record-panel__section record-panel__section--details">
                <h3>Datos completos</h3>
                <TablaDetalle campos={campos} registro={acreditadoSeleccionado} />
              </div>
              <div className="record-panel__section">
                <h3>Personas relacionadas</h3>
                {(!acreditadoSeleccionado.personasRelacionadas ||
                  acreditadoSeleccionado.personasRelacionadas.length === 0) && (
                  <p className="muted-copy">No tiene personas relacionadas registradas.</p>
                )}
                {acreditadoSeleccionado.personasRelacionadas?.length > 0 && (
                  <div className="table-scroll">
                    <table className="data-table related-table">
                      <thead>
                        <tr>
                          <th scope="col">Relación</th>
                          <th scope="col">Nombre</th>
                          <th scope="col">RFC</th>
                          <th scope="col">CURP</th>
                          <th scope="col">Parentesco</th>
                          <th scope="col">Teléfono</th>
                          <th scope="col">Email</th>
                        </tr>
                      </thead>
                      <tbody>
                        {acreditadoSeleccionado.personasRelacionadas.map((persona) => (
                          <tr key={persona.id}>
                            <td>{persona.tipoRelacion}</td>
                            <td>{nombreAcreditado(persona)}</td>
                            <td>{valorMostrable(persona.rfc)}</td>
                            <td>{valorMostrable(persona.curp)}</td>
                            <td>{valorMostrable(persona.parentesco)}</td>
                            <td>{valorMostrable(persona.telefono)}</td>
                            <td>{valorMostrable(persona.email)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="empty-detail">
              <span className="section-label">Detalle del registro</span>
              <p>{loading ? 'Cargando ficha…' : 'Selecciona un acreditado del índice para consultar sus datos.'}</p>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
