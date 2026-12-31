import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { useDatos } from '../datos/contexto';
import { MAX_ADELANTO, MEDIOS, NOMBRE, enlaceWhatsApp, fechaCorta, fechaLocal, formatoPesos, formatoPlaca, primeraFechaAnotable, proximasCuotas, saldoDe } from '../datos/dominio';
import { useGuardar } from './useGuardar';
import { Campo, Cantidad, Casilla, MensajeError, Opciones } from './ui';

export default function FormularioCobro({ contrato, cliente, onListo }) {
  const { repo } = useDatos();
  const { pendientes, vencidas } = saldoDe(contrato);
  const [elegidas, setElegidas] = useState(() => (vencidas.length ? vencidas : pendientes.slice(0, 1)).map(c => c.n));
  const [metodo, setMetodo] = useState('efectivo');
  const [fecha, setFecha] = useState(fechaLocal);
  const [recibo, setRecibo] = useState(null);
  const { guardando, error, guardar } = useGuardar();
  const puedeAdelantar = contrato.estado === 'activo';
  const porMes = contrato.duracion === 'mes';
  // Quien está al día solo puede pagar por adelantado: empieza con una cuota.
  const [adelanto, setAdelanto] = useState(puedeAdelantar && !pendientes.length ? 1 : 0);
  const adelantadas = proximasCuotas(contrato, adelanto);
  const cuotas = [...pendientes.filter(c => elegidas.includes(c.n)), ...adelantadas];
  const total = cuotas.reduce((s, c) => s + c.monto, 0);

  function enviar(e) {
    e.preventDefault();
    const detalle = cuotas.map(c => c.etiqueta.toLowerCase()).join(', ');
    guardar(() => repo.registrarPagos(contrato.id, cuotas.map(c => c.n), { fecha, metodo }), () => setRecibo({ total, detalle }));
  }

  if (recibo) {
    const enlace = enlaceWhatsApp(cliente?.telefono, `Hola ${cliente?.nombre || ''}, recibimos tu pago de ${formatoPesos(recibo.total)} (${recibo.detalle}) el ${fechaCorta(fecha)}, por el puesto ${contrato.puesto}, placa ${formatoPlaca(contrato.vehiculoId)}. Gracias, ${NOMBRE}.`);
    return (
      <>
        <div role="status" className="bg-bien-claro rounded-xl p-4">
          <p className="text-bien text-lg font-bold">Pago de {formatoPesos(recibo.total)} registrado</p>
          <p>{cliente?.nombre}, {recibo.detalle}.</p>
        </div>
        {enlace && <a href={enlace} target="_blank" rel="noopener noreferrer" className="boton boton-secundario"><MessageCircle size={20} aria-hidden />Enviar recibo por WhatsApp</a>}
        <button onClick={onListo} className="boton boton-principal">Listo</button>
      </>
    );
  }

  if (!pendientes.length && !puedeAdelantar) return <p className="text-suave">{cliente?.nombre} está al día: no hay cuotas por cobrar.</p>;

  return (
    <form className="flex flex-col gap-5" onSubmit={enviar}>
      {!pendientes.length && <p className="text-bien font-semibold">{cliente?.nombre} está al día. Puede adelantar {porMes ? 'meses' : 'días'}.</p>}
      {pendientes.length > 0 && <fieldset>
        <legend className="font-semibold">¿Qué está pagando {cliente?.nombre}?</legend>
        <div className="divide-y divide-linea">
          {pendientes.map(c => (
            <Casilla key={c.n} marcada={elegidas.includes(c.n)}
              onCambiar={si => setElegidas(x => (si ? [...x, c.n] : x.filter(n => n !== c.n)))}>
              <span className="flex justify-between gap-3 py-2">
                <span>{c.etiqueta} <span className={`block text-sm ${c.vencida ? 'text-alerta font-semibold' : 'text-suave'}`}>
                  {c.vencida ? 'Venció' : 'Vence'} el {fechaCorta(c.vence)}</span></span>
                <span className="font-semibold">{formatoPesos(c.monto)}</span>
              </span>
            </Casilla>
          ))}
        </div>
      </fieldset>}
      {puedeAdelantar && (
        <div>
          <Cantidad titulo={porMes ? 'Meses siguientes' : 'Días siguientes'} max={MAX_ADELANTO[contrato.duracion]} valor={adelanto} onCambiar={setAdelanto} />
          <ul>
            {adelantadas.map(c => (
              <li key={c.n} className="flex justify-between gap-3 py-1.5"><span>{c.etiqueta}</span><span className="font-semibold">{formatoPesos(c.monto)}</span></li>
            ))}
          </ul>
        </div>
      )}
      <Opciones titulo="¿Cómo pagó?" valor={metodo} opciones={MEDIOS} onCambiar={setMetodo} />
      <Campo titulo="Fecha del pago">
        <input type="date" required min={primeraFechaAnotable()} max={fechaLocal()} className="campo" value={fecha} onChange={e => setFecha(e.target.value)} />
      </Campo>
      <MensajeError>{error}</MensajeError>
      <button disabled={guardando || !cuotas.length} className="boton boton-principal text-lg">
        {guardando ? 'Guardando…' : cuotas.length ? `Cobrar ${formatoPesos(total)}` : 'Elige una cuota'}
      </button>
    </form>
  );
}
