import { useState } from 'react';
import Modal from './Modal';
import { useGuardar } from './useGuardar';
import { useDatos } from '../datos/contexto';
import { METODOS_PAGO, fechaLocal, formatoPesos } from '../datos/dominio';
import { botonPrincipal, botonSecundario, campo, etiqueta } from './estilos';

export default function ModalPago({ contrato, cuotas, titulo, onCerrar }) {
  const { repo } = useDatos();
  const [fecha, setFecha] = useState(fechaLocal());
  const [metodo, setMetodo] = useState('efectivo');
  const { guardando, error, guardar } = useGuardar();
  const total = cuotas.reduce((s, c) => s + c.monto, 0);

  function enviar(e) {
    e.preventDefault();
    guardar(() => repo.registrarPagos(contrato.id, cuotas.map(c => c.n), { fecha, metodo }), onCerrar);
  }

  return (
    <Modal titulo="Registrar pago">
      <div className="text-sm text-gray-400">
        <p>{titulo}</p>
        <p>{cuotas.map(c => c.etiqueta).join(', ')}</p>
        <p className="text-2xl font-bold text-green-400 mt-1">{formatoPesos(total)}</p>
      </div>
      <form className="flex flex-col gap-4" onSubmit={enviar}>
        <label><span className={etiqueta}>Fecha del pago</span>
          <input type="date" max={fechaLocal()} required className={campo} value={fecha} onChange={e => setFecha(e.target.value)} /></label>
        <label><span className={etiqueta}>Medio de pago</span>
          <select className={`${campo} capitalize`} value={metodo} onChange={e => setMetodo(e.target.value)}>
            {METODOS_PAGO.map(m => <option key={m}>{m}</option>)}
          </select></label>
        {error && <p role="alert" className="text-red-400 text-sm">{error}</p>}
        <div className="flex gap-3">
          <button type="button" onClick={onCerrar} className={`${botonSecundario} flex-1`}>Cancelar</button>
          <button disabled={guardando} className={`${botonPrincipal} flex-1`}>{guardando ? 'Guardando…' : 'Registrar'}</button>
        </div>
      </form>
    </Modal>
  );
}
