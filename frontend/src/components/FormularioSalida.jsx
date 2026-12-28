import { useState } from 'react';
import { useDatos } from '../datos/contexto';
import { fechaLocal, formatoPesos } from '../datos/dominio';
import { useGuardar } from './useGuardar';
import { Campo, Cantidad, Casilla, MensajeError } from './ui';

// Sirve para la salida y, después, para completar lo que quedó sin devolver.
export default function FormularioSalida({ contrato, cliente, saldo, onListo }) {
  const { datos, repo } = useDatos();
  const yaSalio = contrato.estado === 'terminado';
  const entrega = contrato.entrega || { llaves: 0 };
  const camaras = datos.camaras.filter(c => contrato.camaras?.includes(c.id));
  const [fecha, setFecha] = useState(fechaLocal);
  const [d, setD] = useState({ llaves: entrega.llaves, nota: '', ...contrato.devolucion, camarasQuitadas: [] });
  const { guardando, error, guardar } = useGuardar();
  const nombre = cliente?.nombre || 'El cliente';
  const faltan = entrega.llaves - d.llaves;
  const pendiente = [
    faltan > 0 && (faltan === 1 ? 'una llave' : `${faltan} llaves`),
    camaras.length > d.camarasQuitadas.length && 'quitarle el acceso a la cámara',
  ].filter(Boolean).join(' y ');

  function enviar(e) {
    e.preventDefault();
    guardar(() => (yaSalio ? repo.actualizarDevolucion(contrato.id, d) : repo.terminarContrato(contrato.id, fecha, d)), onListo);
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={enviar}>
      {!yaSalio && saldo.total > 0 && (
        <p className="bg-alerta-claro rounded-xl p-4">
          <strong className="text-alerta">{nombre} tiene {formatoPesos(saldo.total)} sin pagar.</strong> Si sale así, la deuda sigue en Cobros.
        </p>
      )}
      {!yaSalio && (
        <Campo titulo="Fecha de salida">
          <input type="date" required min={contrato.fechaInicio} className="campo" value={fecha} onChange={e => setFecha(e.target.value)} />
        </Campo>
      )}
      {entrega.llaves > 0
        ? <Cantidad titulo="Llaves que devolvió" ayuda={`Se le entregaron ${entrega.llaves}`} max={entrega.llaves} valor={d.llaves} onCambiar={llaves => setD(x => ({ ...x, llaves }))} />
        : <p className="text-suave">No hay llaves anotadas para este cliente.</p>}
      {camaras.map(c => (
        <Casilla key={c.id} marcada={d.camarasQuitadas.includes(c.id)}
          onCambiar={si => setD(x => ({ ...x, camarasQuitadas: si ? [...x.camarasQuitadas, c.id] : x.camarasQuitadas.filter(id => id !== c.id) }))}>
          <span className="font-semibold">Ya le quité la cámara {c.nombre}</span>
          <span className="block text-sm text-suave">En Canny Cam, deja de compartírsela. Si tenía la clave, cámbiala: afecta a todos los que usan esa cámara.</span>
        </Casilla>
      ))}
      <Campo titulo="Nota (opcional)">
        <input className="campo" value={d.nota} onChange={e => setD(x => ({ ...x, nota: e.target.value }))} />
      </Campo>
      {pendiente && <p>Queda pendiente: {pendiente}. Lo verás en la pantalla de Puestos hasta que lo completes.</p>}
      <MensajeError>{error}</MensajeError>
      <button disabled={guardando} className="boton boton-principal">{guardando ? 'Guardando…' : yaSalio ? 'Guardar' : 'Registrar salida y liberar puesto'}</button>
    </form>
  );
}
