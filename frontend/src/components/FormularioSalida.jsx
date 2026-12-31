import { useState } from 'react';
import { useDatos } from '../datos/contexto';
import { adelantoSinUsar, fechaLocal, formatoPesos, saldoDe } from '../datos/dominio';
import { ErrorDeNegocio } from '../datos/repositorio';
import { useGuardar } from './useGuardar';
import { Campo, Cantidad, Casilla, MensajeError, Opciones } from './ui';

// Sirve para la salida y, después, para completar lo que quedó sin devolver.
export default function FormularioSalida({ contrato, cliente, onListo }) {
  const { datos, repo } = useDatos();
  const yaSalio = contrato.estado === 'terminado';
  const entrega = contrato.entrega || { llaves: 0 };
  const camaras = datos.camaras.filter(c => contrato.camaras?.includes(c.id));
  const [fecha, setFecha] = useState(fechaLocal);
  // `llaves` empieza sin respuesta: darlas por devueltas esconde las que faltan.
  const [d, setD] = useState({ llaves: null, nota: '', ...contrato.devolucion, camarasQuitadas: [] });
  const { guardando, error, guardar } = useGuardar();
  const nombre = cliente?.nombre || 'El cliente';
  // La deuda depende del día en que se va, no del día en que se registra.
  const { total: debe } = saldoDe({ ...contrato, fechaFin: yaSalio ? contrato.fechaFin : fecha });
  const adelanto = yaSalio ? 0 : adelantoSinUsar(contrato, datos.pagos, fecha);
  const poner = llaves => setD(x => ({ ...x, llaves }));
  const una = entrega.llaves === 1;
  const sinRespuesta = entrega.llaves > 0 && d.llaves === null;
  const faltan = sinRespuesta ? 0 : entrega.llaves - d.llaves;
  const pendiente = [
    faltan > 0 && (faltan === 1 ? 'una llave' : `${faltan} llaves`),
    camaras.length > d.camarasQuitadas.length && 'quitarle el acceso a la cámara',
  ].filter(Boolean).join(' y ');

  function enviar(e) {
    e.preventDefault();
    guardar(() => {
      if (sinRespuesta) throw new ErrorDeNegocio(`Marca si devolvió ${una ? 'la llave' : 'las llaves'}.`);
      return yaSalio ? repo.actualizarDevolucion(contrato.id, d) : repo.terminarContrato(contrato.id, fecha, d);
    }, onListo);
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={enviar}>
      {!yaSalio && debe > 0 && (
        <p className="bg-alerta-claro rounded-xl p-4">
          <strong className="text-alerta">Con esa fecha de salida, {nombre} queda debiendo {formatoPesos(debe)}.</strong> Si sale así, la deuda sigue en Cobros.
        </p>
      )}
      {adelanto > 0 && (
        <p className="bg-aviso-claro rounded-xl p-4">
          <strong>{nombre} pagó {formatoPesos(adelanto)} por adelantado que no alcanza a usar.</strong> Si se lo devuelves, anula ese pago en Cobros.
        </p>
      )}
      {!yaSalio && (
        <Campo titulo="Fecha de salida">
          <input type="date" required min={contrato.fechaInicio} max={fechaLocal()} className="campo" value={fecha} onChange={e => setFecha(e.target.value)} />
        </Campo>
      )}
      {entrega.llaves > 0
        ? (
          <>
            <Opciones titulo={una ? '¿Devolvió la llave?' : `¿Devolvió las ${entrega.llaves} llaves?`} valor={d.llaves === null ? '' : faltan ? 'no' : 'si'}
              opciones={[['si', una ? 'Sí' : 'Sí, todas'], ['no', una ? 'No' : 'Faltan']]} onCambiar={v => poner(v === 'si' ? entrega.llaves : 0)} />
            {!una && faltan > 0 && <Cantidad titulo="Llaves que devolvió" ayuda={`Se le entregaron ${entrega.llaves}`} max={entrega.llaves} valor={d.llaves} onCambiar={poner} />}
          </>
        )
        : <p className="text-suave">No hay llaves anotadas para este cliente.</p>}
      {camaras.map(c => (
        <Casilla key={c.id} marcada={d.camarasQuitadas.includes(c.id)}
          onCambiar={si => setD(x => ({ ...x, camarasQuitadas: si ? [...x.camarasQuitadas, c.id] : x.camarasQuitadas.filter(id => id !== c.id) }))}>
          <span className="font-semibold">Ya le quité la cámara {c.nombre}</span>
          <span className="block text-sm text-suave">En Canny Cam, deja de compartírsela. Si tenía la clave, cámbiala: afecta a todos los que usan esa cámara.</span>
        </Casilla>
      ))}
      <Campo titulo="Nota (opcional)" ayuda="No escribas aquí nada que el cliente no deba saber: queda en su contrato.">
        <input className="campo" value={d.nota} onChange={e => setD(x => ({ ...x, nota: e.target.value }))} />
      </Campo>
      {pendiente && <p>Queda pendiente: {pendiente}. Lo verás en la pantalla de Puestos hasta que lo completes.</p>}
      <MensajeError>{error}</MensajeError>
      <button disabled={guardando} className="boton boton-principal">{guardando ? 'Guardando…' : yaSalio ? 'Guardar' : 'Registrar salida y liberar puesto'}</button>
    </form>
  );
}
