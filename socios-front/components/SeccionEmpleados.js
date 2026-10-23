import React, { useEffect, useState } from 'react';
import FormularioEmpleado from './FormularioEmpleado';
import { TablaDetalle, formatearDomicilio, valorMostrable } from '../lib/formato';

const CAMPOS_EMPLEADO = [
  ['numeroEmpleado', 'Número de empleado'],
  ['nombre', 'Nombre completo'],
  ['curp', 'CURP'],
  ['rfc', 'RFC'],
  ['puesto', 'Puesto'],
  ['area', 'Área'],
  ['sucursal', 'Sucursal'],
  ['fechaIngreso', 'Fecha de ingreso'],
  ['email', 'Email'],
  ['telefono', 'Teléfono'],
  ['activo', 'Activo'],
  ['domicilio', 'Domicilio', formatearDomicilio],
  ['usuarioId', 'Cuenta de acceso', (id) => (id ? 'Sí' : 'No')],
];

/** `puedeEditar`: solo ADMIN da de alta, edita y elimina; ANALISTA solo consulta. */
export default function SeccionEmpleados({ apiUrl, token, puedeEditar }) {
  const [empleados, setEmpleados] = useState([]);
  const [error, setError] = useState('');
  const [expandidoId, setExpandidoId] = useState(null);
  // null = solo listado; { empleado: null } = alta; { empleado } = edición.
  const [formulario, setFormulario] = useState(null);

  async function cargarEmpleados() {
    const res = await fetch(`${apiUrl}/empleados`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 403) throw new Error('Tu rol no tiene acceso a los empleados.');
    if (!res.ok) throw new Error('No se pudieron cargar los empleados');
    setEmpleados(await res.json());
  }

  useEffect(() => {
    cargarEmpleados().catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function handleGuardado() {
    setFormulario(null);
    await cargarEmpleados();
  }

  async function handleEliminar(e) {
    if (!window.confirm(`¿Eliminar al empleado ${e.nombre} (${e.numeroEmpleado})?`)) return;
    setError('');
    try {
      const res = await fetch(`${apiUrl}/empleados/${e.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('No se pudo eliminar el empleado');
      if (formulario?.empleado?.id === e.id) setFormulario(null);
      await cargarEmpleados();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      {puedeEditar && (
        <div style={{ margin: '16px 0', display: 'flex', gap: 8 }}>
          <button
            onClick={() => setFormulario({ empleado: null })}
            disabled={!!formulario}
            style={{ padding: '6px 16px' }}
          >
            Nuevo empleado
          </button>
        </div>
      )}

      {error && <p style={{ color: 'crimson' }}>{error}</p>}

      {formulario && (
        <FormularioEmpleado
          key={formulario.empleado?.id ?? 'alta'}
          apiUrl={apiUrl}
          token={token}
          empleado={formulario.empleado}
          onGuardado={handleGuardado}
          onCancelar={() => setFormulario(null)}
        />
      )}

      <table border="1" cellPadding="6" style={{ borderCollapse: 'collapse', marginTop: 16, width: '100%' }}>
        <thead>
          <tr>
            <th>Número</th>
            <th>Nombre</th>
            <th>RFC</th>
            <th>CURP</th>
            <th>Puesto</th>
            <th>Área</th>
            <th>Sucursal</th>
            <th>Activo</th>
            <th>Cuenta</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {empleados.map((e) => (
            <React.Fragment key={e.id}>
              <tr>
                <td>{e.numeroEmpleado}</td>
                <td>{e.nombre}</td>
                <td>{valorMostrable(e.rfc)}</td>
                <td>{valorMostrable(e.curp)}</td>
                <td>{valorMostrable(e.puesto)}</td>
                <td>{valorMostrable(e.area)}</td>
                <td>{valorMostrable(e.sucursal)}</td>
                <td>{e.activo ? 'Sí' : 'No'}</td>
                <td>{e.usuarioId ? 'Sí' : 'No'}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button
                    onClick={() => setExpandidoId((actual) => (actual === e.id ? null : e.id))}
                    style={{ padding: '2px 10px' }}
                  >
                    {expandidoId === e.id ? 'Ocultar' : 'Ver detalle'}
                  </button>
                  {puedeEditar && (
                    <>
                      {' '}
                      <button
                        onClick={() => {
                          setFormulario({ empleado: e });
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        style={{ padding: '2px 10px' }}
                      >
                        Editar
                      </button>{' '}
                      <button onClick={() => handleEliminar(e)} style={{ padding: '2px 10px', color: 'crimson' }}>
                        Eliminar
                      </button>
                    </>
                  )}
                </td>
              </tr>

              {expandidoId === e.id && (
                <tr>
                  <td colSpan={10} style={{ background: '#fafafa', padding: 12 }}>
                    <h3 style={{ marginTop: 0 }}>Datos completos del empleado</h3>
                    <TablaDetalle campos={CAMPOS_EMPLEADO} registro={e} />
                  </td>
                </tr>
              )}
            </React.Fragment>
          ))}
          {empleados.length === 0 && !error && (
            <tr>
              <td colSpan={10}>No hay empleados registrados.</td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}
