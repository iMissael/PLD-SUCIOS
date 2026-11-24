import React, { useState } from 'react';
import { useProductosCredito } from '../lib/productosCredito';
import { formatearMonto } from '../lib/formato';

const VACIO = {
  descripcion: '',
  tasaInteresNormalMinima: '',
  tasaInteresNormalMaxima: '',
  tasaInteresMoratorioMinima: '',
  tasaInteresMoratorioMaxima: '',
  importeMinimo: '',
  importeMaximo: '',
  activo: true,
};

const CAMPOS_NUMERICOS = [
  ['tasaInteresNormalMinima', 'Tasa interés normal mínima %', true],
  ['tasaInteresNormalMaxima', 'Tasa interés normal máxima %', true],
  ['tasaInteresMoratorioMinima', 'Tasa interés moratorio mínima %', true],
  ['tasaInteresMoratorioMaxima', 'Tasa interés moratorio máxima %', true],
  ['importeMinimo', 'Importe mínimo', false],
  ['importeMaximo', 'Importe máximo', false],
];

const porcentaje = (v) => `${Number(v).toFixed(2)} %`;

function aFormulario(producto) {
  if (!producto) return VACIO;
  const f = { ...VACIO, descripcion: producto.descripcion, activo: producto.activo };
  CAMPOS_NUMERICOS.forEach(([campo]) => {
    f[campo] = producto[campo] ?? '';
  });
  return f;
}

/**
 * Catálogo de productos de crédito (módulo ejecutivo). Su clave es el tipo de crédito de los
 * acreditados; la Matriz PLD lo consulta para asignarle un nivel de riesgo.
 * `puedeEditar`: solo ADMIN da de alta y edita.
 */
export default function SeccionProductosCredito({ apiUrl, token, puedeEditar }) {
  const [recargar, setRecargar] = useState(0);
  const productos = useProductosCredito(apiUrl, token, recargar);
  // null = solo listado; { producto: null } = alta; { producto } = edición.
  const [formulario, setFormulario] = useState(null);
  const [f, setF] = useState(VACIO);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  function abrir(producto) {
    setError('');
    setFormulario({ producto });
    setF(aFormulario(producto));
  }

  async function guardar(e) {
    e.preventDefault();
    setError('');
    setGuardando(true);
    const cuerpo = { descripcion: f.descripcion, activo: f.activo };
    CAMPOS_NUMERICOS.forEach(([campo, obligatorio]) => {
      if (f[campo] !== '' || obligatorio) cuerpo[campo] = Number(f[campo]);
    });
    const id = formulario.producto?.id;
    try {
      const res = await fetch(`${apiUrl}/productos-credito${id ? `/${id}` : ''}`, {
        method: id ? 'PATCH' : 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpo),
      });
      if (!res.ok) {
        const detalle = await res.json().catch(() => ({}));
        const mensaje = Array.isArray(detalle.message) ? detalle.message.join(', ') : detalle.message;
        throw new Error(mensaje || 'No se pudo guardar el producto');
      }
      setFormulario(null);
      setRecargar((n) => n + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section>
      {puedeEditar && (
        <div style={{ margin: '16px 0' }}>
          <button onClick={() => abrir(null)} disabled={!!formulario} style={{ padding: '6px 16px' }}>
            Nuevo producto de crédito
          </button>
        </div>
      )}

      {error && <p style={{ color: 'crimson' }}>{error}</p>}

      {formulario && (
        <form onSubmit={guardar} style={{ border: '1px solid #ccc', padding: 12, margin: '12px 0' }}>
          <h3 style={{ marginTop: 0 }}>
            {formulario.producto ? `Editar producto ${formulario.producto.id}` : 'Nuevo producto de crédito'}
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
            <label style={{ gridColumn: '1 / -1' }}>
              <span style={{ display: 'block', fontSize: 12 }}>Descripción</span>
              <input
                required
                maxLength={150}
                value={f.descripcion}
                onChange={(e) => setF({ ...f, descripcion: e.target.value.toUpperCase() })}
                style={{ padding: 6, width: '100%' }}
              />
            </label>
            {CAMPOS_NUMERICOS.map(([campo, etiqueta, obligatorio]) => (
              <label key={campo}>
                <span style={{ display: 'block', fontSize: 12 }}>
                  {etiqueta}
                  {obligatorio ? '' : ' (opcional)'}
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required={obligatorio}
                  value={f[campo]}
                  onChange={(e) => setF({ ...f, [campo]: e.target.value })}
                  style={{ padding: 6, width: '100%' }}
                />
              </label>
            ))}
            <label>
              <input type="checkbox" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} />{' '}
              Activo
            </label>
          </div>
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            <button type="submit" disabled={guardando} style={{ padding: '6px 16px' }}>
              {guardando ? 'Guardando...' : 'Guardar'}
            </button>
            <button type="button" onClick={() => setFormulario(null)} style={{ padding: '6px 16px' }}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      <table border="1" cellPadding="6" style={{ borderCollapse: 'collapse', marginTop: 16, width: '100%' }}>
        <thead>
          <tr>
            <th>Clave</th>
            <th>Descripción</th>
            <th>Tasa interés normal</th>
            <th>Tasa interés moratorio</th>
            <th>Importes</th>
            <th>Estatus</th>
            {puedeEditar && <th></th>}
          </tr>
        </thead>
        <tbody>
          {productos.map((p) => (
            <tr key={p.id}>
              <td>{p.id}</td>
              <td>{p.descripcion}</td>
              <td>{`${porcentaje(p.tasaInteresNormalMinima)} - ${porcentaje(p.tasaInteresNormalMaxima)}`}</td>
              <td>{`${porcentaje(p.tasaInteresMoratorioMinima)} - ${porcentaje(p.tasaInteresMoratorioMaxima)}`}</td>
              <td>
                {p.importeMinimo != null || p.importeMaximo != null
                  ? `${formatearMonto(p.importeMinimo ?? 0)} - ${p.importeMaximo != null ? formatearMonto(p.importeMaximo) : 'sin límite'}`
                  : '—'}
              </td>
              <td>{p.activo ? 'Activo' : 'Inactivo'}</td>
              {puedeEditar && (
                <td>
                  <button onClick={() => abrir(p)} disabled={!!formulario} style={{ padding: '2px 10px' }}>
                    Editar
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
