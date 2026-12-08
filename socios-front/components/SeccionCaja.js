import React, { useEffect, useMemo, useState } from 'react';
import FormularioMovimiento from './FormularioMovimiento';

// Caja de la SOFOM: registra movimientos de un acreditado y los manda a la Matriz PLD con la conexión guardada.

const nombreAcreditado = (a) => [a.nombre, a.apellidoPaterno, a.apellidoMaterno].filter(Boolean).join(' ');

const normalizar = (valor) =>
  String(valor ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase();

export default function SeccionCaja({ apiUrl, token, onIrAConexion }) {
  const [acreditados, setAcreditados] = useState([]);
  const [conexion, setConexion] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [seleccionadoId, setSeleccionadoId] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    const headers = { Authorization: `Bearer ${token}` };
    (async () => {
      try {
        const [resAcreditados, resConexion] = await Promise.all([
          fetch(`${apiUrl}/acreditados`, { headers }),
          fetch(`${apiUrl}/conexion-pld`, { headers }),
        ]);
        if (!resAcreditados.ok) throw new Error('No se pudieron cargar los acreditados');
        const registros = await resAcreditados.json();
        const datosConexion = resConexion.ok ? await resConexion.json() : null;
        if (!vigente) return;
        setAcreditados(registros);
        setConexion(datosConexion);
      } catch (err) {
        if (vigente) setError(err.message);
      } finally {
        if (vigente) setCargando(false);
      }
    })();
    return () => {
      vigente = false;
    };
  }, [apiUrl, token]);

  const filtrados = useMemo(() => {
    const termino = normalizar(busqueda.trim());
    if (!termino) return acreditados;
    return acreditados.filter((a) => [a.id, a.rfc, nombreAcreditado(a)].some((v) => normalizar(v).includes(termino)));
  }, [acreditados, busqueda]);

  const seleccionado = acreditados.find((a) => a.id === seleccionadoId) || null;

  if (cargando) return <p className="form-note">Cargando caja…</p>;

  return (
    <div className="surface-form">
      <h2>Caja</h2>
      <p className="form-note">
        Elige al acreditado y registra su movimiento; la Matriz PLD lo evalúa con las alertas activas de la SOFOM.
      </p>
      {error && (
        <p className="notice notice--error" role="alert">
          {error}
        </p>
      )}
      {conexion && !conexion.configurada ? (
        <p className="notice notice--warning">
          No hay conexión con la SOFOM.{' '}
          <button className="button button--quiet" type="button" onClick={onIrAConexion}>
            Captura las credenciales
          </button>
        </p>
      ) : (
        conexion && <p className="form-note">SOFOM conectada: {conexion.tenantId}</p>
      )}

      <label className="field">
        <span>Buscar acreditado (referencia, RFC o nombre)</span>
        <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      </label>
      <label className="field">
        <span>Acreditado</span>
        <select value={seleccionadoId} onChange={(e) => setSeleccionadoId(e.target.value)}>
          <option value="">Selecciona un acreditado ({filtrados.length})</option>
          {filtrados.map((a) => (
            <option key={a.id} value={a.id}>
              {a.id} · {nombreAcreditado(a)}
            </option>
          ))}
        </select>
      </label>

      {seleccionado && (
        <FormularioMovimiento
          key={seleccionado.id}
          apiUrl={apiUrl}
          token={token}
          acreditado={seleccionado}
          onCerrar={() => setSeleccionadoId('')}
        />
      )}
    </div>
  );
}
