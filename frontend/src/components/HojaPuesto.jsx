import { useState } from 'react';
import { ArrowLeftRight, Cctv, KeyRound, LogOut, MessageCircle, Pencil, Phone } from 'lucide-react';
import { useDatos } from '../datos/contexto';
import {
  camarasPorQuitar, cuotasDe, deudaAnterior, enlaceWhatsApp, fechaCorta, formatoPesos, mensajeDeCobro, pagadoHasta, precioActual, precioProgramado, primeraCuotaDesde, registroDelPuesto,
  retiroPedido, textoPuestos,
} from '../datos/dominio';
import AccesoCliente from './AccesoCliente';
import Carro from './Carro';
import FormularioCobro from './FormularioCobro';
import FormularioContrato from './FormularioContrato';
import FormularioSalida from './FormularioSalida';
import { ComoRecibir, CrearEnlace, RegistroPendiente } from './Recibir';
import VistaCamara, { AccesoCamara } from './VistaCamara';
import { useGuardar } from './useGuardar';
import { Campo, Etiqueta, Hoja, MensajeError, Placa } from './ui';

const TITULOS = {
  cobrar: 'Cobrar', editar: 'Editar datos', mover: 'Cambiar de puesto', salida: 'Registrar salida', camara: 'Cámara', recibir: 'Recibir carro', registrar: 'Recibir carro', enlace: 'Enviar enlace', revisar: 'Revisar registro',
};

export default function HojaPuesto({ puesto, puestos, vistaInicial, onCerrar }) {
  const [vista, setVista] = useState(vistaInicial);
  const { datos } = useDatos();
  const { contrato } = puesto;
  const registro = registroDelPuesto(datos.registros, puesto.numero);
  const volver = () => setVista('ficha');
  const titulo = vista === 'ficha' || !TITULOS[vista] ? `Puesto ${puesto.numero}` : `${TITULOS[vista]}, puesto ${puesto.numero}`;

  let contenido;
  if (vista === 'camara') contenido = <CamarasDelPuesto puesto={puesto} />;
  else if (!contrato) {
    if (vista === 'registrar') contenido = <FormularioContrato key="registrar" puesto={puesto} onListo={volver} />;
    else if (vista === 'revisar' && registro?.estado === 'lleno') contenido = <FormularioContrato key="revisar" puesto={puesto} registro={registro} onListo={volver} />;
    else if (vista === 'enlace') contenido = <CrearEnlace numero={puesto.numero} onListo={volver} />;
    else if (vista === 'recibir') contenido = <ComoRecibir onRegistrar={() => setVista('registrar')} onEnlace={() => setVista('enlace')} />;
    else contenido = <Libre numero={puesto.numero} registro={registro} onRevisar={() => setVista('revisar')} onRecibir={() => setVista('recibir')} onCamara={() => setVista('camara')} />;
  } else if (vista === 'cobrar') contenido = <FormularioCobro contrato={contrato} cliente={puesto.cliente} onListo={volver} />;
  else if (vista === 'editar') contenido = <FormularioContrato puesto={puesto} onListo={volver} />;
  else if (vista === 'mover') contenido = <Mover puesto={puesto} puestos={puestos} onListo={onCerrar} />;
  else if (vista === 'salida') contenido = <FormularioSalida contrato={contrato} cliente={puesto.cliente} onListo={onCerrar} />;
  else contenido = <Ficha puesto={puesto} onVer={setVista} />;

  return <Hoja titulo={titulo} onCerrar={onCerrar}>{contenido}</Hoja>;
}

function CamarasDelPuesto({ puesto }) {
  if (!puesto.camaras.length) return <p className="text-suave">Ninguna cámara ve este puesto. Agrégala en la sección Cámaras y marca los puestos que ve.</p>;
  return puesto.camaras.map(c => (
    <section key={c.id} className="flex flex-col gap-4">
      <div>
        <h3 className="text-lg">{c.nombre}</h3>
        <p className="text-suave">Ve {textoPuestos(c.puestos)}.</p>
      </div>
      {puesto.contrato && <AccesoCamara camara={c} contrato={puesto.contrato} cliente={puesto.cliente} />}
      <VistaCamara camara={c} />
    </section>
  ));
}

function Libre({ numero, registro, onRevisar, onRecibir, onCamara }) {
  return (
    <>
      <div className="patio block px-4 py-10 shadow-none border-0 text-center">
        <p className="puesto-numero text-6xl">{numero}</p>
        <p className="mt-2">Este puesto está libre</p>
      </div>
      {registro && <RegistroPendiente registro={registro} onRevisar={onRevisar} />}
      {registro?.estado !== 'lleno' && <button onClick={onRecibir} className={`boton ${registro ? 'boton-secundario' : 'boton-principal'}`}>Recibir carro</button>}
      <button onClick={onCamara} className="boton boton-secundario"><Cctv size={20} aria-hidden />Cámara del puesto</button>
    </>
  );
}

function Ficha({ puesto, onVer }) {
  const { datos } = useDatos();
  const { cliente, vehiculo, contrato, saldo } = puesto;
  const programado = precioProgramado(contrato);
  const registro = registroDelPuesto(datos.registros, puesto.numero);
  const deudaVieja = deudaAnterior(datos, { ...contrato, nombre: cliente?.nombre });
  const telefono = (cliente?.telefono || '').replace(/[^\d+]/g, '');
  const whatsapp = enlaceWhatsApp(telefono, mensajeDeCobro(puesto, datos.ajustes.find(a => a.id === 'cobro')?.texto));
  const cuotas = cuotasDe(contrato).reverse();
  const hasta = pagadoHasta(contrato);
  const entrega = [
    contrato.entrega?.llaves ? `${contrato.entrega.llaves} ${contrato.entrega.llaves === 1 ? 'llave' : 'llaves'}` : '',
    contrato.camaras?.length ? 'acceso a la cámara' : '',
  ].filter(Boolean).join(' y ');
  const debe = saldo.vencidas.length > 0;
  const acciones = [['camara', 'Cámara', <Cctv />], ['editar', 'Editar', <Pencil />], ['mover', 'Mover', <ArrowLeftRight />], ['salida', 'Salida', <LogOut />]];

  return (
    <>
      <div className="patio block px-4 py-3 shadow-none border-0 text-center">
        <Carro color={vehiculo?.color} tipo={vehiculo?.tipo} ancho className="h-24 mx-auto" />
        <Placa placa={contrato.vehiculoId} className="text-3xl mt-2" />
      </div>
      <div>
        <p className="font-titulo text-2xl font-bold leading-tight">{cliente?.nombre || 'Sin nombre'}</p>
        <p className="text-suave mt-0.5">
          {[vehiculo?.tipo === 'camioneta' ? 'Camioneta' : 'Automóvil', vehiculo?.color, cliente?.telefono].filter(Boolean).join(', ')}
        </p>
      </div>

      <section className={`rounded-2xl p-4 flex flex-col gap-3 ${debe ? 'bg-alerta-claro' : saldo.total ? 'bg-piso' : 'bg-bien-claro'}`}>
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <p className={`font-semibold ${debe ? 'text-alerta' : saldo.total ? '' : 'text-bien text-lg'}`}>{debe ? 'Debe' : saldo.total ? 'Por cobrar' : 'Está al día'}</p>
            <p className="text-sm">
              {debe && `Venció el ${fechaCorta(saldo.vencidas[0].vence)}`}
              {!debe && saldo.total > 0 && `Vence el ${fechaCorta(saldo.pendientes[0].vence)}`}
              {!saldo.total && (hasta ? `Pagado hasta el ${fechaCorta(hasta)}` : `Se cobra desde el ${fechaCorta(contrato.fechaInicio)}`)}
            </p>
          </div>
          {saldo.total > 0 && <p className={`cifra text-3xl ${debe ? 'text-alerta' : ''}`}>{formatoPesos(debe ? saldo.totalVencido : saldo.total)}</p>}
        </div>
        <button onClick={() => onVer('cobrar')} className={`boton ${saldo.total ? 'boton-principal' : 'boton-secundario'}`}>{saldo.total ? 'Cobrar' : 'Adelantar pagos'}</button>
      </section>

      {registro && <RegistroPendiente ocupado registro={registro} />}
      <AvisoRetiro contrato={contrato} nombre={cliente?.nombre} onSalida={() => onVer('salida')} />

      {deudaVieja > 0 && <p className="bg-alerta-claro rounded-2xl p-4"><strong className="text-alerta">Además debe {formatoPesos(deudaVieja)} de un contrato anterior.</strong> Se cobra en la sección Cobros.</p>}

      {telefono && (
        <div className="grid grid-cols-2 gap-2">
          <a href={`tel:${telefono}`} className="boton boton-secundario"><Phone size={20} aria-hidden />Llamar</a>
          {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="boton boton-secundario"><MessageCircle size={20} aria-hidden />WhatsApp</a>}
        </div>
      )}

      <div className="grid grid-cols-4 gap-2">
        {acciones.map(([a, texto, dibujo]) => (
          <button key={a} onClick={() => onVer(a)} className="min-h-20 rounded-2xl border border-linea grid place-content-center justify-items-center gap-1.5 text-sm font-medium hover:bg-piso">
            <span aria-hidden className="text-marca">{dibujo}</span>{texto}
          </button>
        ))}
      </div>

      <div className="border-t border-linea pt-4 flex flex-col gap-3">
        <p className="flex gap-3">
          <KeyRound size={22} aria-hidden className="text-suave shrink-0" />
          {entrega ? `Tiene ${entrega}.` : 'No se le ha entregado llave ni acceso a la cámara.'}
        </p>
        <h3 className="text-lg mt-2">Contrato</h3>
        <p className="text-suave -mt-2">
          Desde el {fechaCorta(contrato.fechaInicio)}, {formatoPesos(precioActual(contrato))} por {contrato.duracion === 'mes' ? 'mes' : 'día'}, {contrato.pagaAlFinal ? `que paga al terminar. Lo aprobó ${contrato.aprobadoPor}` : 'por adelantado'}.
          {programado && ` Pasa a ${formatoPesos(programado.valor)} desde su cuota del ${fechaCorta(primeraCuotaDesde(contrato, programado.desde))}.`}
        </p>
        <ul className="divide-y divide-linea">
          {cuotas.map(c => (
            <li key={c.n} className="py-2.5 flex items-center justify-between gap-3">
              <span>{c.etiqueta}</span>
              <Etiqueta tono={c.pagoId ? 'bien' : c.vencida ? 'alerta' : 'neutro'}>{c.pagoId ? 'Pagada' : c.vencida ? 'Vencida' : 'Por cobrar'}</Etiqueta>
            </li>
          ))}
        </ul>
      </div>
      <AccesoCliente cliente={cliente} />
    </>
  );
}

function AvisoRetiro({ contrato, nombre, onSalida }) {
  const { datos, repo } = useDatos();
  const { guardando, error, guardar } = useGuardar();
  const pedido = retiroPedido(contrato, datos.retiros);
  if (!pedido) return null;
  return (
    <section className="bg-aviso-claro rounded-2xl p-4 flex flex-col gap-3">
      <p><strong>{nombre} pidió retirarse el {fechaCorta(pedido.fecha)}.</strong> Registra la salida cuando se haya ido{contrato.entrega?.llaves ? ` y recibas ${contrato.entrega.llaves === 1 ? 'la llave' : 'las llaves'}` : ''}.</p>
      <MensajeError>{error}</MensajeError>
      <button className="boton boton-principal" onClick={onSalida}>Registrar salida</button>
      <button disabled={guardando} className="boton boton-secundario" onClick={() => guardar(() => repo.descartarRetiro(contrato.id, pedido.fecha))}>Se queda: descartar el pedido</button>
    </section>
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
