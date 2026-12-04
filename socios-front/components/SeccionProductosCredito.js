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
    <section className="module-section">
      {puedeEditar && (
        <div className="module-toolbar">
          <button className="button button--primary" type="button" onClick={() => abrir(null)} disabled={!!formulario}>
            Nuevo producto de crédito
          </button>
        </div>
      )}

      {error && <p className="notice notice--error" role="alert">{error}</p>}

      {formulario && (
        <form onSubmit={guardar} className="surface-form">
          <h2>
            {formulario.producto ? `Editar producto ${formulario.producto.id}` : 'Nuevo producto de crédito'}
          </h2>
          <div className="form-grid form-grid--two">
            <label className="field field--wide">
              <span>Descripción</span>
              <input
                required
                maxLength={150}
                value={f.descripcion}
                onChange={(e) => setF({ ...f, descripcion: e.target.value.toUpperCase() })}
              />
            </label>
            {CAMPOS_NUMERICOS.map(([campo, etiqueta, obligatorio]) => (
              <label className="field" key={campo}>
                <span>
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
                />
              </label>
            ))}
            <label className="field field--checkbox">
              <input type="checkbox" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} />{' '}
              Activo
            </label>
          </div>
          <div className="form-actions">
            <button className="button button--primary" type="submit" disabled={guardando}>
              {guardando ? 'Guardando...' : 'Guardar'}
            </button>
            <button className="button button--secondary" type="button" onClick={() => setFormulario(null)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      <div className="table-scroll">
      <table className="data-table">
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
                  <button className="text-action" type="button" onClick={() => abrir(p)} disabled={!!formulario}>
                    Editar
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </section>
  );
}
