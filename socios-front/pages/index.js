import React, { useState } from 'react';
import FormularioAcreditado from '../components/FormularioAcreditado';
import {
  CANALES_PAGO,
  DESTINOS_RECURSOS,
  ORIGENES_RECURSOS,
  TIPOS_CREDITO,
  nombreCatalogo,
} from '../lib/catalogosPld';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

const CAMPOS_ACREDITADO = [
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
  ['creditoSolicitado', 'Crédito solicitado', formatearCreditoSolicitado],
  ['historialCrediticio', 'Historial crediticio', formatearHistorialCrediticio],
  ['telefono', 'Teléfono'],
  ['email', 'Email'],
  ['fechaAlta', 'Fecha de alta'],
  ['estatus', 'Estatus'],
  ['nivelRiesgo', 'Nivel de riesgo'],
  ['tieneHistorial', 'Tiene historial'],
  ['origenRecursos', 'Origen de recursos'],
  ['destinoRecursos', 'Destino de recursos'],
];

function formatearDomicilio(d) {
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

function formatearMonto(monto) {
  return typeof monto === 'number' ? formatoMoneda.format(monto) : monto;
}

function formatearCreditoSolicitado(c) {
  if (!c) return null;
  return [
    `Referencia: ${c.referencia}`,
    `Monto: ${formatearMonto(c.monto)}`,
    `Tipo de crédito: ${nombreCatalogo(TIPOS_CREDITO, c.tipoCreditoId)}`,
    `Origen de recursos: ${nombreCatalogo(ORIGENES_RECURSOS, c.origenRecursosId)}`,
    `Destino de recursos: ${nombreCatalogo(DESTINOS_RECURSOS, c.destinoRecursosId)}`,
    `Canal de pago: ${nombreCatalogo(CANALES_PAGO, c.canalPagoId)}`,
  ].join('\n');
}

function formatearHistorialCrediticio(historial) {
  if (!historial || historial.length === 0) return null;
  return historial
    .map(
      (h) =>
        `• ${h.referencia} — ${formatearMonto(h.monto)}, ${nombreCatalogo(TIPOS_CREDITO, h.tipoCreditoId)}, ` +
        `otorgado ${h.fechaOtorgamiento}, ${h.estatus}`,
    )
    .join('\n');
}

function valorMostrable(valor) {
  if (valor === null || valor === undefined || valor === '') return '—';
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  return valor;
}

export default function Home() {
  const [email, setEmail] = useState('admin@acreditados-service.local');
  const [password, setPassword] = useState('Admin123!');
  const [token, setToken] = useState(null);
  const [acreditados, setAcreditados] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [expandidoId, setExpandidoId] = useState(null);
  // null = solo listado; { acreditado: null } = alta; { acreditado } = edición.
  const [formulario, setFormulario] = useState(null);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) throw new Error('Credenciales inválidas');
      const data = await res.json();
      setToken(data.accessToken);
      await cargarAcreditados(data.accessToken);
    } catch (err) {
      setError(err.message || 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  }

  async function cargarAcreditados(accessToken) {
    const res = await fetch(`${API_URL}/acreditados`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) throw new Error('No se pudieron cargar los acreditados');
    const data = await res.json();
    setAcreditados(data);
  }

  function handleLogout() {
    setToken(null);
    setAcreditados([]);
    setExpandidoId(null);
    setFormulario(null);
  }

  async function handleGuardado() {
    setFormulario(null);
    await cargarAcreditados(token);
  }

  async function handleEliminar(s) {
    const relacionadas = s.personasRelacionadas?.length ?? 0;
    const nombre = [s.nombre, s.apellidoPaterno, s.apellidoMaterno].filter(Boolean).join(' ');
    const aviso = relacionadas > 0 ? `\n\nTambién se eliminarán sus ${relacionadas} personas relacionadas.` : '';
    if (!window.confirm(`¿Eliminar a ${nombre} (${s.id})?${aviso}`)) return;
    setError('');
    try {
      const res = await fetch(`${API_URL}/acreditados/${s.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('No se pudo eliminar el acreditado');
      if (formulario?.acreditado?.id === s.id) setFormulario(null);
      await cargarAcreditados(token);
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleDetalle(id) {
    setExpandidoId((actual) => (actual === id ? null : id));
  }

  return (
    <main style={{ fontFamily: 'sans-serif', padding: 24, maxWidth: 1100, margin: '0 auto' }}>
      <h1>acreditados-service — visor de acreditados</h1>

      {!token ? (
        <form onSubmit={handleLogin} style={{ display: 'flex', gap: 8, alignItems: 'end', marginTop: 16 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12 }}>Email</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} style={{ padding: 6 }} />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12 }}>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{ padding: 6 }}
            />
          </div>
          <button type="submit" disabled={loading} style={{ padding: '6px 16px' }}>
            {loading ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      ) : (
        <div style={{ margin: '16px 0', display: 'flex', gap: 8 }}>
          <button
            onClick={() => setFormulario({ acreditado: null })}
            disabled={!!formulario}
            style={{ padding: '6px 16px' }}
          >
            Nuevo acreditado
          </button>
          <button onClick={handleLogout} style={{ padding: '6px 16px' }}>
            Cerrar sesión
          </button>
        </div>
      )}

      {error && <p style={{ color: 'crimson' }}>{error}</p>}

      {token && formulario && (
        <FormularioAcreditado
          // key: al cambiar de acreditado se reinicia el estado del formulario
          key={formulario.acreditado?.id ?? 'alta'}
          apiUrl={API_URL}
          token={token}
          acreditado={formulario.acreditado}
          onGuardado={handleGuardado}
          onCancelar={() => setFormulario(null)}
        />
      )}

      {token && (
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
                          <table cellPadding="4">
                            <tbody>
                              {CAMPOS_ACREDITADO.map(([campo, etiqueta, formatear]) => (
                                <tr key={campo}>
                                  <td style={{ fontWeight: 'bold', verticalAlign: 'top' }}>{etiqueta}</td>
                                  <td style={{ whiteSpace: 'pre-wrap' }}>
                                    {valorMostrable(formatear ? formatear(s[campo]) : s[campo])}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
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
      )}
    </main>
  );
}
