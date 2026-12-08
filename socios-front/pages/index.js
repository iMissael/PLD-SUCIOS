import React, { useState } from 'react';
import SeccionAcreditados from '../components/SeccionAcreditados';
import SeccionCaja from '../components/SeccionCaja';
import SeccionCapturaPerfil from '../components/SeccionCapturaPerfil';
import SeccionConexion from '../components/SeccionConexion';
import SeccionEmpleados from '../components/SeccionEmpleados';
import SeccionProductosCredito from '../components/SeccionProductosCredito';

// El servicio de esta SOFOM se lee al atender la página (API_URL), así una misma imagen sirve para cualquier SOFOM.
export function getServerSideProps() {
  return {
    props: { apiUrl: process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001' },
  };
}

// La API deja consultar empleados a ADMIN y ANALISTA; solo ADMIN los modifica.
const ROLES_EMPLEADOS = ['ADMIN', 'ANALISTA'];

export default function Home({ apiUrl }) {
  const API_URL = apiUrl;
  const [email, setEmail] = useState('admin@acreditados-service.local');
  const [password, setPassword] = useState('Admin123!');
  // { token, usuario: { nombre, email, rol } } después del login.
  const [sesion, setSesion] = useState(null);
  const [pestana, setPestana] = useState('ejecutivo');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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
      setSesion({ token: data.accessToken, usuario: data.usuario });
      setPestana('ejecutivo');
    } catch (err) {
      setError(err.message || 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  }

  const rol = sesion?.usuario?.rol;
  // Ejecutivo da de alta al acreditado y su perfil; Caja manda sus movimientos a la Matriz PLD con la conexión
  // capturada en Conexión con SOFOM. Caja y Conexión son solo de ADMIN, como su API.
  const pestanas = [
    ['ejecutivo', 'Ejecutivo'],
    ['perfil', 'Perfil transaccional'],
    ...(rol === 'ADMIN' ? [['caja', 'Caja']] : []),
    ...(ROLES_EMPLEADOS.includes(rol) ? [['empleados', 'Empleados']] : []),
    ...(ROLES_EMPLEADOS.includes(rol) ? [['productos', 'Productos de crédito']] : []),
    ...(rol === 'ADMIN' ? [['conexion', 'Conexión con SOFOM']] : []),
  ];
  const pestanaActiva = pestanas.find(([clave]) => clave === pestana);
  const descripcionPestana = {
    ejecutivo: 'Alta y edición de acreditados con su perfil transaccional.',
    perfil: 'Captura el perfil transaccional de los clientes registrados; la Matriz PLD lo usa para evaluarlos.',
    caja: 'Registra movimientos de caja y los manda a la Matriz PLD.',
    conexion: 'Credenciales de la SOFOM en la Matriz PLD.',
    empleados: 'Consulta los datos y las cuentas del personal.',
    productos: 'Consulta las condiciones de los productos de crédito.',
  };

  return (
    <div className={`app-shell ${sesion ? 'app-shell--workspace' : 'app-shell--login'}`}>
      {!sesion ? (
        <div className="login-layout">
          <aside className="login-aside">
            <div className="brand-lockup">
              <span className="brand-mark" aria-hidden="true">PLD</span>
              <span className="brand-name">Acreditados<small>Registro de consulta</small></span>
            </div>
            <div className="login-context">
              <h1>Consulta de acreditados</h1>
              <p>Accede a los registros de identidad, actividad y riesgo de acuerdo con tu perfil.</p>
            </div>
            <p className="login-footnote">Acceso para personal autorizado</p>
          </aside>
          <main className="login-main">
            <section className="login-card" aria-labelledby="login-title">
              <h2 id="login-title">Iniciar sesión</h2>
              <p className="login-description">Usa tus credenciales para continuar.</p>
              <form onSubmit={handleLogin} className="login-form">
                <label className="field">
                  <span>Correo electrónico</span>
                  <input
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </label>
                <label className="field">
                  <span>Contraseña</span>
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </label>
                {error && <p className="notice notice--error" role="alert">{error}</p>}
                <button className="button button--primary login-submit" type="submit" disabled={loading}>
                  {loading ? 'Verificando acceso…' : 'Entrar al panel'}
                </button>
              </form>
            </section>
          </main>
        </div>
      ) : (
        <div className="workspace">
          <aside className="sidebar">
            <div className="brand-lockup">
              <span className="brand-mark" aria-hidden="true">PLD</span>
              <span className="brand-name">Acreditados<small>Registro de consulta</small></span>
            </div>
            <p className="sidebar-label">Secciones</p>
            <nav className="side-nav" aria-label="Secciones del sistema">
              {pestanas.map(([clave, etiqueta]) => (
                <button
                  key={clave}
                  type="button"
                  className={`side-nav__item ${pestana === clave ? 'is-active' : ''}`}
                  aria-current={pestana === clave ? 'page' : undefined}
                  onClick={() => setPestana(clave)}
                >
                  {etiqueta}
                </button>
              ))}
            </nav>
            <div className="sidebar-account">
              <span className="account-mark" aria-hidden="true">
                {(sesion.usuario?.nombre || 'P').slice(0, 1).toUpperCase()}
              </span>
              <span className="account-copy">
                <strong>{sesion.usuario?.nombre || 'Personal PLD'}</strong>
                <small>{rol}</small>
              </span>
            </div>
          </aside>
          <div className="workspace-main">
            <header className="topbar">
              <div className="breadcrumb"><span>Operación</span><span className="breadcrumb-separator">/</span><strong>{pestanaActiva?.[1]}</strong></div>
              <button className="button button--quiet" type="button" onClick={() => setSesion(null)}>
                Cerrar sesión
              </button>
            </header>
            <main className="content">
              <div className="page-heading">
                <div>
                  <h1>{pestanaActiva?.[1]}</h1>
                  <p>{descripcionPestana[pestana]}</p>
                </div>
              </div>
              {pestana === 'ejecutivo' && <SeccionAcreditados apiUrl={API_URL} token={sesion.token} />}
              {pestana === 'perfil' && <SeccionCapturaPerfil apiUrl={API_URL} token={sesion.token} />}
              {pestana === 'caja' && (
                <SeccionCaja apiUrl={API_URL} token={sesion.token} onIrAConexion={() => setPestana('conexion')} />
              )}
              {pestana === 'conexion' && <SeccionConexion apiUrl={API_URL} token={sesion.token} />}
              {pestana === 'productos' && (
                <SeccionProductosCredito apiUrl={API_URL} token={sesion.token} puedeEditar={rol === 'ADMIN'} />
              )}
              {pestana === 'empleados' && (
                <SeccionEmpleados apiUrl={API_URL} token={sesion.token} puedeEditar={rol === 'ADMIN'} />
              )}
            </main>
          </div>
        </div>
      )}
    </div>
  );
}
