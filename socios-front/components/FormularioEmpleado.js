import React, { useEffect, useState } from 'react';

// Mismos formatos que valida la API (create-empleado.dto.ts).
const PATRON_RFC = '[A-ZÑ&]{4}\\d{6}[A-Z\\d]{3}';

const CAMPOS_TEXTO = [
  'numeroEmpleado', 'nombre', 'curp', 'rfc', 'puesto', 'area', 'sucursal', 'fechaIngreso',
  'email', 'telefono', 'usuarioId',
];
const CAMPOS_DOMICILIO = [
  'calle', 'numeroExterior', 'numeroInterior', 'colonia', 'codigoPostal', 'municipio', 'entidad', 'pais',
];

const vacio = (v) => v === null || v === undefined || String(v).trim() === '';
const texto = (v) => (vacio(v) ? null : String(v).trim());
const entero = (v) => (vacio(v) ? null : parseInt(v, 10));
const conCampos = (campos, origen) => Object.fromEntries(campos.map((c) => [c, origen?.[c] ?? '']));

/** Empleado de la API → estado del formulario (todo como string, salvo `activo`). */
function aFormulario(empleado) {
  const e = empleado ?? {};
  return {
    ...conCampos(CAMPOS_TEXTO, e),
    activo: e.activo ?? true,
    domicilio: conCampos(['localidadId', ...CAMPOS_DOMICILIO], e.domicilio),
  };
}

/** Estado del formulario → cuerpo para la API. Los campos vacíos quedan en null. */
function aPayload(f) {
  const p = { activo: f.activo };
  for (const c of CAMPOS_TEXTO) p[c] = texto(f[c]);
  p.domicilio = { localidadId: entero(f.domicilio.localidadId) };
  for (const c of CAMPOS_DOMICILIO) p.domicilio[c] = texto(f.domicilio[c]);
  return p;
}

const sinNulos = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== null));

/** Alta: solo lo capturado; sin domicilio si no se llenó nada. */
function payloadAlta(f) {
  const p = aPayload(f);
  const domicilio = sinNulos(p.domicilio);
  p.domicilio = Object.keys(domicilio).length > 0 ? domicilio : null;
  return sinNulos(p);
}

/** Edición: solo lo que cambió; un campo que se vació viaja como null. */
function payloadEdicion(inicial, f) {
  const antes = aPayload(inicial);
  const despues = aPayload(f);
  return Object.fromEntries(
    Object.entries(despues).filter(([c, v]) => JSON.stringify(v) !== JSON.stringify(antes[c])),
  );
}

function mensajeDeError(data, porDefecto) {
  const m = data?.message;
  return Array.isArray(m) ? m.join('\n') : m || porDefecto;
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

export default function FormularioEmpleado({ apiUrl, token, empleado, onGuardado, onCancelar }) {
  const esEdicion = !!empleado;
  const [inicial] = useState(() => aFormulario(empleado));
  const [f, setF] = useState(inicial);
  const [cuentas, setCuentas] = useState([]);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  // Cuentas de acceso para ligar al empleado (solo ADMIN puede listarlas).
  useEffect(() => {
    fetch(`${apiUrl}/usuarios`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : []))
      .then(setCuentas)
      .catch(() => setCuentas([]));
  }, [apiUrl, token]);

  const set = (campo, mayusculas) => (e) => {
    const valor =
      e.target.type === 'checkbox' ? e.target.checked : mayusculas ? e.target.value.toUpperCase() : e.target.value;
    setF((prev) => ({ ...prev, [campo]: valor }));
  };
  const setDomicilio = (campo) => (e) => {
    const valor = e.target.value;
    setF((prev) => ({ ...prev, domicilio: { ...prev.domicilio, [campo]: valor } }));
  };

  const input = (campo, etiqueta, { obligatorio = false, mayusculas = false, ...props } = {}) => (
    <Campo etiqueta={etiqueta} obligatorio={obligatorio}>
      <input
        value={f[campo]}
        onChange={set(campo, mayusculas)}
        style={estiloInput}
        required={obligatorio}
        {...props}
      />
    </Campo>
  );

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const body = esEdicion ? payloadEdicion(inicial, f) : payloadAlta(f);
    if (esEdicion && Object.keys(body).length === 0) {
      onCancelar();
      return;
    }
    setGuardando(true);
    try {
      const res = await fetch(esEdicion ? `${apiUrl}/empleados/${empleado.id}` : `${apiUrl}/empleados`, {
        method: esEdicion ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(mensajeDeError(data, 'No se pudo guardar el empleado'));
      await onGuardado(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{ border: '1px solid #ccc', borderRadius: 4, padding: 16, marginTop: 16, background: '#fafafa' }}
    >
      <h2 style={{ marginTop: 0 }}>
        {esEdicion ? `Editar empleado ${empleado.numeroEmpleado}` : 'Alta de empleado'}
      </h2>
      <p style={estiloNota}>
        <span style={{ color: 'crimson' }}>*</span> Obligatorio. La Matriz PLD cruza a los empleados contra listas por
        nombre, CURP y RFC.
      </p>

      <h3>Datos personales</h3>
      <div style={estiloGrid}>
        {input('numeroEmpleado', 'Número de empleado', { obligatorio: true, mayusculas: true, placeholder: 'EMP-0006' })}
        {input('nombre', 'Nombre completo', { obligatorio: true, placeholder: 'Nombre y apellidos' })}
        {input('curp', 'CURP', { obligatorio: true, mayusculas: true, maxLength: 18 })}
        {input('rfc', 'RFC (13 caracteres)', {
          obligatorio: true,
          mayusculas: true,
          pattern: PATRON_RFC,
          maxLength: 13,
          title: 'RFC de persona física, ej. TOLA900412AB1',
        })}
        {input('email', 'Email', { type: 'email' })}
        {input('telefono', 'Teléfono')}
      </div>

      <h3>Puesto</h3>
      <div style={estiloGrid}>
        {input('puesto', 'Puesto')}
        {input('area', 'Área')}
        {input('sucursal', 'Sucursal')}
        {input('fechaIngreso', 'Fecha de ingreso', { type: 'date' })}
        <Campo etiqueta="Cuenta de acceso">
          <select value={f.usuarioId} onChange={set('usuarioId')} style={estiloInput}>
            <option value="">Sin cuenta</option>
            {cuentas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre} ({c.email})
              </option>
            ))}
          </select>
        </Campo>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input type="checkbox" checked={f.activo} onChange={set('activo')} /> Activo
        </label>
      </div>

      <h3>Domicilio</h3>
      <div style={estiloGrid}>
        <Campo etiqueta="Localidad ID (cat_localidad)">
          <input
            type="number"
            min={1}
            step={1}
            value={f.domicilio.localidadId}
            onChange={setDomicilio('localidadId')}
            style={estiloInput}
          />
        </Campo>
        {[
          ['calle', 'Calle'],
          ['numeroExterior', 'Número exterior'],
          ['numeroInterior', 'Número interior'],
          ['colonia', 'Colonia'],
          ['codigoPostal', 'Código postal'],
          ['municipio', 'Municipio'],
          ['entidad', 'Entidad'],
          ['pais', 'País'],
        ].map(([campo, etiqueta]) => (
          <Campo key={campo} etiqueta={etiqueta}>
            <input
              value={f.domicilio[campo]}
              onChange={setDomicilio(campo)}
              style={estiloInput}
              {...(campo === 'codigoPostal' ? { pattern: '\\d{5}', maxLength: 5, inputMode: 'numeric' } : {})}
            />
          </Campo>
        ))}
      </div>

      {error && <p style={{ color: 'crimson', whiteSpace: 'pre-wrap' }}>{error}</p>}

      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <button type="submit" disabled={guardando} style={{ padding: '6px 16px' }}>
          {guardando ? 'Guardando...' : esEdicion ? 'Guardar cambios' : 'Dar de alta'}
        </button>
        <button type="button" onClick={onCancelar} disabled={guardando} style={{ padding: '6px 16px' }}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
