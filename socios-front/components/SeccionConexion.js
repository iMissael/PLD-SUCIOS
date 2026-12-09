import React, { useEffect, useState } from 'react';

// Conexión con la SOFOM en la Matriz PLD (client_credentials). La caja manda los movimientos con ella.
// El secreto nunca regresa del servicio: si ya hay uno guardado, dejar el campo vacío lo conserva.

const VACIA = { url: '', tenantId: '', clientId: '', clientSecret: '' };

function mensajeDeError(data, porDefecto) {
  const m = data?.message;
  if (Array.isArray(m)) return m.join('\n');
  const detalle = data?.detalle;
  const deLaMatriz =
    typeof detalle === 'string' ? detalle : detalle?.detail || detalle?.error_description || detalle?.title;
  if (deLaMatriz) return `Matriz PLD: ${deLaMatriz}`;
  if (data?.status) return `Matriz PLD respondió ${data.status}`;
  return m || porDefecto;
}

export default function SeccionConexion({ apiUrl, token }) {
  const [f, setF] = useState(VACIA);
  const [guardada, setGuardada] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [envio, setEnvio] = useState(null);

  const encabezados = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const res = await fetch(`${apiUrl}/conexion-pld`, { headers: encabezados });
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(mensajeDeError(data, 'No se pudo cargar la conexión'));
        if (!vigente) return;
        setGuardada(data);
        setF({ url: data.url ?? '', tenantId: data.tenantId ?? '', clientId: data.clientId ?? '', clientSecret: '' });
      } catch (err) {
        if (vigente) setError(err.message);
      } finally {
        if (vigente) setCargando(false);
      }
    })();
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiUrl, token]);

  const set = (campo) => (e) => setF((prev) => ({ ...prev, [campo]: e.target.value }));

  async function guardar(e) {
    e.preventDefault();
    setError('');
    setAviso('');
    setOcupado(true);
    try {
      const cuerpo = { url: f.url.trim(), tenantId: f.tenantId.trim(), clientId: f.clientId.trim() };
      if (f.clientSecret.trim()) cuerpo.clientSecret = f.clientSecret;
      const res = await fetch(`${apiUrl}/conexion-pld`, {
        method: 'PUT',
        headers: encabezados,
        body: JSON.stringify(cuerpo),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(mensajeDeError(data, 'No se pudo guardar la conexión'));
      setGuardada(data);
      setF((prev) => ({ ...prev, clientSecret: '' }));
      setAviso('Conexión guardada. Usa "Probar conexión" para confirmar las credenciales.');
    } catch (err) {
      setError(err.message);
    } finally {
      setOcupado(false);
    }
  }

  async function probar() {
    setError('');
    setAviso('');
    setOcupado(true);
    try {
      const res = await fetch(`${apiUrl}/conexion-pld/prueba`, { method: 'POST', headers: encabezados });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(mensajeDeError(data, 'La Matriz PLD no aceptó las credenciales'));
      setAviso(`Conexión correcta: la Matriz PLD entregó un token para la SOFOM ${data.tenantId}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setOcupado(false);
    }
  }

  // Borra la conexión guardada para capturar la de otra SOFOM (su tenant, client ID y client secret).
  async function conectarOtraSofom() {
    if (
      !window.confirm(
        `¿Desconectar la SOFOM ${guardada?.tenantId} para conectar otra? La caja no podrá mandar movimientos hasta ` +
          'que guardes la nueva conexión.',
      )
    ) {
      return;
    }
    setError('');
    setAviso('');
    setEnvio(null);
    setOcupado(true);
    try {
      const res = await fetch(`${apiUrl}/conexion-pld`, { method: 'DELETE', headers: encabezados });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(mensajeDeError(data, 'No se pudo borrar la conexión'));
      const anterior = guardada?.tenantId;
      setGuardada(data);
      setF((prev) => ({ ...VACIA, url: prev.url }));
      setAviso(
        `Se desconectó la SOFOM ${anterior}. Captura el tenant, el client ID y el client secret de la nueva SOFOM ` +
          '(los da la Matriz en Monitoreo de SOFOMes → Estado de conexión) y guarda.',
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setOcupado(false);
    }
  }

  // Manda a la SOFOM las operaciones de prueba (las de seed:caja, seed:alertas y seed:seguimiento) para que la
  // Matriz genere sus alertas. Repetirlo no duplica: los folios son fijos.
  async function enviarOperacionesPrueba() {
    if (!window.confirm(`¿Enviar las operaciones de prueba a la SOFOM ${guardada?.tenantId}? La Matriz generará sus alertas.`)) {
      return;
    }
    setError('');
    setAviso('');
    setEnvio(null);
    setEnviando(true);
    try {
      const res = await fetch(`${apiUrl}/conexion-pld/operaciones-prueba`, { method: 'POST', headers: encabezados });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(mensajeDeError(data, 'No se pudieron enviar las operaciones de prueba'));
      setEnvio(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  if (cargando) return <p className="form-note">Cargando conexión…</p>;

  const configurada = guardada?.configurada;

  return (
    <form onSubmit={guardar} className="surface-form" autoComplete="off">
      <h2>Conexión con SOFOM</h2>
      <p className="form-note">
        Credenciales del satélite en la Matriz PLD (OAuth2 client_credentials). La caja manda los movimientos a esta
        SOFOM. <span className="required-mark">*</span> Obligatorio.
      </p>
      {!configurada && (
        <p className="notice notice--warning">
          Todavía no hay conexión: la caja no puede mandar movimientos hasta que la captures.
        </p>
      )}

      <label className="field">
        <span>
          URL de la Matriz PLD<span className="required-mark"> *</span>
        </span>
        <input
          type="url"
          value={f.url}
          onChange={set('url')}
          placeholder="http://localhost:8080/sicanetsc/pld"
          required
        />
      </label>
      <label className="field">
        <span>
          Tenant de la SOFOM<span className="required-mark"> *</span>
        </span>
        <input value={f.tenantId} onChange={set('tenantId')} maxLength={100} required />
      </label>
      <label className="field">
        <span>
          Client ID<span className="required-mark"> *</span>
        </span>
        <input value={f.clientId} onChange={set('clientId')} maxLength={200} required />
      </label>
      <label className="field">
        <span>
          Client secret{!guardada?.tieneSecreto && <span className="required-mark"> *</span>}
        </span>
        <input
          type="password"
          autoComplete="new-password"
          value={f.clientSecret}
          onChange={set('clientSecret')}
          maxLength={500}
          placeholder={guardada?.tieneSecreto ? 'Guardado · déjalo vacío para conservarlo' : ''}
          required={!guardada?.tieneSecreto}
        />
      </label>

      {configurada && guardada.actualizadoEn && (
        <p className="form-note">Última actualización: {new Date(guardada.actualizadoEn).toLocaleString('es-MX')}</p>
      )}
      {error && (
        <p className="notice notice--error" role="alert" style={{ whiteSpace: 'pre-wrap' }}>
          {error}
        </p>
      )}
      {aviso && (
        <p className="notice" role="status">
          {aviso}
        </p>
      )}

      <div className="form-actions">
        <button className="button button--primary" type="submit" disabled={ocupado || enviando}>
          {ocupado ? 'Guardando…' : 'Guardar conexión'}
        </button>
        <button
          className="button button--secondary"
          type="button"
          onClick={probar}
          disabled={ocupado || enviando || !configurada}
        >
          Probar conexión
        </button>
        {configurada && (
          <button
            className="button button--secondary"
            type="button"
            onClick={conectarOtraSofom}
            disabled={ocupado || enviando}
          >
            Conectar a otra SOFOM
          </button>
        )}
      </div>

      <h3>Operaciones de prueba</h3>
      <p className="form-note">
        Manda a la SOFOM conectada las operaciones de caja de prueba (autorización, inusuales y relevantes, y
        seguimiento) para que la Matriz genere sus alertas. Puede tardar un par de minutos. Repetirlo no duplica
        operaciones.
      </p>
      <div className="form-actions">
        <button
          className="button button--secondary"
          type="button"
          onClick={enviarOperacionesPrueba}
          disabled={ocupado || enviando || !configurada}
        >
          {enviando ? 'Enviando operaciones…' : 'Enviar operaciones de prueba'}
        </button>
      </div>
      {envio && (
        <div className={`notice${envio.errores ? ' notice--warning' : ''}`} role="status">
          <p>
            Se mandaron {envio.operaciones} operaciones a la SOFOM {envio.tenantId}: la Matriz generó {envio.alertas}{' '}
            alertas{envio.errores ? ` y hubo ${envio.errores} errores` : ''}.
          </p>
          <details>
            <summary>Ver detalle por operación</summary>
            <pre style={{ whiteSpace: 'pre-wrap', maxHeight: '24rem', overflowY: 'auto' }}>{envio.lineas.join('\n')}</pre>
          </details>
        </div>
      )}
    </form>
  );
}
