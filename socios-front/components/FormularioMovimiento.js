import React, { useState } from 'react';
import { formatearMonto } from '../lib/formato';

// Movimiento de caja que se manda a la Matriz PLD: las alertas las genera la Matriz según las reglas activas de la
// SOFOM. Mismos campos que valida la API (registrar-movimiento.dto.ts).
const TIPOS_MOVIMIENTO = ['ABONO A CRÉDITO', 'GARANTÍA LÍQUIDA', 'PAGO DE COMISIÓN', 'DEPÓSITO'];
const PATRON_RFC = '[A-ZÑ&]{3,4}\\d{6}[A-Z\\d]{0,3}';

const vacio = (v) => v === null || v === undefined || String(v).trim() === '';

function mensajeDeError(data, porDefecto) {
  const m = data?.message;
  if (Array.isArray(m)) return m.join('\n');
  // La caja devuelve los errores de la Matriz como { origen, detalle }; detalle trae su ProblemDetail.
  const detalle = data?.detalle;
  const deLaMatriz = typeof detalle === 'string' ? detalle : detalle?.detail || detalle?.title;
  if (deLaMatriz) return `Matriz PLD: ${deLaMatriz}`;
  return m || porDefecto;
}

function Campo({ etiqueta, obligatorio, children }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', fontSize: 12, gap: 2 }}>
      <span>
        {etiqueta}
        {obligatorio && <span style={{ color: 'crimson' }}> *</span>}
      </span>
      {children}
    </label>
  );
}

const estiloInput = { padding: 6, fontSize: 14 };
const estiloGrid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 };
const estiloNota = { fontSize: 12, marginTop: 0, color: '#555' };

const INICIAL = {
  tipoMovimiento: TIPOS_MOVIMIENTO[0],
  importe: '',
  moneda: 'MXN',
  formaPago: 'E',
  fecha: '',
  sucursal: '',
  pais: '',
  pagadorNombre: '',
  pagadorRfc: '',
};

/** Solo lo capturado: los opcionales vacíos no viajan. */
function aPayload(acreditadoId, f) {
  const p = {
    acreditadoId,
    tipoMovimiento: f.tipoMovimiento,
    importe: Number(f.importe),
    moneda: f.moneda,
    formaPago: f.formaPago,
  };
  for (const c of ['fecha', 'sucursal', 'pais', 'pagadorNombre', 'pagadorRfc']) {
    if (!vacio(f[c])) p[c] = String(f[c]).trim();
  }
  return p;
}

function nombreDe(a) {
  return [a.nombre, a.apellidoPaterno, a.apellidoMaterno].filter(Boolean).join(' ');
}

export default function FormularioMovimiento({ apiUrl, token, acreditado, onCerrar }) {
  const [f, setF] = useState(INICIAL);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState(null);

  const set = (campo, mayusculas) => (e) => {
    const valor = mayusculas ? e.target.value.toUpperCase() : e.target.value;
    setF((prev) => ({ ...prev, [campo]: valor }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setResultado(null);
    setEnviando(true);
    try {
      const res = await fetch(`${apiUrl}/caja/movimientos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(aPayload(acreditado.id, f)),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 403) throw new Error('Solo un usuario ADMIN puede registrar movimientos de caja.');
      if (!res.ok) throw new Error(mensajeDeError(data, 'No se pudo registrar el movimiento'));
      setResultado(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  const evaluacion = resultado?.evaluacion;

  return (
    <form
      onSubmit={handleSubmit}
      style={{ border: '1px solid #ccc', borderRadius: 4, padding: 16, marginTop: 16, background: '#fafafa' }}
    >
      <h2 style={{ marginTop: 0 }}>Crear alerta · {nombreDe(acreditado)}</h2>
      <p style={estiloNota}>
        Registra un movimiento de caja y lo manda a la Matriz PLD. Las alertas las genera la Matriz según las reglas
        activas de cada SOFOM; si ninguna regla aplica, el movimiento queda registrado sin alerta.{' '}
        <span style={{ color: 'crimson' }}>*</span> Obligatorio.
      </p>

      <h3>Movimiento</h3>
      <div style={estiloGrid}>
        <Campo etiqueta="Tipo de movimiento" obligatorio>
          <select value={f.tipoMovimiento} onChange={set('tipoMovimiento')} style={estiloInput}>
            {TIPOS_MOVIMIENTO.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Importe" obligatorio>
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={f.importe}
            onChange={set('importe')}
            style={estiloInput}
            required
          />
        </Campo>
        <Campo etiqueta="Moneda" obligatorio>
          <select value={f.moneda} onChange={set('moneda')} style={estiloInput}>
            <option value="MXN">MXN</option>
            <option value="USD">USD</option>
          </select>
        </Campo>
        <Campo etiqueta="Forma de pago" obligatorio>
          <select value={f.formaPago} onChange={set('formaPago')} style={estiloInput}>
            <option value="E">Efectivo (E)</option>
            <option value="T">Transferencia (T)</option>
            <option value="*">Otra (*)</option>
          </select>
        </Campo>
        <Campo etiqueta="Fecha (por omisión hoy)">
          <input type="date" value={f.fecha} onChange={set('fecha')} style={estiloInput} />
        </Campo>
        <Campo etiqueta="Sucursal">
          <input value={f.sucursal} onChange={set('sucursal', true)} maxLength={50} style={estiloInput} />
        </Campo>
        <Campo etiqueta="País de la operación (código ISO)">
          <input
            value={f.pais}
            onChange={set('pais', true)}
            maxLength={50}
            placeholder="p. ej. BHS, CUB"
            style={estiloInput}
          />
        </Campo>
      </div>

      <h3>Quién paga (si no es el titular)</h3>
      <p style={estiloNota}>
        Si paga alguien que no es el titular ni un tercero declarado en su perfil, la Matriz genera la alerta de tercero
        no declarado (regla 19).
      </p>
      <div style={estiloGrid}>
        <Campo etiqueta="Nombre de quien paga">
          <input value={f.pagadorNombre} onChange={set('pagadorNombre', true)} maxLength={200} style={estiloInput} />
        </Campo>
        <Campo etiqueta="RFC de quien paga">
          <input
            value={f.pagadorRfc}
            onChange={set('pagadorRfc', true)}
            maxLength={13}
            pattern={PATRON_RFC}
            title="RFC con o sin homoclave, ej. TEPP800101AB2"
            style={estiloInput}
          />
        </Campo>
      </div>

      {error && <p style={{ color: 'crimson', whiteSpace: 'pre-wrap' }}>{error}</p>}

      {evaluacion && (
        <div style={{ marginTop: 16 }} role="status">
          <h3>
            Resultado del movimiento {resultado.folioOperacion} ({formatearMonto(Number(f.importe))}{' '}
            {f.moneda === 'MXN' ? '' : f.moneda})
          </h3>
          {evaluacion.requiereAutorizacion && (
            <p style={{ color: '#b45309' }}>La operación queda en espera de autorización.</p>
          )}
          {evaluacion.alertas.length === 0 ? (
            <p>La Matriz PLD no generó alertas con este movimiento.</p>
          ) : (
            <table border="1" cellPadding="6" style={{ borderCollapse: 'collapse', width: '100%' }}>
              <thead>
                <tr>
                  <th>Folio de alerta</th>
                  <th>Alerta generada</th>
                </tr>
              </thead>
              <tbody>
                {evaluacion.alertas.map((a, i) => (
                  <tr key={`${a.folio}-${i}`}>
                    <td>{a.folio}</td>
                    <td>{a.descripcion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {evaluacion.advertencias?.length > 0 && (
            <>
              <h4>Avisos de la Matriz</h4>
              <ul style={{ fontSize: 12, color: '#555' }}>
                {evaluacion.advertencias.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </>
          )}
          {resultado.replicas?.some((r) => !r.ok) && (
            <p style={{ color: 'crimson', fontSize: 12 }}>
              No se pudo replicar a:{' '}
              {resultado.replicas
                .filter((r) => !r.ok)
                .map((r) => r.tenantId)
                .join(', ')}
            </p>
          )}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <button type="submit" disabled={enviando} style={{ padding: '6px 16px' }}>
          {enviando ? 'Enviando...' : resultado ? 'Registrar otro movimiento' : 'Registrar movimiento'}
        </button>
        <button type="button" onClick={onCerrar} disabled={enviando} style={{ padding: '6px 16px' }}>
          Cerrar
        </button>
      </div>
    </form>
  );
}
