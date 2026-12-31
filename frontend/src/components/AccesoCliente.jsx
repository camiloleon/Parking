import { useState } from 'react';
import { Copy, MessageCircle, UserRound } from 'lucide-react';
import { useDatos } from '../datos/contexto';
import { enlaceWhatsApp, fechaCorta, fechaLocal, mensajeDeInvitacion } from '../datos/dominio';
import { useGuardar } from './useGuardar';
import { MensajeError } from './ui';

const enlaceDe = codigo => `${window.location.origin}${window.location.pathname}#/invitacion/${codigo}`;

// Quién puede ver la cuenta de este cliente, y cómo invitarlo.
export default function AccesoCliente({ cliente }) {
  const { datos, repo } = useDatos();
  const { guardando, error, guardar } = useGuardar();
  const [quitar, setQuitar] = useState(false);
  const [copiado, setCopiado] = useState(false);
  if (!cliente) return null;
  const cuentas = datos.accesos.filter(a => a.activo && a.clienteId === cliente.id);
  // eslint-disable-next-line react-hooks/purity -- la invitación vence en días: basta la hora del último dibujo.
  const invitacion = datos.invitaciones.find(i => i.clienteId === cliente.id && i.estado === 'abierta' && i.venceEn > Date.now());
  const mensaje = invitacion && mensajeDeInvitacion(cliente.nombre, enlaceDe(invitacion.id));
  const whatsapp = invitacion && enlaceWhatsApp(cliente.telefono, mensaje);
  const invitar = () => guardar(() => repo.invitarCliente(cliente.id), () => setCopiado(false));

  return (
    <section className="border-t border-linea pt-4 flex flex-col gap-3">
      <h3 className="text-lg flex items-center gap-3"><UserRound size={22} aria-hidden className="text-suave" />Acceso del cliente</h3>
      {cuentas.length > 0
        ? <p>Ve su puesto y su cuenta con <strong className="break-all">{cuentas.map(a => a.id).join(', ')}</strong>.</p>
        : !invitacion && <p className="text-suave">Invítalo para que vea su puesto y su estado de cuenta, y pueda pedir el retiro.</p>}
      {invitacion && (
        <>
          <p>La invitación está lista. Sirve una vez y vence el {fechaCorta(fechaLocal(new Date(invitacion.venceEn)))}. Envíasela solo a {cliente.nombre}: quien la abra primero queda con el acceso.</p>
          {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="boton boton-principal"><MessageCircle size={20} aria-hidden />Enviar por WhatsApp</a>}
          <button className="boton boton-secundario" onClick={() => guardar(async () => { await navigator.clipboard.writeText(mensaje); setCopiado(true); })}><Copy size={20} aria-hidden />{copiado ? 'Copiada' : 'Copiar invitación'}</button>
        </>
      )}
      <MensajeError>{error}</MensajeError>
      {!invitacion && <button disabled={guardando} className="boton boton-secundario" onClick={invitar}>{guardando ? 'Guardando…' : cuentas.length ? 'Invitar otra cuenta' : 'Invitar al cliente'}</button>}
      {(cuentas.length > 0 || invitacion) && (quitar
        ? (
          <div className="bg-alerta-claro rounded-xl p-4 flex flex-col gap-3">
            <p>{cliente.nombre} deja de ver su cuenta en la app y la invitación deja de servir. Su contrato no cambia.</p>
            <button disabled={guardando} className="boton boton-alerta" onClick={() => guardar(() => repo.quitarAcceso(cliente.id), () => setQuitar(false))}>Quitar acceso</button>
            <button className="boton boton-secundario" onClick={() => setQuitar(false)}>Dejarlo como está</button>
          </div>
        )
        : <button className="min-h-11 self-start text-sm text-suave underline hover:text-alerta" onClick={() => setQuitar(true)}>{cuentas.length ? 'Quitar acceso' : 'Anular invitación'}</button>)}
    </section>
  );
}
