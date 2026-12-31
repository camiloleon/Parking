import { useState } from 'react';
import { ClipboardPen, Copy, Link2, MessageCircle } from 'lucide-react';
import { useDatos } from '../datos/contexto';
import { cambiosDeTarifa, compartirPorWhatsApp, fechaCorta, fechaLocal, formatoPesos, formatoPlaca, mensajeDeRegistro, tarifaEn } from '../datos/dominio';
import { useGuardar } from './useGuardar';
import { Campo, CampoDinero, MensajeError } from './ui';

// Las dos formas de recibir un carro.
export function ComoRecibir({ onRegistrar, onEnlace }) {
  const opciones = [
    [onEnlace, <Link2 key="e" size={24} />, 'Enviarle un enlace', 'El cliente escribe sus datos, acepta el valor y avisa el pago. Tú lo revisas y le entregas la llave.'],
    [onRegistrar, <ClipboardPen key="r" size={24} />, 'Registrarlo yo', 'Escribes la placa, el dueño y el valor.'],
  ];
  return opciones.map(([accion, icono, titulo, texto]) => (
    <button key={titulo} onClick={accion} className="flex items-center gap-4 text-left p-4 rounded-2xl border-[1.5px] border-borde hover:bg-marca-claro">
      <span aria-hidden className="size-12 shrink-0 grid place-items-center rounded-xl bg-marca-claro text-marca">{icono}</span>
      <span><span className="block font-semibold text-lg">{titulo}</span><span className="block text-suave">{texto}</span></span>
    </button>
  ));
}

export function CrearEnlace({ numero, onListo }) {
  const { datos, repo } = useDatos();
  const ajuste = id => datos.ajustes.find(a => a.id === id)?.texto || '';
  const cambios = cambiosDeTarifa(datos);
  const base = fecha => { const t = tarifaEn(cambios, fecha || fechaLocal()); return { auto: t.auto.mes, camioneta: t.camioneta.mes }; };
  const [f, setF] = useState(() => ({ ...base(), fechaInicio: fechaLocal() }));
  // Un precio que no se haya tocado sigue al precio base del día en que empieza.
  const ponerInicio = fechaInicio => setF(x => {
    const [antes, ahora] = [base(x.fechaInicio), base(fechaInicio)];
    return { fechaInicio, auto: x.auto === antes.auto ? ahora.auto : x.auto, camioneta: x.camioneta === antes.camioneta ? ahora.camioneta : x.camioneta };
  });
  const siguiente = cambios.find(c => c.desde > f.fechaInicio);
  const { guardando, error, guardar } = useGuardar();
  const comoPagar = ajuste('cobro');
  return (
    <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); guardar(() => repo.abrirRegistro(numero, { ...f, comoPagar, contacto: ajuste('contacto') }), onListo); }}>
      <p>El cliente verá el valor del mes según su vehículo.</p>
      <div className="grid grid-cols-2 gap-3">
        {[['auto', 'Automóvil'], ['camioneta', 'Camioneta']].map(([t, texto]) => (
          <Campo key={t} titulo={texto}><CampoDinero required valor={f[t]} onCambiar={v => setF(x => ({ ...x, [t]: v }))} /></Campo>
        ))}
      </div>
      <Campo titulo="Se cobra desde"><input type="date" required className="campo" value={f.fechaInicio} onChange={e => ponerInicio(e.target.value)} /></Campo>
      {siguiente && <p className="bg-marca-claro rounded-xl px-4 py-3">El precio base cambia el {fechaCorta(siguiente.desde)}. El cliente lo verá en el enlace, si le das el precio base.</p>}
      {comoPagar
        ? <p className="text-suave">Le diremos que pague así: {comoPagar}</p>
        : <p className="bg-aviso-claro rounded-xl px-4 py-3">Todavía no has guardado los datos para pagar. Escríbelos en “Más” antes de crear el enlace, para que el cliente sepa a dónde pagar.</p>}
      <MensajeError>{error}</MensajeError>
      <button disabled={guardando} className="boton boton-principal">{guardando ? 'Creando…' : 'Crear enlace'}</button>
    </form>
  );
}

// Un puesto con un enlace enviado, o con un registro que ya se puede revisar.
export function RegistroPendiente({ registro, ocupado, onRevisar }) {
  const { repo } = useDatos();
  const { guardando, error, guardar } = useGuardar();
  const [anular, setAnular] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const { datos, estado, pago, tarifas } = registro;
  const mensaje = mensajeDeRegistro(registro.puesto, `${window.location.origin}${window.location.pathname}#/registro/${registro.id}`);
  return (
    <section className="bg-aviso-claro rounded-2xl p-4 flex flex-col gap-3">
      {estado === 'lleno'
        ? (
          <>
            <p><strong>{datos.nombre} se registró para este puesto.</strong> Placa {formatoPlaca(datos.placa)}. {pago ? `Dice que pagó ${formatoPesos(tarifas[datos.tipo])} por ${pago}.` : 'Todavía no avisa que pagó.'}</p>
            {ocupado ? <p>El puesto ya está ocupado. Anula este registro y envíale un enlace para otro puesto.</p>
              : <button className="boton boton-principal" onClick={onRevisar}>Revisar y recibir</button>}
          </>
        )
        : (
          <>
            <p><strong>El enlace está listo.</strong> Vence el {fechaCorta(fechaLocal(new Date(registro.venceEn)))}. Envíaselo solo al cliente: sirve para la primera persona que lo llene.</p>
            <a href={compartirPorWhatsApp(mensaje)} target="_blank" rel="noopener noreferrer" className="boton boton-principal"><MessageCircle size={20} aria-hidden />Enviar por WhatsApp</a>
            <button className="boton boton-secundario" onClick={() => guardar(async () => { await navigator.clipboard.writeText(mensaje); setCopiado(true); })}><Copy size={20} aria-hidden />{copiado ? 'Copiado' : 'Copiar mensaje'}</button>
          </>
        )}
      <MensajeError>{error}</MensajeError>
      {anular
        ? <button disabled={guardando} className="boton boton-alerta" onClick={() => guardar(() => repo.anularRegistro(registro.id))}>Sí, anular</button>
        : <button className="min-h-11 self-start text-sm underline hover:text-alerta" onClick={() => setAnular(true)}>{estado === 'lleno' ? 'Anular este registro' : 'Anular el enlace'}</button>}
    </section>
  );
}
