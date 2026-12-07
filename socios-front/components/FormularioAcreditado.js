import React, { useState } from 'react';
import {
  CANALES_PAGO,
  DESTINOS_RECURSOS,
  ESTATUS_CREDITO_ANTERIOR,
  ORIGENES_RECURSOS,
} from '../lib/catalogosPld';
import SeccionPerfilTransaccional, { perfilAFormulario, perfilAPayload } from './SeccionPerfilTransaccional';

const TIPOS_PERSONA = [
  ['FISICA', 'Persona física'],
  ['FISICA_ACTIVIDAD_EMPRESARIAL', 'Física con actividad empresarial'],
  ['MORAL', 'Persona moral'],
];
const ESTATUS = ['ACTIVO', 'INACTIVO'];
const NIVELES_RIESGO = ['BAJO', 'MEDIO', 'ALTO'];

// Mismos formatos que valida la API (create-acreditado.dto.ts).
const PATRON_RFC_FISICA = '[A-ZÑ&]{4}\\d{6}[A-Z\\d]{3}';
const PATRON_RFC_MORAL = '[A-ZÑ&]{3}\\d{6}[A-Z\\d]{3}';
const PATRON_CLAVE_SAT = '\\d{6,7}';

const CAMPOS_TEXTO = [
  'nombre', 'apellidoPaterno', 'apellidoMaterno', 'rfc', 'curp', 'fechaNacimiento',
  'paisNacimiento', 'nacionalidad', 'zonaGeografica', 'pais', 'localidad', 'entidad',
  'actividadEconomica', 'fechaInicioActividad', 'origenRecursos', 'destinoRecursos',
  'telefono', 'email', 'fechaAlta', 'estatus', 'nivelRiesgo',
];
const CAMPOS_ENTEROS = ['tiempoConstitucion', 'experienciaActividad'];
const CAMPOS_DOMICILIO = [
  'calle', 'numeroExterior', 'numeroInterior', 'colonia', 'codigoPostal', 'municipio', 'entidad', 'pais',
];
const CAMPOS_CREDITO = ['referencia', 'tipoCreditoId', 'monto', 'origenRecursosId', 'destinoRecursosId', 'canalPagoId'];
const CAMPOS_HISTORIAL = ['referencia', 'tipoCreditoId', 'monto', 'fechaOtorgamiento', 'estatus'];

const vacio = (v) => v === null || v === undefined || String(v).trim() === '';
const texto = (v) => (vacio(v) ? null : String(v).trim());
const entero = (v) => (vacio(v) ? null : parseInt(v, 10));
const numero = (v) => (vacio(v) ? null : Number(v));
const conCampos = (campos, origen = {}) => Object.fromEntries(campos.map((c) => [c, origen?.[c] ?? '']));

/**
 * Acreditado de la API → estado plano del formulario (todo como string, salvo los booleanos).
 * En el alta llega null (no undefined), por eso no basta con un valor por defecto en el parámetro.
 */
function aFormulario(acreditado) {
  const a = acreditado ?? {};
  return {
    tipoPersona: a.tipoPersona ?? 'FISICA',
    esPep: !!a.esPep,
    ...conCampos([...CAMPOS_TEXTO, ...CAMPOS_ENTEROS], a),
    domicilio: conCampos(['localidadId', ...CAMPOS_DOMICILIO], a.domicilio),
    credito: conCampos(CAMPOS_CREDITO, a.creditoSolicitado),
    historial: (a.historialCrediticio ?? []).map((h) => conCampos(CAMPOS_HISTORIAL, h)),
    perfil: perfilAFormulario(a.perfilTransaccional),
  };
}

/** Estado del formulario → cuerpo para la API. Los campos vacíos quedan en null. */
function aPayload(f) {
  const p = { tipoPersona: f.tipoPersona, esPep: f.esPep };
  for (const c of CAMPOS_TEXTO) p[c] = texto(f[c]);
  for (const c of CAMPOS_ENTEROS) p[c] = entero(f[c]);
  // Una persona moral no lleva apellidos ni CURP (la API rechaza la CURP en morales).
  if (f.tipoPersona === 'MORAL') p.apellidoPaterno = p.apellidoMaterno = p.curp = null;

  p.domicilio = { localidadId: entero(f.domicilio.localidadId) };
  for (const c of CAMPOS_DOMICILIO) p.domicilio[c] = texto(f.domicilio[c]);

  p.creditoSolicitado = {
    referencia: texto(f.credito.referencia),
    tipoCreditoId: entero(f.credito.tipoCreditoId),
    monto: numero(f.credito.monto),
    origenRecursosId: entero(f.credito.origenRecursosId),
    destinoRecursosId: entero(f.credito.destinoRecursosId),
    canalPagoId: entero(f.credito.canalPagoId),
  };

  p.historialCrediticio = f.historial.map((h) => ({
    referencia: texto(h.referencia),
    tipoCreditoId: entero(h.tipoCreditoId),
    monto: numero(h.monto),
    fechaOtorgamiento: texto(h.fechaOtorgamiento),
    estatus: texto(h.estatus),
  }));
  p.tieneHistorial = p.historialCrediticio.length > 0;
  p.perfilTransaccional = perfilAPayload(f.perfil);
  return p;
}

/** Alta: solo se manda lo que se capturó (sin fechaAlta la API usa la fecha del día). */
function payloadAlta(f) {
  const sinNulos = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== null));
  const p = aPayload(f);
  p.domicilio = sinNulos(p.domicilio);
  return sinNulos(p);
}

/** Edición: solo se manda lo que cambió; un campo que se vació viaja como null. */
function payloadEdicion(inicial, f) {
  const antes = aPayload(inicial);
  const despues = aPayload(f);
  delete despues.fechaAlta; // la fecha de alta solo se fija al crear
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
    <label className="field">
      <span>
        {etiqueta}
        {obligatorio && <span className="required-mark"> *</span>}
      </span>
      {children}
    </label>
  );
}

const estiloInput = { padding: 6, fontSize: 14 };
const estiloGrid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 };

function Opciones({ opciones }) {
  return (
    <>
      <option value="">—</option>
      {opciones.map((o) => {
        const [v, t] = Array.isArray(o) ? o : [o, o];
        return (
          <option key={v} value={v}>
            {t}
          </option>
        );
      })}
    </>
  );
}

// tiposCredito: productos de crédito como [clave, descripción] (los carga SeccionAcreditados).
export default function FormularioAcreditado({ apiUrl, token, acreditado, tiposCredito = [], onGuardado, onCancelar }) {
  const esEdicion = !!acreditado;
  const [inicial] = useState(() => aFormulario(acreditado));
  const [f, setF] = useState(inicial);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const moral = f.tipoPersona === 'MORAL';

  const valorDe = (e, mayusculas) => {
    if (e.target.type === 'checkbox') return e.target.checked;
    return mayusculas ? e.target.value.toUpperCase() : e.target.value;
  };
  const set = (campo, mayusculas) => (e) => {
    const valor = valorDe(e, mayusculas);
    setF((prev) => ({ ...prev, [campo]: valor }));
  };
  const setDomicilio = (campo) => (e) => {
    const valor = e.target.value;
    setF((prev) => ({ ...prev, domicilio: { ...prev.domicilio, [campo]: valor } }));
  };
  const setCredito = (campo) => (e) => {
    const valor = e.target.value;
    setF((prev) => ({ ...prev, credito: { ...prev.credito, [campo]: valor } }));
  };
  const setHistorial = (indice, campo) => (e) => {
    const valor = e.target.value;
    setF((prev) => ({
      ...prev,
      historial: prev.historial.map((h, i) => (i === indice ? { ...h, [campo]: valor } : h)),
    }));
  };
  const agregarHistorial = () =>
    setF((prev) => ({ ...prev, historial: [...prev.historial, conCampos(CAMPOS_HISTORIAL)] }));
  const quitarHistorial = (indice) =>
    setF((prev) => ({ ...prev, historial: prev.historial.filter((_, i) => i !== indice) }));

  /** Input de un campo del nivel principal. `obligatorio` lo marca con * y lo exige al enviar. */
  const input = (campo, etiqueta, { obligatorio = false, mayusculas = false, ...props } = {}) => (
    <Campo etiqueta={etiqueta} obligatorio={obligatorio}>
      <input
        value={f[campo]}
        onChange={set(campo, mayusculas)}
        className="field-control"
        style={estiloInput}
        required={obligatorio}
        {...props}
      />
    </Campo>
  );
  const select = (valor, onChange, opciones, props = {}) => (
    <select value={valor} onChange={onChange} className="field-control" style={estiloInput} {...props}>
      <Opciones opciones={opciones} />
    </select>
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
      const res = await fetch(esEdicion ? `${apiUrl}/acreditados/${acreditado.id}` : `${apiUrl}/acreditados`, {
        method: esEdicion ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(mensajeDeError(data, 'No se pudo guardar el acreditado'));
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
      className="surface-form"
    >
      <h2>{esEdicion ? `Editar acreditado ${acreditado.id}` : 'Alta de acreditado'}</h2>
      <p className="form-note">
        <span className="required-mark">*</span> Obligatorio: son los datos que la Matriz PLD usa para evaluar el
        crédito y generar alertas.
      </p>

      <h3>Datos generales</h3>
      <div style={estiloGrid}>
        <Campo etiqueta="Tipo de persona" obligatorio>
          <select value={f.tipoPersona} onChange={set('tipoPersona')} style={estiloInput} required>
            {TIPOS_PERSONA.map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </Campo>
        {input('nombre', moral ? 'Razón social' : 'Nombre', { obligatorio: true })}
        {!moral && input('apellidoPaterno', 'Apellido paterno', { obligatorio: true })}
        {!moral && input('apellidoMaterno', 'Apellido materno')}
        {input('rfc', moral ? 'RFC (12 caracteres)' : 'RFC (13 caracteres)', {
          obligatorio: true,
          mayusculas: true,
          pattern: moral ? PATRON_RFC_MORAL : PATRON_RFC_FISICA,
          maxLength: moral ? 12 : 13,
          title: moral ? 'RFC de persona moral, ej. IPA120601HT7' : 'RFC de persona física, ej. PELJ850101AB1',
        })}
        {!moral && input('curp', 'CURP (no aplica a extranjeros)', { mayusculas: true, maxLength: 18 })}
        {input('fechaNacimiento', moral ? 'Fecha de constitución' : 'Fecha de nacimiento', {
          obligatorio: true,
          type: 'date',
        })}
        {input('paisNacimiento', moral ? 'País de constitución' : 'País de nacimiento', {
          obligatorio: true,
          placeholder: 'MEXICO o MEX',
        })}
        {input('nacionalidad', 'Nacionalidad', { obligatorio: true, placeholder: 'MEXICANA o MEX' })}
        {input('telefono', 'Teléfono')}
        {input('email', 'Email', { type: 'email' })}
        {esEdicion ? (
          <Campo etiqueta="Fecha de alta">
            <input value={f.fechaAlta} disabled className="field-control" style={estiloInput} />
          </Campo>
        ) : (
          input('fechaAlta', 'Fecha de alta (vacío = hoy)', { type: 'date' })
        )}
      </div>

      <h3>Actividad económica</h3>
      <div style={estiloGrid}>
        {input('actividadEconomica', 'Actividad económica (clave SAT)', {
          obligatorio: true,
          pattern: PATRON_CLAVE_SAT,
          maxLength: 7,
          inputMode: 'numeric',
          placeholder: 'ej. 8400004',
          title: 'Clave SAT de 6 o 7 dígitos del catálogo de actividades de la Matriz',
        })}
        {input('fechaInicioActividad', 'Fecha de inicio de actividad', { obligatorio: true, type: 'date' })}
        {input('tiempoConstitucion', 'Tiempo de constitución (años)', { type: 'number', min: 0, step: 1 })}
        {input('experienciaActividad', 'Experiencia en su actividad (años)', { type: 'number', min: 0, step: 1 })}
      </div>

      <h3>Domicilio</h3>
      <p className="form-note">Municipio, entidad y país los toma la Matriz de la localidad.</p>
      <div style={estiloGrid}>
        <Campo etiqueta="Localidad ID (cat_localidad)" obligatorio>
          <input
            type="number"
            min={1}
            step={1}
            value={f.domicilio.localidadId}
            onChange={setDomicilio('localidadId')}
            className="field-control"
            style={estiloInput}
            placeholder="ej. 105250"
            required
          />
        </Campo>
        {[
          ['calle', 'Calle', true],
          ['numeroExterior', 'Número exterior', true],
          ['numeroInterior', 'Número interior', false],
          ['colonia', 'Colonia', true],
          ['codigoPostal', 'Código postal', true],
          ['municipio', 'Municipio', false],
          ['entidad', 'Entidad', false],
          ['pais', 'País', false],
        ].map(([campo, etiqueta, obligatorio]) => (
          <Campo key={campo} etiqueta={etiqueta} obligatorio={obligatorio}>
            <input
              value={f.domicilio[campo]}
              onChange={setDomicilio(campo)}
              className="field-control"
              style={estiloInput}
              required={obligatorio}
              {...(campo === 'codigoPostal' ? { pattern: '\\d{5}', maxLength: 5, inputMode: 'numeric' } : {})}
            />
          </Campo>
        ))}
      </div>

      <h3>Crédito solicitado</h3>
      <div style={estiloGrid}>
        <Campo etiqueta="Referencia" obligatorio>
          <input value={f.credito.referencia} onChange={setCredito('referencia')} style={estiloInput} required />
        </Campo>
        <Campo etiqueta="Tipo de crédito" obligatorio>
          {select(f.credito.tipoCreditoId, setCredito('tipoCreditoId'), tiposCredito, { required: true })}
        </Campo>
        <Campo etiqueta="Monto" obligatorio>
          <input
            type="number"
            min={0.01}
            step={0.01}
            value={f.credito.monto}
            onChange={setCredito('monto')}
            style={estiloInput}
            required
          />
        </Campo>
        <Campo etiqueta="Origen de recursos" obligatorio>
          {select(f.credito.origenRecursosId, setCredito('origenRecursosId'), ORIGENES_RECURSOS, { required: true })}
        </Campo>
        <Campo etiqueta="Destino de recursos" obligatorio>
          {select(f.credito.destinoRecursosId, setCredito('destinoRecursosId'), DESTINOS_RECURSOS, { required: true })}
        </Campo>
        <Campo etiqueta="Canal de pago" obligatorio>
          {select(f.credito.canalPagoId, setCredito('canalPagoId'), CANALES_PAGO, { required: true })}
        </Campo>
      </div>

      <h3>Historial crediticio</h3>
      <p className="form-note">Créditos anteriores del acreditado. Déjalo vacío si no tiene.</p>
      {f.historial.map((h, i) => (
        <div
          key={i}
          className="form-grid history-row"
        >
          <Campo etiqueta="Referencia" obligatorio>
            <input value={h.referencia} onChange={setHistorial(i, 'referencia')} style={estiloInput} required />
          </Campo>
          <Campo etiqueta="Tipo de crédito" obligatorio>
            {select(h.tipoCreditoId, setHistorial(i, 'tipoCreditoId'), tiposCredito, { required: true })}
          </Campo>
          <Campo etiqueta="Monto" obligatorio>
            <input
              type="number"
              min={0}
              step={0.01}
              value={h.monto}
              onChange={setHistorial(i, 'monto')}
              className="field-control"
              style={estiloInput}
              required
            />
          </Campo>
          <Campo etiqueta="Fecha de otorgamiento" obligatorio>
            <input
              type="date"
              value={h.fechaOtorgamiento}
              onChange={setHistorial(i, 'fechaOtorgamiento')}
              className="field-control"
              style={estiloInput}
              required
            />
          </Campo>
          <Campo etiqueta="Estatus" obligatorio>
            {select(h.estatus, setHistorial(i, 'estatus'), ESTATUS_CREDITO_ANTERIOR, { required: true })}
          </Campo>
          <button className="button button--secondary" type="button" onClick={() => quitarHistorial(i)}>
            Quitar
          </button>
        </div>
      ))}
      <button className="button button--secondary" type="button" onClick={agregarHistorial}>
        Agregar crédito anterior
      </button>

      <SeccionPerfilTransaccional value={f.perfil} onChange={(perfil) => setF((prev) => ({ ...prev, perfil }))} />

      <h3>Perfil PLD</h3>
      <p className="form-note">Nivel de riesgo y PEP los calcula la Matriz al evaluar; aquí son solo de referencia.</p>
      <div style={estiloGrid}>
        <Campo etiqueta="Estatus">{select(f.estatus, set('estatus'), ESTATUS)}</Campo>
        <Campo etiqueta="Nivel de riesgo">{select(f.nivelRiesgo, set('nivelRiesgo'), NIVELES_RIESGO)}</Campo>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input type="checkbox" checked={f.esPep} onChange={set('esPep')} /> Es PEP
        </label>
      </div>

      <h3>Otros datos</h3>
      <p className="form-note">La Matriz no usa estos campos.</p>
      <div style={estiloGrid}>
        {input('zonaGeografica', 'Zona geográfica')}
        {input('pais', 'País')}
        {input('entidad', 'Entidad')}
        {input('localidad', 'Localidad (texto)')}
        {input('origenRecursos', 'Origen de recursos (texto)')}
        {input('destinoRecursos', 'Destino de recursos (texto)')}
      </div>

      {error && <p className="notice notice--error" role="alert">{error}</p>}

      <div className="form-actions">
        <button className="button button--primary" type="submit" disabled={guardando}>
          {guardando ? 'Guardando...' : esEdicion ? 'Guardar cambios' : 'Dar de alta'}
        </button>
        <button className="button button--secondary" type="button" onClick={onCancelar} disabled={guardando}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
