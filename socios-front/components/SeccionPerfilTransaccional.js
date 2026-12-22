import React, { useState } from 'react';
import {
  ACTIVIDADES_ECONOMICAS,
  DESTINOS_RECURSOS_PERFIL,
  FORMAS_PAGO,
  GARANTIA_LIQUIDA,
  PERIODICIDADES,
  TIPOS_CREDITO,
  TIPOS_GARANTIA,
  TIPOS_OPERACION,
} from '../lib/catalogosPld';
import { formatearMonto } from '../lib/formato';

// Perfil transaccional que declara el ejecutivo en el alta: una línea por tipo de operación (como en la captura de
// clientes de SICANET) y los datos generales. La Matriz PLD compara cada movimiento de caja con la línea de su tipo.

const vacio = (v) => v === null || v === undefined || String(v).trim() === '';
const texto = (v) => (vacio(v) ? undefined : String(v).trim());

const LINEA_VACIA = {
  tipoOperacion: TIPOS_OPERACION[0],
  tipoGarantia: TIPOS_GARANTIA[0],
  periodicidad: 'MENSUAL',
  numeroOperacionesMes: '',
  importe: '',
  formasPago: [],
};

const OTRO = '__OTRO__';

/**
 * Lista de opciones con "OTRO" para escribir un valor que no está en ella. Un valor guardado que no es de la lista
 * (perfiles capturados cuando el campo era libre) se muestra como OTRO con su texto.
 */
function SelectConOtro({ opciones, valor, onCambiar }) {
  const deLaLista = (v) => opciones.includes(v);
  const [otro, setOtro] = useState(false);
  // Un texto fuera de la lista siempre es OTRO; vacío, solo si se acaba de elegir OTRO.
  const mostrarOtro = vacio(valor) ? otro : !deLaLista(valor);
  return (
    <>
      <select
        value={mostrarOtro ? OTRO : valor ?? ''}
        onChange={(e) => {
          const elegido = e.target.value;
          setOtro(elegido === OTRO);
          onCambiar(elegido === OTRO ? '' : elegido);
        }}
        style={estiloInput}
      >
        <option value="">Seleccione una opción</option>
        {opciones.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
        <option value={OTRO}>OTRO</option>
      </select>
      {mostrarOtro && (
        <input
          value={valor ?? ''}
          onChange={(e) => onCambiar(e.target.value)}
          placeholder="Especifique"
          style={{ ...estiloInput, marginTop: 6 }}
          autoFocus
        />
      )}
    </>
  );
}

const sinAcentos = (v) => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
const esGarantia = (tipo) => sinAcentos(tipo) === sinAcentos(GARANTIA_LIQUIDA);
const claveLinea = (l) => `${sinAcentos(l.tipoOperacion)}|${esGarantia(l.tipoOperacion) ? l.tipoGarantia : ''}`;
const etiquetaPeriodicidad = (p) => {
  const opcion = PERIODICIDADES.find((o) => (Array.isArray(o) ? o[0] : o) === p);
  return Array.isArray(opcion) ? opcion[1] : p;
};
const etiquetaFormas = (formas) => formas.map((c) => FORMAS_PAGO.find(([v]) => v === c)?.[1] ?? c).join(', ');

/** Perfil guardado → estado del formulario. Un perfil sin líneas se toma como una sola de abonos de crédito. */
export function perfilAFormulario(perfil) {
  const p = perfil ?? {};
  let lineas = p.lineas ?? [];
  if (lineas.length === 0 && !vacio(p.disponibilidad)) {
    lineas = [
      {
        tipoOperacion: 'ABONO A CRÉDITO',
        periodicidad: p.periodicidad ?? 'MENSUAL',
        numeroOperacionesMes: p.numeroOperacionesMes ?? 0,
        importe: p.disponibilidad,
        formasPago: p.formasPago ?? [],
      },
    ];
  }
  return {
    lineas: lineas.map((l) => ({ ...l, tipoGarantia: l.tipoGarantia ?? null })),
    moneda: p.moneda ?? 'MXN',
    ingresosDeclarados: p.ingresosDeclarados ?? '',
    tipoCredito: p.tipoCredito ?? '',
    actividadEconomica: p.actividadEconomica ?? '',
    destinoRecursos: p.destinoRecursos ?? '',
    observacionesEjecutivo: p.observacionesEjecutivo ?? '',
    terceroBeneficiario: !!p.terceroBeneficiario,
    tercerosBeneficiarios: p.tercerosBeneficiarios ?? '',
    terceroAportaRecursos: !!p.terceroAportaRecursos,
    tercerosAportanRecursos: p.tercerosAportanRecursos ?? '',
    pretendePrepagos: !!p.pretendePrepagos,
  };
}

/**
 * Estado del formulario → perfilTransaccional para la API; null si no hay líneas. El bloque general
 * (disponibilidad, operaciones, periodicidad y formas de pago) se llena con la línea de abonos, o con la primera,
 * para quien todavía lee el perfil sin líneas.
 */
export function perfilAPayload(f) {
  if (f.lineas.length === 0) return null;
  const lineas = f.lineas.map((l) => {
    const linea = {
      tipoOperacion: l.tipoOperacion,
      periodicidad: l.periodicidad,
      numeroOperacionesMes: Number(l.numeroOperacionesMes),
      importe: Number(l.importe),
      formasPago: l.formasPago,
    };
    if (esGarantia(l.tipoOperacion)) linea.tipoGarantia = l.tipoGarantia;
    return linea;
  });
  const principal = lineas.find((l) => sinAcentos(l.tipoOperacion) === 'ABONO A CREDITO') ?? lineas[0];
  return {
    lineas,
    pretendePrepagos: f.pretendePrepagos,
    moneda: f.moneda,
    ingresosDeclarados: vacio(f.ingresosDeclarados) ? undefined : Number(f.ingresosDeclarados),
    disponibilidad: principal.importe,
    numeroOperacionesMes: principal.numeroOperacionesMes,
    periodicidad: principal.periodicidad === 'PAGO UNICO' ? undefined : principal.periodicidad,
    formasPago: principal.formasPago,
    tipoCredito: texto(f.tipoCredito),
    actividadEconomica: texto(f.actividadEconomica),
    destinoRecursos: texto(f.destinoRecursos),
    observacionesEjecutivo: texto(f.observacionesEjecutivo),
    terceroBeneficiario: f.terceroBeneficiario,
    tercerosBeneficiarios: f.terceroBeneficiario ? texto(f.tercerosBeneficiarios) : undefined,
    terceroAportaRecursos: f.terceroAportaRecursos,
    tercerosAportanRecursos: f.terceroAportaRecursos ? texto(f.tercerosAportanRecursos) : undefined,
  };
}

const estiloInput = { padding: 6, fontSize: 14 };
const estiloGrid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 };

function Campo({ etiqueta, children }) {
  return (
    <label className="field">
      <span>{etiqueta}</span>
      {children}
    </label>
  );
}

function SiNo({ nombre, valor, onCambiar }) {
  return (
    <span style={{ display: 'flex', gap: 16 }}>
      {[
        [true, 'Sí'],
        [false, 'No'],
      ].map(([v, t]) => (
        <label key={t} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input type="radio" name={nombre} checked={valor === v} onChange={() => onCambiar(v)} /> {t}
        </label>
      ))}
    </span>
  );
}

/** value: estado de perfilAFormulario; onChange recibe el estado nuevo completo. */
export default function SeccionPerfilTransaccional({ value, onChange }) {
  const [linea, setLinea] = useState(LINEA_VACIA);
  const [aviso, setAviso] = useState('');

  const cambiar = (campo, valor) => onChange({ ...value, [campo]: valor });
  const setPerfil = (campo) => (e) => cambiar(campo, e.target.value);
  const setLineaCampo = (campo) => (e) => setLinea((prev) => ({ ...prev, [campo]: e.target.value }));
  const alternarForma = (codigo) =>
    setLinea((prev) => ({
      ...prev,
      formasPago: prev.formasPago.includes(codigo)
        ? prev.formasPago.filter((c) => c !== codigo)
        : [...prev.formasPago, codigo],
    }));

  function agregarLinea() {
    setAviso('');
    if (vacio(linea.numeroOperacionesMes) || Number(linea.numeroOperacionesMes) < 0) {
      setAviso('Captura el número de operaciones por mes.');
      return;
    }
    if (vacio(linea.importe) || Number(linea.importe) < 0) {
      setAviso('Captura el importe mensual.');
      return;
    }
    if (linea.formasPago.length === 0) {
      setAviso('Elige al menos una forma de pago.');
      return;
    }
    const nueva = { ...linea, tipoGarantia: esGarantia(linea.tipoOperacion) ? linea.tipoGarantia : null };
    if (value.lineas.some((l) => claveLinea(l) === claveLinea(nueva))) {
      setAviso('Ese tipo de operación ya está en el perfil: quítalo para volver a capturarlo.');
      return;
    }
    cambiar('lineas', [...value.lineas, nueva]);
    setLinea(LINEA_VACIA);
  }

  const quitarLinea = (indice) => cambiar('lineas', value.lineas.filter((_, i) => i !== indice));

  return (
    <>
      <h3>Perfil transaccional</h3>
      <p className="form-note">
        Una línea por tipo de operación que el acreditado va a realizar. La Matriz PLD compara cada movimiento de caja
        con la línea de su tipo; en garantía líquida, con la de su tipo de garantía.
      </p>

      <div style={estiloGrid}>
        <Campo etiqueta="Tipo de operación">
          <select value={linea.tipoOperacion} onChange={setLineaCampo('tipoOperacion')} style={estiloInput}>
            {TIPOS_OPERACION.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Campo>
        {esGarantia(linea.tipoOperacion) && (
          <Campo etiqueta="Tipo de garantía">
            <select value={linea.tipoGarantia} onChange={setLineaCampo('tipoGarantia')} style={estiloInput}>
              {TIPOS_GARANTIA.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Campo>
        )}
        <Campo etiqueta="Periodicidad">
          <select value={linea.periodicidad} onChange={setLineaCampo('periodicidad')} style={estiloInput}>
            {PERIODICIDADES.map((o) => {
              const [v, t] = Array.isArray(o) ? o : [o, o];
              return (
                <option key={v} value={v}>
                  {t}
                </option>
              );
            })}
          </select>
        </Campo>
        <Campo etiqueta="Número de operaciones por mes">
          <input
            type="number"
            min="0"
            step="1"
            value={linea.numeroOperacionesMes}
            onChange={setLineaCampo('numeroOperacionesMes')}
            style={estiloInput}
          />
        </Campo>
        <Campo etiqueta={`Importe mensual (${value.moneda})`}>
          <input
            type="number"
            min="0"
            step="0.01"
            value={linea.importe}
            onChange={setLineaCampo('importe')}
            style={estiloInput}
          />
        </Campo>
        <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend>Formas de pago</legend>
          <span style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {FORMAS_PAGO.map(([v, t]) => (
              <label key={v} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input type="checkbox" checked={linea.formasPago.includes(v)} onChange={() => alternarForma(v)} /> {t}
              </label>
            ))}
          </span>
        </fieldset>
      </div>
      {aviso && (
        <p className="notice notice--warning" role="alert">
          {aviso}
        </p>
      )}
      <div className="form-actions">
        <button className="button button--secondary" type="button" onClick={agregarLinea}>
          Agregar al perfil
        </button>
      </div>

      {value.lineas.length === 0 ? (
        <p className="form-note">Sin líneas: el acreditado queda sin perfil transaccional.</p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Tipo de operación</th>
              <th>Periodicidad</th>
              <th>Operaciones</th>
              <th>Importe</th>
              <th>Formas de pago</th>
              <th aria-label="Acciones" />
            </tr>
          </thead>
          <tbody>
            {value.lineas.map((l, i) => (
              <tr key={claveLinea(l)}>
                <td>{i + 1}</td>
                <td>
                  {l.tipoOperacion}
                  {l.tipoGarantia ? ` · ${l.tipoGarantia}` : ''}
                </td>
                <td>{etiquetaPeriodicidad(l.periodicidad)}</td>
                <td>{l.numeroOperacionesMes}</td>
                <td>
                  {formatearMonto(Number(l.importe))} {value.moneda}
                </td>
                <td>{etiquetaFormas(l.formasPago)}</td>
                <td>
                  <button className="button button--quiet" type="button" onClick={() => quitarLinea(i)}>
                    Quitar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div style={estiloGrid}>
        <Campo etiqueta="Moneda del perfil">
          <select value={value.moneda} onChange={setPerfil('moneda')} style={estiloInput}>
            <option value="MXN">MXN</option>
            <option value="USD">USD</option>
          </select>
        </Campo>
        <Campo etiqueta={`Ingresos mensuales declarados (${value.moneda})`}>
          <input
            type="number"
            min="0"
            step="0.01"
            value={value.ingresosDeclarados}
            onChange={setPerfil('ingresosDeclarados')}
            style={estiloInput}
          />
        </Campo>
        <Campo etiqueta="Tipo">
          <SelectConOtro
            opciones={TIPOS_CREDITO}
            valor={value.tipoCredito}
            onCambiar={(v) => cambiar('tipoCredito', v)}
          />
        </Campo>
        <Campo etiqueta="Actividad económica">
          <SelectConOtro
            opciones={ACTIVIDADES_ECONOMICAS}
            valor={value.actividadEconomica}
            onCambiar={(v) => cambiar('actividadEconomica', v)}
          />
        </Campo>
        <Campo etiqueta="Destino de los recursos">
          <SelectConOtro
            opciones={DESTINOS_RECURSOS_PERFIL}
            valor={value.destinoRecursos}
            onCambiar={(v) => cambiar('destinoRecursos', v)}
          />
        </Campo>
      </div>
      <Campo etiqueta="Observaciones">
        <textarea
          value={value.observacionesEjecutivo}
          onChange={setPerfil('observacionesEjecutivo')}
          rows={3}
          style={estiloInput}
        />
      </Campo>
      <div style={estiloGrid}>
        <Campo etiqueta="¿Algún tercero obtendrá beneficios del crédito?">
          <SiNo
            nombre="terceroBeneficiario"
            valor={value.terceroBeneficiario}
            onCambiar={(v) => cambiar('terceroBeneficiario', v)}
          />
        </Campo>
        {value.terceroBeneficiario && (
          <Campo etiqueta="Tercero(s) que obtienen beneficios">
            <input
              value={value.tercerosBeneficiarios}
              onChange={setPerfil('tercerosBeneficiarios')}
              style={estiloInput}
            />
          </Campo>
        )}
        <Campo etiqueta="¿Algún tercero aportará regularmente recursos?">
          <SiNo
            nombre="terceroAportaRecursos"
            valor={value.terceroAportaRecursos}
            onCambiar={(v) => cambiar('terceroAportaRecursos', v)}
          />
        </Campo>
        {value.terceroAportaRecursos && (
          <Campo etiqueta="Nombre del tercero(s) que aporta los recursos">
            <input
              value={value.tercerosAportanRecursos}
              onChange={setPerfil('tercerosAportanRecursos')}
              style={estiloInput}
            />
          </Campo>
        )}
        <Campo etiqueta="¿Pretende realizar prepagos o pagar anticipadamente el crédito?">
          <SiNo
            nombre="pretendePrepagos"
            valor={value.pretendePrepagos}
            onCambiar={(v) => cambiar('pretendePrepagos', v)}
          />
        </Campo>
      </div>
    </>
  );
}
