import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ChevronRight, Search, X } from 'lucide-react';
import FormularioSalida from '../components/FormularioSalida';
import Patio from '../components/Patio';
import { useGuardar } from '../components/useGuardar';
import { Hoja, Lista, MensajeError, Placa, Vacio } from '../components/ui';
import { useDatos } from '../datos/contexto';
import { buscar, fechaCorta, camarasPorQuitar, formatoPesos, llavesPorDevolver, porVencer, textoPuestos } from '../datos/dominio';

const VISIBLES = 4;

export default function Puestos() {
  const { datos } = useDatos();
  const { puestos, abrir } = useOutletContext();
  const [texto, setTexto] = useState('');
  return (
    <div className="flex flex-col gap-6">
      <h1 className="sr-only">Puestos</h1>
      <div className="relative">
        <Search size={24} aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-suave pointer-events-none" />
        <input type="search" aria-label="Buscar placa, nombre o puesto" placeholder="Placa, nombre o puesto" autoComplete="off" value={texto} onChange={e => setTexto(e.target.value)}
          className="campo min-h-14 pl-13 pr-12 text-lg [&::-webkit-search-cancel-button]:hidden placeholder:text-suave" />
        {texto && (
          <button onClick={() => setTexto('')} aria-label="Borrar búsqueda" className="absolute right-1 top-1/2 -translate-y-1/2 size-12 grid place-items-center text-suave"><X size={22} aria-hidden /></button>
        )}
      </div>
      {texto.trim() ? <Resultados datos={datos} texto={texto} onAbrir={abrir} /> : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] items-start">
          <Pendientes datos={datos} puestos={puestos} onAbrir={abrir} />
          <Patio puestos={puestos} onAbrir={abrir} />
        </div>
      )}
    </div>
  );
}

function Fila({ placa, titulo, detalle, onClick }) {
  const contenido = (
    <>
      <Placa placa={placa} className="text-base shrink-0 w-[5.6rem] text-center" />
      <span className="flex-1 min-w-0">
        <span className="block font-semibold leading-tight">{titulo}</span>
        <span className="block text-sm text-suave">{detalle}</span>
      </span>
    </>
  );
  const clase = 'w-full flex items-center gap-3 px-4 py-3 text-left min-h-16';
  return (
    <li>
      {onClick
        ? <button onClick={onClick} className={`${clase} hover:bg-senal-claro -outline-offset-4`}>{contenido}<ChevronRight size={20} aria-hidden className="text-suave shrink-0" /></button>
        : <div className={clase}>{contenido}</div>}
    </li>
  );
}

function Resultados({ datos, texto, onAbrir }) {
  const lista = buscar(datos, texto);
  if (!lista.length) return <Vacio>Nadie coincide con “{texto.trim()}”. Prueba con parte de la placa o del nombre.</Vacio>;
  return (
    <Lista>
      {lista.map(({ contrato: c, cliente }) => (c.estado === 'activo'
        ? <Fila key={c.id} placa={c.vehiculoId} titulo={cliente?.nombre} detalle={`Puesto ${c.puesto}`} onClick={() => onAbrir(c.puesto)} />
        : <Fila key={c.id} placa={c.vehiculoId} titulo={cliente?.nombre}
            detalle={`Salió el ${fechaCorta(c.fechaFin)}, estaba en el puesto ${c.puesto}${cliente?.telefono ? `. Tel. ${cliente.telefono}` : ''}`} />))}
    </Lista>
  );
}

// Lo que necesita atención, de lo más urgente a lo menos urgente.
function Pendientes({ datos, puestos, onAbrir }) {
  const [todos, setTodos] = useState(false);
  const [salida, setSalida] = useState(null);
  const [camara, setCamara] = useState(null);
  const clientes = new Map(datos.clientes.map(c => [c.id, c]));
  const ocupados = puestos.filter(p => p.contrato);
  const asuntos = [
    ...ocupados.filter(p => p.saldo.vencidas.length)
      .sort((a, b) => a.saldo.vencidas[0].vence.localeCompare(b.saldo.vencidas[0].vence))
      .map(p => ({
        id: p.contrato.id, placa: p.contrato.vehiculoId, titulo: `${p.cliente?.nombre} debe ${formatoPesos(p.saldo.totalVencido)}`,
        detalle: `Puesto ${p.numero}, venció el ${fechaCorta(p.saldo.vencidas[0].vence)}`, abrir: () => onAbrir(p.numero, 'cobrar'),
      })),
    ...datos.contratos.map(c => ({ c, llaves: llavesPorDevolver(c), camaras: camarasPorQuitar(c, datos.camaras) })).flatMap(({ c, llaves, camaras }) => {
      const nombre = clientes.get(c.clienteId)?.nombre;
      const detalle = c.estado === 'activo' ? `Ahora está en el puesto ${c.puesto}` : `Salió del puesto ${c.puesto} el ${fechaCorta(c.fechaFin)}`;
      // Si debe llaves, la misma hoja sirve para quitarle también las cámaras.
      if (llaves) {
        return [{
          id: `salida-${c.id}`, placa: c.vehiculoId, detalle, abrir: () => setSalida(c),
          titulo: `${nombre} no ha devuelto ${llaves === 1 ? 'la llave' : `${llaves} llaves`}${camaras.length ? ' y todavía ve la cámara' : ''}`,
        }];
      }
      return camaras.map(camara => ({
        id: `camara-${c.id}-${camara.id}`, placa: c.vehiculoId, detalle, titulo: `${nombre} todavía ve la cámara ${camara.nombre}`,
        abrir: () => setCamara({ contrato: c, camara }),
      }));
    }),
    ...ocupados.filter(p => !p.saldo.vencidas.length && p.contrato.duracion === 'mes').flatMap(p => porVencer(p.saldo).slice(0, 1).map(q => ({
      id: `vence-${p.contrato.id}`, placa: p.contrato.vehiculoId, titulo: `${p.cliente?.nombre}: cobrar ${formatoPesos(q.monto)}`,
      detalle: `Puesto ${p.numero}, vence el ${fechaCorta(q.vence)}`, abrir: () => onAbrir(p.numero, 'cobrar'),
    }))),
  ];
  const visibles = todos ? asuntos : asuntos.slice(0, VISIBLES);
  return (
    <section>
      <h2 className="text-lg font-extrabold mb-2">Por resolver</h2>
      {asuntos.length === 0
        ? <p className="bg-bien-claro text-bien font-semibold rounded-xl p-4">Todo en orden: nadie debe y no hay llaves por recoger.</p>
        : <Lista>{visibles.map(a => <Fila key={a.id} placa={a.placa} titulo={a.titulo} detalle={a.detalle} onClick={a.abrir} />)}</Lista>}
      {asuntos.length > VISIBLES && (
        <button onClick={() => setTodos(!todos)} className="min-h-12 px-1 font-semibold text-senal underline">{todos ? 'Ver menos' : `Ver los ${asuntos.length}`}</button>
      )}
      {salida && (
        <Hoja titulo="Completar la salida" onCerrar={() => setSalida(null)}>
          <FormularioSalida contrato={salida} cliente={clientes.get(salida.clienteId)} onListo={() => setSalida(null)} />
        </Hoja>
      )}
      {camara && <QuitarCamara {...camara} nombre={clientes.get(camara.contrato.clienteId)?.nombre} onCerrar={() => setCamara(null)} />}
    </section>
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
