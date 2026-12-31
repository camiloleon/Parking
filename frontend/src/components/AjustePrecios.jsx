import { useState } from 'react';
import { useDatos } from '../datos/contexto';
import {
  cambioProgramado, cambiosDeTarifa, fechaCorta, fechaLocal, formatoPesos, planDePrecios, primeraVigencia, sumarMeses, tarifaEn, ultimaVigencia,
} from '../datos/dominio';
import { useGuardar } from './useGuardar';
import { Campo, CampoDinero, Etiqueta, Hoja, MensajeError } from './ui';

const VALORES = [['auto', 'mes', 'Automóvil, mes'], ['camioneta', 'mes', 'Camioneta, mes'], ['auto', 'dia', 'Automóvil, día'], ['camioneta', 'dia', 'Camioneta, día']];

const vistoDe = datos => ({
  cambios: cambiosDeTarifa(datos),
  precios: Object.fromEntries(datos.contratos.filter(c => c.estado === 'activo').map(c => [c.id, c.precios])),
});

// Los precios de hoy, el cambio que viene y el botón para subirlos.
export default function AjustePrecios() {
  const { datos, repo } = useDatos();
  const [abierto, setAbierto] = useState(false);
  const { guardando, error, guardar } = useGuardar();
  const cambios = cambiosDeTarifa(datos);
  const actual = tarifaEn(cambios, fechaLocal());
  const programado = cambioProgramado(cambios);
  return (
    <>
      <dl className="w-full grid grid-cols-2 gap-x-4 gap-y-3">
        {VALORES.map(([tipo, duracion, nombre]) => (
          <div key={nombre}>
            <dt className="text-sm text-suave">{nombre}</dt>
            <dd className="cifra text-lg">{formatoPesos(actual[tipo][duracion])}</dd>
            {programado && programado[tipo][duracion] !== actual[tipo][duracion] && <dd className="text-sm font-semibold text-marca">Pasa a {formatoPesos(programado[tipo][duracion])}</dd>}
          </div>
        ))}
      </dl>
      {programado && <p role="status" className="w-full bg-marca-claro rounded-xl px-4 py-3">Los precios nuevos rigen desde el <strong>{fechaCorta(programado.desde)}</strong>. Cada cliente los paga desde su primera cuota a partir de ese día.</p>}
      <MensajeError>{error}</MensajeError>
      <div className="flex flex-wrap gap-2">
        <button className="boton boton-principal" onClick={() => setAbierto(true)}>{programado ? 'Corregir el cambio' : 'Cambiar precios'}</button>
        {programado && (
          <button disabled={guardando} className="boton boton-secundario" onClick={() => guardar(() => repo.cancelarCambioDePrecios(vistoDe(datos)))}>
            {guardando ? 'Cancelando…' : 'Cancelar el cambio'}
          </button>
        )}
      </div>
      {abierto && <Hoja titulo="Cambiar precios" onCerrar={() => setAbierto(false)}><FormularioPrecios onListo={() => setAbierto(false)} /></Hoja>}
    </>
  );
}

function FormularioPrecios({ onListo }) {
  const { datos, repo } = useDatos();
  const hoy = fechaLocal();
  const [visto] = useState(() => vistoDe(datos));
  const programado = cambioProgramado(visto.cambios);
  const [tarifa, setTarifa] = useState(programado || tarifaEn(visto.cambios, hoy));
  const [desde, setDesde] = useState(programado?.desde || primeraVigencia(sumarMeses(hoy, 1)));
  const [elegidos, setElegidos] = useState({});
  const { guardando, error, guardar } = useGuardar();
  const fechaValida = desde >= primeraVigencia(hoy) && desde <= ultimaVigencia(hoy);
  const plan = planDePrecios(datos, tarifa, fechaValida ? desde : hoy, elegidos, hoy);
  const cambian = plan.filter(p => p.nuevo !== p.actual).length;
  const vigente = tarifaEn(visto.cambios, hoy);
  const raros = VALORES.filter(([t, d]) => tarifa[t][d] && (tarifa[t][d] < vigente[t][d] || tarifa[t][d] > vigente[t][d] * 2));
  const poner = (tipo, duracion) => valor => setTarifa(x => ({ ...x, [tipo]: { ...x[tipo], [duracion]: valor } }));

  function enviar(e) {
    e.preventDefault();
    const valores = Object.fromEntries(plan.filter(p => !p.particular || p.nuevo !== p.actual).map(p => [p.contrato.id, p.nuevo]));
    guardar(() => repo.cambiarPrecios({ desde, tarifa, valores }, visto), onListo);
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={enviar}>
      <div className="grid grid-cols-2 gap-3">
        {VALORES.map(([tipo, duracion, nombre]) => (
          <Campo key={nombre} titulo={nombre} ayuda={`Hoy ${formatoPesos(vigente[tipo][duracion])}`}>
            <CampoDinero required valor={tarifa[tipo][duracion]} onCambiar={poner(tipo, duracion)} />
          </Campo>
        ))}
      </div>
      {raros.length > 0 && <p role="status" className="bg-aviso-claro rounded-[.8rem] px-3 py-2">Revisa {raros.map(r => r[2].toLowerCase()).join(' y ')}: el precio baja o sube a más del doble.</p>}
      <Campo titulo="Rigen desde" ayuda={desde && desde <= hoy ? 'Las cuotas sin pagar que empezaron desde ese día también cambian.' : 'Lo que se deba de antes conserva su precio.'}>
        <input type="date" required min={primeraVigencia(hoy)} max={ultimaVigencia(hoy)} className="campo" value={desde} onChange={e => setDesde(e.target.value)} />
      </Campo>
      {plan.length > 0 && (
        <section>
          <h3 className="text-lg">Así queda cada carro</h3>
          <p className="text-sm text-suave">Quien paga el precio base pasa al nuevo. Quien tiene un precio particular lo conserva. Puedes cambiar cualquiera.</p>
          <ul className="divide-y divide-linea">
            {plan.map(p => (
              <li key={p.contrato.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold leading-snug">{p.contrato.puesto}. {p.cliente?.nombre || 'Sin nombre'}</p>
                  <p className="text-sm text-suave">{p.nuevo === p.actual ? 'Sigue igual' : `Desde su cuota del ${fechaCorta(p.primera)}`}</p>
                  {p.nuevo !== p.base && <Etiqueta tono="aviso">Precio particular</Etiqueta>}
                </div>
                <label className="w-32 shrink-0">
                  <span className="block text-sm text-suave">Hoy {formatoPesos(p.actual)}</span>
                  <span className="sr-only">Precio nuevo de {p.cliente?.nombre}</span>
                  <CampoDinero required valor={p.nuevo} onCambiar={valor => setElegidos(x => ({ ...x, [p.contrato.id]: valor }))} />
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-sm text-suave">Los clientes con acceso verán el precio nuevo y su fecha en cuanto guardes.</p>
      <MensajeError>{error}</MensajeError>
      <button disabled={guardando} className="boton boton-principal">
        {guardando ? 'Guardando…' : `Guardar${cambian ? `: ${cambian === 1 ? 'cambia un carro' : `cambian ${cambian} carros`}` : ''}`}
      </button>
    </form>
  );
}
