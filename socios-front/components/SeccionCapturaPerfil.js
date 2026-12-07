import React, { useEffect, useMemo, useState } from 'react';
import SeccionPerfilTransaccional, { perfilAFormulario, perfilAPayload } from './SeccionPerfilTransaccional';
import { TablaDetalle } from '../lib/formato';

// Captura de clientes: el perfil transaccional de un acreditado ya registrado. La Matriz PLD lee este perfil del
// servicio para evaluar los movimientos de caja y mostrarlo en su historial de perfil transaccional.

const nombreAcreditado = (a) => [a.nombre, a.apellidoPaterno, a.apellidoMaterno].filter(Boolean).join(' ');

const normalizar = (valor) =>
  String(valor ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase();

const CAMPOS_CLIENTE = [
  ['nombreCompleto', 'Cliente'],
  ['id', 'No. cliente'],
  ['rfc', 'RFC'],
  ['curp', 'CURP'],
  ['tipoPersona', 'Persona'],
  ['fechaAlta', 'Fecha de alta'],
  ['nivelRiesgo', 'Nivel de riesgo'],
  ['estatus', 'Estatus'],
];

export default function SeccionCapturaPerfil({ apiUrl, token }) {
  const [acreditados, setAcreditados] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [seleccionadoId, setSeleccionadoId] = useState('');
  const [perfil, setPerfil] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const res = await fetch(`${apiUrl}/acreditados`, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error('No se pudieron cargar los acreditados');
        const registros = await res.json();
        if (vigente) setAcreditados(registros);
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

  function elegir(id) {
    setSeleccionadoId(id);
    setError('');
    setAviso('');
    const acreditado = acreditados.find((a) => a.id === id);
    setPerfil(acreditado ? perfilAFormulario(acreditado.perfilTransaccional) : null);
  }

  async function guardar() {
    setError('');
    setAviso('');
    const payload = perfilAPayload(perfil);
    if (!payload) {
      setError('Agrega al menos una línea al perfil antes de guardar.');
      return;
    }
    setGuardando(true);
    try {
      const res = await fetch(`${apiUrl}/acreditados/${encodeURIComponent(seleccionado.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ perfilTransaccional: payload }),
      });
      if (!res.ok) {
        const cuerpo = await res.json().catch(() => ({}));
        const mensaje = Array.isArray(cuerpo.message) ? cuerpo.message.join('. ') : cuerpo.message;
        throw new Error(mensaje || 'No se pudo guardar el perfil transaccional');
      }
      const actualizado = await res.json();
      setAcreditados((prev) => prev.map((a) => (a.id === actualizado.id ? actualizado : a)));
      setPerfil(perfilAFormulario(actualizado.perfilTransaccional));
      setAviso('Perfil transaccional guardado.');
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) return <p className="form-note">Cargando acreditados…</p>;

  return (
    <div className="registry-layout registry-layout--perfil">
      <section className="record-panel">
        <div className="record-panel__heading">
          <p className="section-label">Captura de clientes</p>
          <h2>{seleccionado ? nombreAcreditado(seleccionado) : 'Selecciona un cliente'}</h2>
        </div>
        <div className="record-panel__section">
          <label className="field">
            <span>Referencia / No. cliente / Cliente</span>
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por clave, RFC o nombre"
            />
          </label>
          <label className="field">
            <span>Cliente registrado</span>
            <select value={seleccionadoId} onChange={(e) => elegir(e.target.value)}>
              <option value="">Selecciona un cliente ({filtrados.length})</option>
              {filtrados.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.id} · {nombreAcreditado(a)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {seleccionado && (
          <TablaDetalle
            campos={CAMPOS_CLIENTE}
            registro={{ ...seleccionado, nombreCompleto: nombreAcreditado(seleccionado) }}
          />
        )}
      </section>

      <section className="surface-form" style={{ margin: 0 }}>
        {/* Con cliente elegido el encabezado lo pone la sección del perfil. */}
        {!seleccionado && <h2>Perfil transaccional</h2>}
        {error && (
          <p className="notice notice--error" role="alert">
            {error}
          </p>
        )}
        {aviso && (
          <p className="notice" role="status">
            {aviso}
          </p>
        )}
        {!seleccionado || !perfil ? (
          <p className="form-note">Elige un cliente registrado para capturar su perfil transaccional.</p>
        ) : (
          <>
            <SeccionPerfilTransaccional key={seleccionado.id} value={perfil} onChange={setPerfil} />
            <div className="form-actions">
              <button className="button button--primary" type="button" onClick={guardar} disabled={guardando}>
                {guardando ? 'Guardando…' : 'Guardar perfil'}
              </button>
              <button
                className="button button--quiet"
                type="button"
                disabled={guardando}
                onClick={() => elegir(seleccionado.id)}
              >
                Descartar cambios
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
