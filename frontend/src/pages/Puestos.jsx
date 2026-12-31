import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Check, ChevronRight, Search, X } from 'lucide-react';
import Encabezado, { Dato } from '../components/Encabezado';
import FormularioCobro from '../components/FormularioCobro';
import FormularioSalida from '../components/FormularioSalida';
import HojaSalida from '../components/HojaSalida';
import Patio from '../components/Patio';
import { useGuardar } from '../components/useGuardar';
import { Etiqueta, Hoja, Icono, Lista, MensajeError, Placa, Tarjeta, Vacio } from '../components/ui';
import { useDatos } from '../datos/contexto';
import { buscar, fechaCorta, camarasPorQuitar, formatoPesos, llavesPorDevolver, porVencer, resumenFinanciero, retiroPedido, saldoDe, textoPuestos } from '../datos/dominio';

const VISIBLES = 4;
const hoyEnPalabras = () => new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });

export default function Puestos() {
  const { datos } = useDatos();
  const { puestos, abrir } = useOutletContext();
  const [texto, setTexto] = useState('');
  const ocupados = puestos.filter(p => p.contrato).length;
  const r = resumenFinanciero(datos);
  return (
    <>
      <Encabezado titulo="Puestos" detalle={hoyEnPalabras()}>
        <div className="flex flex-col lg:flex-row lg:items-center gap-5 lg:gap-12">
          <div className="relative text-tinta lg:order-2 lg:flex-1">
            <Search size={22} aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-suave pointer-events-none" />
            <input type="search" aria-label="Buscar placa, nombre o puesto" placeholder="Placa, nombre o puesto" autoComplete="off" value={texto} onChange={e => setTexto(e.target.value)}
              className="campo border-white min-h-14 pl-12 pr-12 text-lg [&::-webkit-search-cancel-button]:hidden placeholder:text-suave focus:outline-placa" />
            {texto && (
              <button onClick={() => setTexto('')} aria-label="Borrar búsqueda" className="absolute right-1 top-1/2 -translate-y-1/2 size-12 grid place-items-center text-suave"><X size={22} aria-hidden /></button>
            )}
          </div>
          <dl className="flex justify-between gap-4 lg:gap-10">
            <Dato titulo="Ocupados">{ocupados}<span className="text-white/70"> de {puestos.length}</span></Dato>
            <Dato titulo="Recibido este mes">{formatoPesos(r.cobradoMes)}</Dato>
            <Dato titulo="Vencido">{r.vencido > 0 ? <Link to="/cobros" className="text-placa underline decoration-2 underline-offset-4 focus-visible:outline-placa">{formatoPesos(r.vencido)}</Link> : formatoPesos(0)}</Dato>
          </dl>
        </div>
      </Encabezado>
      <div className="contenido -mt-10 flex flex-col gap-5">
        {texto.trim() ? <Resultados datos={datos} texto={texto} onAbrir={abrir} /> : (
          <>
            <div className="lg:order-2"><Pendientes datos={datos} puestos={puestos} onAbrir={abrir} /></div>
            <section aria-label="El patio" className="lg:order-1"><Patio puestos={puestos} onAbrir={abrir} /></section>
          </>
        )}
      </div>
    </>
  );
}

function Fila({ placa, titulo, detalle, etiqueta, tono, onClick }) {
  const contenido = (
    <>
      <Placa placa={placa} className="text-[.9375rem] shrink-0 w-[5.4rem] text-center" />
      <span className="flex-1 min-w-0">
        <span className="block font-semibold leading-snug">{titulo}</span>
        <span className="block text-sm text-suave">{detalle}</span>
        {etiqueta && tono !== 'aviso' && <span className="block mt-1 sm:hidden"><Etiqueta tono={tono}>{etiqueta}</Etiqueta></span>}
      </span>
      {etiqueta && <span className="hidden sm:block"><Etiqueta tono={tono}>{etiqueta}</Etiqueta></span>}
    </>
  );
  const clase = 'w-full flex items-center gap-3 px-5 lg:px-3 py-3 text-left min-h-16';
  return (
    <li>
      {onClick
        ? <button onClick={onClick} className={`${clase} hover:bg-marca-claro/60 lg:rounded-xl -outline-offset-4`}>{contenido}<ChevronRight size={18} aria-hidden className="text-suave shrink-0 -ml-1" /></button>
        : <div className={clase}>{contenido}</div>}
    </li>
  );
}

function Resultados({ datos, texto, onAbrir }) {
  const [salio, setSalio] = useState(null);
  const lista = buscar(datos, texto);
  if (!lista.length) return <section className="tarjeta"><Vacio>Nadie coincide con “{texto.trim()}”. Prueba con parte de la placa o del nombre.</Vacio></section>;
  return (
    <section className="tarjeta overflow-hidden">{salio && <HojaSalida contratoId={salio} onCerrar={() => setSalio(null)} />}<Lista>
      {lista.map(({ contrato: c, cliente }) => (c.estado === 'activo'
        ? <Fila key={c.id} placa={c.vehiculoId} titulo={cliente?.nombre} detalle={`Puesto ${c.puesto}`} onClick={() => onAbrir(c.puesto)} />
        : <Fila key={c.id} placa={c.vehiculoId} titulo={cliente?.nombre} onClick={() => setSalio(c.id)}
            detalle={`Salió el ${fechaCorta(c.fechaFin)}, estaba en el puesto ${c.puesto}${cliente?.telefono ? `. Tel. ${cliente.telefono}` : ''}`} />))}
    </Lista></section>
  );
}

// Lo que necesita atención, de lo más urgente a lo menos urgente.
function Pendientes({ datos, puestos, onAbrir }) {
  const [todos, setTodos] = useState(false);
  const [salida, setSalida] = useState(null);
  const [camara, setCamara] = useState(null);
  const [cobro, setCobro] = useState(null);
  const clientes = new Map(datos.clientes.map(c => [c.id, c]));
  const ocupados = puestos.filter(p => p.contrato);
  const asuntos = [
    ...datos.registros.filter(r => r.estado === 'lleno').map(r => ({
      id: `registro-${r.id}`, placa: r.datos.placa, titulo: `${r.datos.nombre} se registró`, tono: 'aviso', etiqueta: 'Registro',
      detalle: `Puesto ${r.puesto}, ${r.pago ? `dice que pagó por ${r.pago}` : 'falta el pago'}`, abrir: () => onAbrir(r.puesto),
    })),
    ...ocupados.map(p => ({ p, retiro: retiroPedido(p.contrato, datos.retiros) })).filter(x => x.retiro)
      .sort((a, b) => a.retiro.fecha.localeCompare(b.retiro.fecha))
      .map(({ p, retiro }) => ({
        id: `retiro-${p.contrato.id}`, placa: p.contrato.vehiculoId, titulo: `${p.cliente?.nombre} pidió retirarse`, tono: 'aviso', etiqueta: 'Retiro',
        detalle: `Puesto ${p.numero}, el ${fechaCorta(retiro.fecha)}${p.contrato.entrega?.llaves ? `. Tiene ${p.contrato.entrega.llaves === 1 ? 'una llave' : `${p.contrato.entrega.llaves} llaves`}` : ''}`, abrir: () => onAbrir(p.numero),
      })),
    ...ocupados.filter(p => p.saldo.vencidas.length)
      .sort((a, b) => a.saldo.vencidas[0].vence.localeCompare(b.saldo.vencidas[0].vence))
      .map(p => ({
        id: p.contrato.id, placa: p.contrato.vehiculoId, titulo: p.cliente?.nombre, tono: 'alerta', etiqueta: `Debe ${formatoPesos(p.saldo.totalVencido)}`,
        detalle: `Puesto ${p.numero}, venció el ${fechaCorta(p.saldo.vencidas[0].vence)}`, abrir: () => onAbrir(p.numero, 'cobrar'),
      })),
    // Irse no borra la deuda.
    ...datos.contratos.filter(c => c.estado === 'terminado').map(c => ({ c, debe: saldoDe(c).total })).filter(x => x.debe > 0)
      .map(({ c, debe }) => ({
        id: `deuda-${c.id}`, placa: c.vehiculoId, titulo: clientes.get(c.clienteId)?.nombre, tono: 'alerta', etiqueta: `Debe ${formatoPesos(debe)}`,
        detalle: `Ya salió, el ${fechaCorta(c.fechaFin)}`, abrir: () => setCobro(c),
      })),
    ...datos.contratos.map(c => ({ c, llaves: llavesPorDevolver(c), camaras: camarasPorQuitar(c, datos.camaras) })).flatMap(({ c, llaves, camaras }) => {
      const nombre = clientes.get(c.clienteId)?.nombre;
      const detalle = c.estado === 'activo' ? `Ahora está en el puesto ${c.puesto}` : `Salió del puesto ${c.puesto} el ${fechaCorta(c.fechaFin)}`;
      // Si debe llaves, la misma hoja sirve para quitarle también las cámaras.
      if (llaves) {
        return [{
          id: `salida-${c.id}`, tono: 'aviso', etiqueta: 'Salida', placa: c.vehiculoId, detalle, abrir: () => setSalida(c),
          titulo: `${nombre} no ha devuelto ${llaves === 1 ? 'la llave' : `${llaves} llaves`}${camaras.length ? ' y todavía ve la cámara' : ''}`,
        }];
      }
      return camaras.map(camara => ({
        id: `camara-${c.id}-${camara.id}`, tono: 'aviso', etiqueta: 'Cámara', placa: c.vehiculoId, detalle, titulo: `${nombre} todavía ve la cámara ${camara.nombre}`,
        abrir: () => setCamara({ contrato: c, camara }),
      }));
    }),
    ...ocupados.filter(p => !p.saldo.vencidas.length && p.contrato.duracion === 'mes').flatMap(p => porVencer(p.saldo).slice(0, 1).map(q => ({
      id: `vence-${p.contrato.id}`, placa: p.contrato.vehiculoId, titulo: p.cliente?.nombre, tono: 'neutro', etiqueta: `Cobrar ${formatoPesos(q.monto)}`,
      detalle: `Puesto ${p.numero}, vence el ${fechaCorta(q.vence)}`, abrir: () => onAbrir(p.numero, 'cobrar'),
    }))),
  ];
  const visibles = todos ? asuntos : asuntos.slice(0, VISIBLES);
  return (
    <Tarjeta titulo="Por resolver" detalle={asuntos.length ? `${asuntos.length} ${asuntos.length === 1 ? 'asunto' : 'asuntos'}` : ''} className="pb-2">
      {asuntos.length === 0
        ? <p className="flex items-center gap-3 px-5 py-4"><Icono tono="bien"><Check size={22} /></Icono>Todo en orden: nadie debe y no hay llaves por recoger.</p>
        : <ul className="lg:grid lg:grid-cols-2 lg:gap-x-6 lg:px-2">{visibles.map(a => <Fila key={a.id} {...a} onClick={a.abrir} />)}</ul>}
      {asuntos.length > VISIBLES && (
        <button onClick={() => setTodos(!todos)} className="min-h-12 px-5 font-semibold text-marca hover:underline">{todos ? 'Ver menos' : `Ver los ${asuntos.length}`}</button>
      )}
      {salida && (
        <Hoja titulo="Completar la salida" onCerrar={() => setSalida(null)}>
          <FormularioSalida contrato={salida} cliente={clientes.get(salida.clienteId)} onListo={() => setSalida(null)} />
        </Hoja>
      )}
      {cobro && (
        <Hoja titulo={`Cobrar a ${clientes.get(cobro.clienteId)?.nombre}`} onCerrar={() => setCobro(null)}>
          <FormularioCobro contrato={datos.contratos.find(c => c.id === cobro.id)} cliente={clientes.get(cobro.clienteId)} onListo={() => setCobro(null)} />
        </Hoja>
      )}
      {camara && <QuitarCamara {...camara} nombre={clientes.get(camara.contrato.clienteId)?.nombre} onCerrar={() => setCamara(null)} />}
    </Tarjeta>
  );
}

function QuitarCamara({ contrato, camara, nombre, onCerrar }) {
  const { repo } = useDatos();
  const { guardando, error, guardar } = useGuardar();
  return (
    <Hoja titulo={`Cámara ${camara.nombre}`} onCerrar={onCerrar}>
      <p>{nombre} {contrato.estado === 'activo' ? `está en el puesto ${contrato.puesto}, que esta cámara no muestra,` : 'ya salió'} y todavía puede ver {camara.puestos.length ? textoPuestos(camara.puestos) : 'esta cámara'}. En Canny Cam, deja de compartírsela y anótalo aquí.</p>
      <MensajeError>{error}</MensajeError>
      <button disabled={guardando} className="boton boton-principal" onClick={() => guardar(() => repo.marcarCamara(contrato.id, camara.id, false), onCerrar)}>Ya le quité el acceso</button>
    </Hoja>
  );
}
