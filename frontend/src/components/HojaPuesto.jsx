import { useState } from 'react';
import { ArrowLeftRight, Cctv, KeyRound, LogOut, MessageCircle, Pencil, Phone } from 'lucide-react';
import { useDatos } from '../datos/contexto';
import { NOMBRE, camarasPorQuitar, cuotasDe, enlaceWhatsApp, fechaCorta, formatoPesos, formatoPlaca, precioActual, textoPuestos } from '../datos/dominio';
import FormularioCobro from './FormularioCobro';
import FormularioContrato from './FormularioContrato';
import FormularioSalida from './FormularioSalida';
import VistaCamara, { AccesoCamara } from './VistaCamara';
import { useGuardar } from './useGuardar';
import { Campo, Hoja, MensajeError, Placa } from './ui';

const TITULOS = {
  cobrar: 'Cobrar', editar: 'Editar datos', mover: 'Cambiar de puesto', salida: 'Registrar salida', camara: 'Cámara', recibir: 'Recibir carro',
};

export default function HojaPuesto({ puesto, puestos, vistaInicial, onCerrar }) {
  const [vista, setVista] = useState(vistaInicial);
  const { contrato } = puesto;
  const volver = () => setVista('ficha');
  const titulo = vista === 'ficha' || !TITULOS[vista] ? `Puesto ${puesto.numero}` : `${TITULOS[vista]}, puesto ${puesto.numero}`;

  let contenido;
  if (vista === 'camara') contenido = <CamarasDelPuesto puesto={puesto} />;
  else if (!contrato) {
    contenido = vista === 'recibir'
      ? <FormularioContrato puesto={puesto} onListo={volver} />
      : <Libre onRecibir={() => setVista('recibir')} onCamara={() => setVista('camara')} />;
  } else if (vista === 'cobrar') contenido = <FormularioCobro contrato={contrato} cliente={puesto.cliente} onListo={volver} />;
  else if (vista === 'editar') contenido = <FormularioContrato puesto={puesto} onListo={volver} />;
  else if (vista === 'mover') contenido = <Mover puesto={puesto} puestos={puestos} onListo={onCerrar} />;
  else if (vista === 'salida') contenido = <FormularioSalida contrato={contrato} cliente={puesto.cliente} saldo={puesto.saldo} onListo={onCerrar} />;
  else contenido = <Ficha puesto={puesto} onVer={setVista} />;

  return <Hoja titulo={titulo} onCerrar={onCerrar}>{contenido}</Hoja>;
}

function CamarasDelPuesto({ puesto }) {
  if (!puesto.camaras.length) return <p className="text-suave">Ninguna cámara ve este puesto. Agrégala en la sección Cámaras y marca los puestos que ve.</p>;
  return puesto.camaras.map(c => (
    <section key={c.id} className="flex flex-col gap-4">
      <div>
        <h3 className="text-lg font-extrabold">{c.nombre}</h3>
        <p className="text-suave">Ve {textoPuestos(c.puestos)}.</p>
      </div>
      {puesto.contrato && <AccesoCamara camara={c} contrato={puesto.contrato} cliente={puesto.cliente} />}
      <VistaCamara camara={c} />
    </section>
  ));
}

function Libre({ onRecibir, onCamara }) {
  return (
    <>
      <p className="text-suave">Este puesto está libre.</p>
      <button onClick={onRecibir} className="boton boton-principal">Recibir carro</button>
      <button onClick={onCamara} className="boton boton-secundario"><Cctv size={20} aria-hidden />Cámara del puesto</button>
    </>
  );
}

function mensajeDeCobro(puesto) {
  const { cliente, contrato, saldo } = puesto;
  const cuotas = saldo.pendientes.map(c => c.etiqueta.toLowerCase()).join(', ');
  return `Hola ${cliente?.nombre || ''}, te escribo de ${NOMBRE}. Tienes pendiente ${formatoPesos(saldo.total)} (${cuotas}) del puesto ${contrato.puesto}, placa ${formatoPlaca(contrato.vehiculoId)}. Gracias.`;
}

function Ficha({ puesto, onVer }) {
  const { cliente, vehiculo, contrato, saldo } = puesto;
  const telefono = (cliente?.telefono || '').replace(/[^\d+]/g, '');
  const whatsapp = enlaceWhatsApp(telefono, saldo.total ? mensajeDeCobro(puesto) : `Hola ${cliente?.nombre || ''}, te escribo de ${NOMBRE}.`);
  const cuotas = cuotasDe(contrato).reverse();
  const entrega = [
    contrato.entrega?.llaves ? `${contrato.entrega.llaves} ${contrato.entrega.llaves === 1 ? 'llave' : 'llaves'}` : '',
    contrato.camaras?.length ? 'acceso a la cámara' : '',
  ].filter(Boolean).join(' y ');
  const debe = saldo.vencidas.length > 0;
  const accion = 'flex items-center gap-3 min-h-12 w-full text-left font-semibold px-1 rounded hover:bg-piso';

  return (
    <>
      <div className="flex flex-col items-start gap-2">
        <Placa placa={contrato.vehiculoId} className="text-4xl" />
        <p className="text-2xl font-extrabold leading-tight mt-1">{cliente?.nombre || 'Sin nombre'}</p>
        <p className="text-suave">
          {[vehiculo?.tipo === 'camioneta' ? 'Camioneta' : 'Automóvil', vehiculo?.color, cliente?.telefono].filter(Boolean).join(', ')}
        </p>
      </div>

      {telefono && (
        <div className="grid grid-cols-2 gap-2">
          <a href={`tel:${telefono}`} className="boton boton-secundario"><Phone size={20} aria-hidden />Llamar</a>
          {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="boton boton-secundario"><MessageCircle size={20} aria-hidden />WhatsApp</a>}
        </div>
      )}

      <section className={`rounded-xl p-4 flex flex-col gap-3 ${debe ? 'bg-alerta-claro' : saldo.total ? 'bg-piso' : 'bg-bien-claro'}`}>
        <div>
          <p className={`text-lg font-extrabold ${debe ? 'text-alerta' : saldo.total ? '' : 'text-bien'}`}>
            {debe ? `Debe ${formatoPesos(saldo.totalVencido)}` : saldo.total ? `Por cobrar ${formatoPesos(saldo.total)}` : 'Está al día'}
          </p>
          <p>
            {debe && `Venció el ${fechaCorta(saldo.vencidas[0].vence)}.`}
            {!debe && saldo.total > 0 && `Vence el ${fechaCorta(saldo.pendientes[0].vence)}.`}
            {!saldo.total && (cuotas.length ? `Pagado hasta el ${fechaCorta(cuotas[0].vence)}.` : `Se cobra desde el ${fechaCorta(contrato.fechaInicio)}.`)}
          </p>
        </div>
        {saldo.total > 0 && <button onClick={() => onVer('cobrar')} className="boton boton-principal">Cobrar</button>}
      </section>

      <div className="flex flex-col">
        <button onClick={() => onVer('camara')} className={accion}><Cctv size={22} aria-hidden className="text-senal" />Ver cámara</button>
        <button onClick={() => onVer('editar')} className={accion}><Pencil size={22} aria-hidden className="text-senal" />Editar datos</button>
        <button onClick={() => onVer('mover')} className={accion}><ArrowLeftRight size={22} aria-hidden className="text-senal" />Cambiar de puesto</button>
        <button onClick={() => onVer('salida')} className={accion}><LogOut size={22} aria-hidden className="text-senal" />Registrar salida</button>
      </div>

      <div className="border-t border-linea pt-4 flex flex-col gap-3">
        <p className="flex gap-3 px-1">
          <KeyRound size={22} aria-hidden className="text-suave shrink-0" />
          {entrega ? `Tiene ${entrega}.` : 'No se le ha entregado llave ni acceso a la cámara.'}
        </p>
        <details>
          <summary className="font-semibold min-h-11 flex items-center px-1 text-senal underline">Contrato y cuotas</summary>
          <p className="text-suave px-1 mb-2">
            Desde el {fechaCorta(contrato.fechaInicio)}, {formatoPesos(precioActual(contrato))} por {contrato.duracion === 'mes' ? 'mes' : 'día'}.
          </p>
          <ul className="divide-y divide-linea px-1">
            {cuotas.map(c => (
              <li key={c.n} className="py-2 flex justify-between gap-3">
                <span>{c.etiqueta}</span>
                <span className={`font-semibold ${c.pagoId ? 'text-bien' : c.vencida ? 'text-alerta' : 'text-suave'}`}>
                  {c.pagoId ? 'Pagada' : c.vencida ? 'Vencida' : 'Por cobrar'}
                </span>
              </li>
            ))}
          </ul>
        </details>
      </div>
    </>
  );
}

function Mover({ puesto, puestos, onListo }) {
  const { datos, repo } = useDatos();
  const [destino, setDestino] = useState('');
  const { guardando, error, guardar } = useGuardar();
  const otro = puestos.find(p => p.numero === Number(destino));
  const cambios = otro ? [[puesto, otro.numero], [otro, puesto.numero]].filter(([p]) => p.contrato) : [];
  return (
    <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); guardar(() => repo.moverContrato(puesto.contrato.id, Number(destino)), onListo); }}>
      <Campo titulo={`¿A qué puesto pasa ${puesto.cliente?.nombre || 'el cliente'}?`}>
        <select required className="campo" value={destino} onChange={e => setDestino(e.target.value)}>
          <option value="">Elegir puesto</option>
          {puestos.filter(p => p.numero !== puesto.numero).map(p => (
            <option key={p.numero} value={p.numero}>{p.numero}, {p.contrato ? `ocupado por ${p.cliente?.nombre}` : 'libre'}</option>
          ))}
        </select>
      </Campo>
      {otro?.contrato && <p>Ese puesto está ocupado: {otro.cliente?.nombre} pasará al {puesto.numero}.</p>}
      {cambios.map(([p, a]) => {
        const sobran = camarasPorQuitar({ ...p.contrato, puesto: a }, datos.camaras);
        return sobran.length > 0 && (
          <p key={p.numero}>{p.cliente?.nombre} ve la cámara {sobran.map(c => c.nombre).join(' y ')}, que no muestra el puesto {a}. Quedará pendiente quitársela.</p>
        );
      })}
      <MensajeError>{error}</MensajeError>
      <button disabled={guardando || !destino} className="boton boton-principal">{otro?.contrato ? 'Intercambiar puestos' : 'Cambiar de puesto'}</button>
    </form>
  );
}
