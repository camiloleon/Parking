import { useState } from 'react';
import { useDatos } from '../datos/contexto';
import { fechaCorta, formatoPesos, formatoPlaca, saldoDe } from '../datos/dominio';
import AccesoCliente from './AccesoCliente';
import FormularioCobro from './FormularioCobro';
import { useGuardar } from './useGuardar';
import { Hoja, MensajeError } from './ui';

// Un cliente que ya salió: cómo quedó, cobrarle o deshacer la salida.
export default function HojaSalida({ contratoId, onCerrar }) {
  const { datos, repo } = useDatos();
  const [vista, setVista] = useState('ficha');
  const { guardando, error, guardar } = useGuardar();
  const contrato = datos.contratos.find(c => c.id === contratoId);
  const cliente = datos.clientes.find(c => c.id === contrato.clienteId);
  const debe = saldoDe(contrato).total;
  const { entrega, devolucion } = contrato;

  if (vista === 'cobrar') {
    return <Hoja titulo={`Cobrar a ${cliente?.nombre}`} onCerrar={onCerrar}><FormularioCobro contrato={contrato} cliente={cliente} onListo={() => setVista('ficha')} /></Hoja>;
  }
  if (vista === 'deshacer') {
    return (
      <Hoja titulo="Deshacer salida" onCerrar={onCerrar}>
        <p>{cliente?.nombre} vuelve al puesto {contrato.puesto} con su mismo contrato y sus pagos, y se le sigue cobrando desde donde iba. Las llaves que se le entregaron quedan otra vez a su cargo.</p>
        <p className="text-suave">Úsalo solo si la salida se registró por error. Si ya le quitaste una cámara, vuelve a compartírsela.</p>
        <MensajeError>{error}</MensajeError>
        <button disabled={guardando} className="boton boton-principal" onClick={() => guardar(() => repo.deshacerSalida(contratoId), onCerrar)}>{guardando ? 'Guardando…' : 'Deshacer salida'}</button>
      </Hoja>
    );
  }
  return (
    <Hoja titulo={cliente?.nombre || 'Sin nombre'} onCerrar={onCerrar}>
      <p>Placa {formatoPlaca(contrato.vehiculoId)}. Estuvo en el puesto {contrato.puesto} desde el {fechaCorta(contrato.fechaInicio)} hasta el {fechaCorta(contrato.fechaFin)}.</p>
      {entrega?.llaves > 0 && <p>Devolvió {devolucion?.llaves || 0} de {entrega.llaves} {entrega.llaves === 1 ? 'llave' : 'llaves'}.</p>}
      {devolucion?.nota && <p>Nota: {devolucion.nota}</p>}
      {debe > 0
        ? <><p className="text-alerta font-semibold">Quedó debiendo {formatoPesos(debe)}.</p><button className="boton boton-principal" onClick={() => setVista('cobrar')}>Cobrar</button></>
        : <p className="text-bien font-semibold">No debe nada.</p>}
      <button className="boton boton-secundario" onClick={() => setVista('deshacer')}>Deshacer salida</button>
      <AccesoCliente cliente={cliente} />
    </Hoja>
  );
}
