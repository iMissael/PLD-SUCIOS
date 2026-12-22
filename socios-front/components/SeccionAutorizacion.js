import React, { useEffect, useState } from 'react';

// Decisión de caja sobre un movimiento que la Matriz PLD dejó en espera de autorización. Se manda con
// POST /caja/movimientos/:folio/autorizacion (registrar-autorizacion.dto.ts), que la reenvía a la Matriz.

const estiloInput = { padding: 6, fontSize: 14 };
const estiloGrid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 };

const DECISIONES = {
  // Quien autoriza la aprueba.
  AUTORIZADO: { boton: 'Autorizar operación', hecho: 'autorizada', pideAutorizante: true },
  // Quien autoriza la niega: la Matriz rechaza sus alertas de autorización y cancela el movimiento.
  RECHAZADO: { boton: 'Rechazar operación', hecho: 'rechazada', pideAutorizante: true },
  // Se retira antes de que alguien decida (el cliente desiste, error de captura): no pide autorizante.
  CANCELADO: { boton: 'Cancelar operación', hecho: 'cancelada', pideAutorizante: false },
};

function mensajeDeError(data, porDefecto) {
  const m = data?.message;
  if (Array.isArray(m)) return m.join('\n');
  const detalle = data?.detalle;
  const deLaMatriz = typeof detalle === 'string' ? detalle : detalle?.detail || detalle?.title;
  if (deLaMatriz) return `Matriz PLD: ${deLaMatriz}`;
  return m || porDefecto;
}

/** Hora local sin zona (2026-12-22T13:50:00): la Matriz recibe LocalDateTime en hora de México. */
function ahoraLocal() {
  const d = new Date();
  const dos = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`;
}

const etiquetaEmpleado = (e) => `${e.numeroEmpleado} · ${e.nombre}${e.puesto ? ` (${e.puesto})` : ''}`;
const conPuesto = (lista, patron) => lista.find((e) => patron.test(e.puesto ?? ''));

export default function SeccionAutorizacion({ apiUrl, token, folioOperacion }) {
  const [empleados, setEmpleados] = useState([]);
  const [solicitanteId, setSolicitanteId] = useState('');
  const [autorizanteId, setAutorizanteId] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [decision, setDecision] = useState(null);

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const res = await fetch(`${apiUrl}/empleados`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(mensajeDeError(data, 'No se pudieron cargar los empleados'));
        const activos = (Array.isArray(data) ? data : []).filter((e) => e.activo);
        if (!vigente) return;
        setEmpleados(activos);
        // Por omisión pide la cajera y autoriza el gerente, como en la sucursal.
        const solicitante = conPuesto(activos, /caj/i) ?? activos[0];
        const autorizante =
          conPuesto(activos, /gerente/i) ?? activos.find((e) => e.id !== solicitante?.id) ?? solicitante;
        setSolicitanteId(solicitante?.id ?? '');
        setAutorizanteId(autorizante?.id ?? '');
      } catch (err) {
        if (vigente) setError(err.message);
      }
    })();
    return () => {
      vigente = false;
    };
  }, [apiUrl, token]);

  async function decidir(estatus) {
    setError('');
    if (!solicitanteId) {
      setError('Elige quién solicita la autorización.');
      return;
    }
    const { pideAutorizante } = DECISIONES[estatus];
    if (pideAutorizante && !autorizanteId) {
      setError(`Elige quién autoriza para ${estatus === 'RECHAZADO' ? 'rechazar' : 'autorizar'} la operación.`);
      return;
    }
    const cuerpo = { estatus, solicitanteId };
    if (pideAutorizante) {
      cuerpo.autorizanteId = autorizanteId;
      cuerpo.fechaAutorizacion = ahoraLocal();
    }
    setEnviando(true);
    try {
      const res = await fetch(`${apiUrl}/caja/movimientos/${encodeURIComponent(folioOperacion)}/autorizacion`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(cuerpo),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 403) throw new Error('Solo un usuario ADMIN puede registrar autorizaciones de caja.');
      if (!res.ok) throw new Error(mensajeDeError(data, 'No se pudo registrar la decisión'));
      setDecision({ estatus, folioAlerta: data?.folioAlerta });
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  if (decision) {
    return (
      <p className="notice" role="status">
        Operación {folioOperacion} {DECISIONES[decision.estatus].hecho} en la Matriz PLD
        {decision.folioAlerta ? ` (alerta de autorización ${decision.folioAlerta})` : ''}.
      </p>
    );
  }

  return (
    <div className="notice notice--warning" style={{ display: 'grid', gap: 12 }}>
      <span>La operación queda en espera de autorización.</span>
      <div style={estiloGrid}>
        <label className="field">
          <span>Solicita</span>
          <select value={solicitanteId} onChange={(e) => setSolicitanteId(e.target.value)} style={estiloInput}>
            <option value="">Seleccione un empleado</option>
            {empleados.map((e) => (
              <option key={e.id} value={e.id}>
                {etiquetaEmpleado(e)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Autoriza</span>
          <select value={autorizanteId} onChange={(e) => setAutorizanteId(e.target.value)} style={estiloInput}>
            <option value="">Seleccione un empleado</option>
            {empleados.map((e) => (
              <option key={e.id} value={e.id}>
                {etiquetaEmpleado(e)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <p style={{ color: 'crimson', whiteSpace: 'pre-wrap', margin: 0 }}>{error}</p>}
      <div className="form-actions" style={{ marginTop: 0 }}>
        {['AUTORIZADO', 'RECHAZADO', 'CANCELADO'].map((estatus) => (
          <button
            key={estatus}
            className={`button ${estatus === 'AUTORIZADO' ? 'button--primary' : 'button--secondary'}`}
            type="button"
            onClick={() => decidir(estatus)}
            disabled={enviando}
          >
            {DECISIONES[estatus].boton}
          </button>
        ))}
      </div>
      <p className="form-note" style={{ margin: 0 }}>
        Rechazar: quien autoriza niega la operación. Cancelar: se retira antes de que alguien decida, sin autorizante.
        En los dos casos la Matriz cancela el movimiento.
      </p>
    </div>
  );
}
