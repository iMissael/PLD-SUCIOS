import React, { useState } from 'react';
import SeccionAcreditados from '../components/SeccionAcreditados';
import SeccionEmpleados from '../components/SeccionEmpleados';
import SeccionProductosCredito from '../components/SeccionProductosCredito';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

// La API deja consultar empleados a ADMIN y ANALISTA; solo ADMIN los modifica.
const ROLES_EMPLEADOS = ['ADMIN', 'ANALISTA'];

export default function Home() {
  const [email, setEmail] = useState('admin@acreditados-service.local');
  const [password, setPassword] = useState('Admin123!');
  // { token, usuario: { nombre, email, rol } } después del login.
  const [sesion, setSesion] = useState(null);
  const [pestana, setPestana] = useState('acreditados');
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
      setPestana('acreditados');
    } catch (err) {
      setError(err.message || 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  }

  const rol = sesion?.usuario?.rol;
  const pestanas = [
    ['acreditados', 'Acreditados'],
    ...(ROLES_EMPLEADOS.includes(rol) ? [['empleados', 'Empleados']] : []),
    ...(ROLES_EMPLEADOS.includes(rol) ? [['productos', 'Productos de crédito']] : []),
  ];

  return (
    <main style={{ fontFamily: 'sans-serif', padding: 24, maxWidth: 1100, margin: '0 auto' }}>
      <h1>acreditados-service — visor PLD</h1>

      {!sesion ? (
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
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid #ccc' }}>
            {pestanas.map(([clave, etiqueta]) => (
              <button
                key={clave}
                onClick={() => setPestana(clave)}
                style={{
                  padding: '8px 16px',
                  border: '1px solid #ccc',
                  borderBottom: 'none',
                  background: pestana === clave ? '#fff' : '#eee',
                  fontWeight: pestana === clave ? 'bold' : 'normal',
                  marginBottom: -1,
                }}
              >
                {etiqueta}
              </button>
            ))}
            <span style={{ marginLeft: 'auto', fontSize: 12 }}>
              {sesion.usuario?.nombre} ({rol})
            </span>
            <button onClick={() => setSesion(null)} style={{ padding: '6px 16px' }}>
              Cerrar sesión
            </button>
          </div>

          {pestana === 'acreditados' && <SeccionAcreditados apiUrl={API_URL} token={sesion.token} />}
          {pestana === 'productos' && (
            <SeccionProductosCredito apiUrl={API_URL} token={sesion.token} puedeEditar={rol === 'ADMIN'} />
          )}
          {pestana === 'empleados' && (
            <SeccionEmpleados apiUrl={API_URL} token={sesion.token} puedeEditar={rol === 'ADMIN'} />
          )}
        </>
      )}

      {error && <p style={{ color: 'crimson' }}>{error}</p>}
    </main>
  );
}
