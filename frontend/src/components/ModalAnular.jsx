import { useState } from 'react';
import Modal from './Modal';
import { useGuardar } from './useGuardar';
import { botonPrincipal, botonSecundario, campo, etiqueta } from './estilos';

export default function ModalAnular({ titulo, detalle, onAnular, onCerrar }) {
  const [motivo, setMotivo] = useState('');
  const { guardando, error, guardar } = useGuardar();
  return (
    <Modal titulo={titulo}>
      <p className="text-sm text-gray-400">{detalle} Queda en el historial como anulado.</p>
      <form className="flex flex-col gap-4" onSubmit={e => { e.preventDefault(); guardar(() => onAnular(motivo), onCerrar); }}>
        <label><span className={etiqueta}>Motivo</span>
          <input autoFocus className={campo} value={motivo} onChange={e => setMotivo(e.target.value)} /></label>
        {error && <p role="alert" className="text-red-400 text-sm">{error}</p>}
        <div className="flex gap-3">
          <button type="button" onClick={onCerrar} className={`${botonSecundario} flex-1`}>Volver</button>
          <button disabled={guardando} className={`${botonPrincipal} flex-1`}>Anular</button>
        </div>
      </form>
    </Modal>
  );
}
