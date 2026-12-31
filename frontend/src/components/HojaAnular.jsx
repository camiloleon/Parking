import { useState } from 'react';
import { useGuardar } from './useGuardar';
import { Campo, Hoja, MensajeError } from './ui';

export default function HojaAnular({ titulo, detalle, onAnular, onCerrar }) {
  const [motivo, setMotivo] = useState('');
  const { guardando, error, guardar } = useGuardar();
  return (
    <Hoja titulo={titulo} onCerrar={onCerrar}>
      <p>{detalle} Queda en el historial, marcado como anulado.</p>
      <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); guardar(() => onAnular(motivo), onCerrar); }}>
        <Campo titulo="¿Por qué lo anulas?">
          <input required className="campo" value={motivo} onChange={e => setMotivo(e.target.value)} />
        </Campo>
        <MensajeError>{error}</MensajeError>
        <button disabled={guardando} className="boton boton-alerta">Anular</button>
      </form>
    </Hoja>
  );
}
