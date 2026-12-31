import { useState } from 'react';
import { Banknote, ChevronLeft, ChevronRight, Landmark, Package, Plus, Users, Wrench, Zap } from 'lucide-react';
import Encabezado, { Dato } from '../components/Encabezado';
import HojaAnular from '../components/HojaAnular';
import { useGuardar } from '../components/useGuardar';
import { Campo, CampoDinero, Cantidad, Hoja, Icono, Lista, MensajeError, Opciones, Tarjeta, Vacio } from '../components/ui';
import { useDatos } from '../datos/contexto';
import { MEDIOS, estadoDeuda, fechaCorta, fechaLocal, formatoPesos, nombreMes, primeraFechaAnotable, resumenMes, sumarMeses } from '../datos/dominio';

const CATEGORIAS = { servicio: 'Servicios', mantenimiento: 'Mantenimiento', nomina: 'Nómina', otro: 'Otro' };
const DIBUJOS = { pago: Banknote, abono: Landmark, servicio: Zap, mantenimiento: Wrench, nomina: Users, otro: Package };

// Identifica lo que se anota en un formulario, aunque haya que guardarlo dos veces.
const nuevoId = () => crypto.randomUUID();

export default function Cuentas() {
  const { datos, repo } = useDatos();
  const actual = fechaLocal().slice(0, 7);
  const [mes, setMes] = useState(actual);
  const [hoja, setHoja] = useState(null);
  const r = resumenMes(datos, mes);
  const clientes = new Map(datos.clientes.map(c => [c.id, c]));
  const cambiarMes = n => setMes(sumarMeses(`${mes}-01`, n).slice(0, 7));
  const cerrar = () => setHoja(null);
  const flecha = 'size-12 grid place-items-center rounded-full hover:bg-white/15 disabled:opacity-30 focus-visible:outline-placa';

  const describir = m => {
    if (m.clase === 'pago') return { titulo: clientes.get(m.clienteId)?.nombre || 'Pago', detalle: m.etiqueta, anular: x => repo.anularPago(m.id, x) };
    if (m.clase === 'abono') return { titulo: `Cuota a ${m.nombre}`, detalle: m.metodo, anular: x => repo.anularAbono(m.id, x) };
    return { titulo: m.descripcion, detalle: CATEGORIAS[m.categoria] || m.categoria, anular: x => repo.anularGasto(m.id, x) };
  };

  const barra = (monto, color) => monto > 0 && <span className={`block h-1.5 rounded-full mt-2 ${color}`} style={{ width: `${Math.max(2, 100 * monto / Math.max(r.entro, r.gastado, r.abonado, 1))}%` }} />;

  return (
    <>
      <Encabezado titulo="Cuentas" accion={<button onClick={() => setHoja({ tipo: 'gasto' })} className="boton boton-placa focus-visible:outline-white"><Plus size={20} aria-hidden />Anotar gasto</button>}>
        <div className="flex flex-col lg:flex-row lg:items-end gap-5 lg:gap-16">
          <div>
            <div className="flex items-center -ml-3">
              <button className={flecha} onClick={() => cambiarMes(-1)} aria-label="Mes anterior"><ChevronLeft aria-hidden /></button>
              <h2 className="text-lg min-w-40 text-center" aria-live="polite">{nombreMes(mes)}</h2>
              <button className={flecha} onClick={() => cambiarMes(1)} disabled={mes >= actual} aria-label="Mes siguiente"><ChevronRight aria-hidden /></button>
            </div>
            <p className="text-white/75 mt-1">{r.queda < 0 ? 'Faltaron' : 'Quedaron'}</p>
            <p className="cifra text-[2.75rem]">{formatoPesos(Math.abs(r.queda))}</p>
          </div>
          <dl className="grid grid-cols-3 gap-4 lg:flex-1 lg:max-w-2xl">
            <Dato titulo="Entró">{formatoPesos(r.entro)}{barra(r.entro, 'bg-white')}</Dato>
            <Dato titulo="Gastos">{formatoPesos(r.gastado)}{barra(r.gastado, 'bg-placa')}</Dato>
            {(datos.deudas.length > 0 || r.abonado > 0) && <Dato titulo="Deuda">{formatoPesos(r.abonado)}{barra(r.abonado, 'bg-placa')}</Dato>}
          </dl>
        </div>
      </Encabezado>

      <div className="contenido -mt-10 grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start">
        <section aria-label="Deudas" className="flex flex-col gap-3 lg:order-2">
          {datos.deudas.map(d => (
            <Deuda key={d.id} deuda={d} abonos={datos.abonos} onPagar={() => setHoja({ tipo: 'abono', deuda: d })} onEditar={() => setHoja({ tipo: 'deuda', deuda: d })} />
          ))}
          <button onClick={() => setHoja({ tipo: 'deuda' })} className={`min-h-13 rounded-[1.125rem] font-semibold text-marca flex items-center justify-center gap-2 ${datos.deudas.length ? 'hover:bg-marca-claro' : 'tarjeta'}`}><Plus size={20} aria-hidden />Agregar una deuda</button>
        </section>

        <Tarjeta titulo="Movimientos" detalle={nombreMes(mes)}>
          {!r.movimientos.length ? <Vacio>No hay movimientos en este mes.</Vacio> : (
            <Lista>
              {r.movimientos.map(m => {
                const x = describir(m);
                const entra = m.clase === 'pago';
                const Dibujo = DIBUJOS[m.clase === 'gasto' ? m.categoria : m.clase] || Package;
                return (
                  <li key={m.id} className="flex items-center gap-3 pl-5 py-2">
                    <Icono tono={m.anulado ? 'neutro' : entra ? 'bien' : 'marca'}><Dibujo size={21} /></Icono>
                    <div className="flex-1 min-w-0 py-1">
                      <p className="font-semibold leading-snug">{x.titulo}</p>
                      <p className="text-sm text-suave">{x.detalle}, {fechaCorta(m.fecha)}</p>
                      {m.anulado && <p className="text-sm text-alerta">Anulado: {m.motivoAnulacion}</p>}
                    </div>
                    <span className={`whitespace-nowrap ${m.anulado ? 'line-through text-suave pr-5' : `cifra ${entra ? 'text-bien' : ''}`}`}>{entra ? '+' : '−'} {formatoPesos(m.monto)}</span>
                    {!m.anulado && (
                      <button className="min-h-11 pl-1 pr-5 text-sm text-suave underline hover:text-alerta"
                        onClick={() => setHoja({ tipo: 'anular', detalle: `${x.titulo}, ${formatoPesos(m.monto)}.`, fn: x.anular })}>Anular</button>
                    )}
                  </li>
                );
              })}
            </Lista>
          )}
        </Tarjeta>
      </div>

      {hoja?.tipo === 'gasto' && <HojaGasto onCerrar={cerrar} />}
      {hoja?.tipo === 'deuda' && <HojaDeuda deuda={hoja.deuda} onCerrar={cerrar} />}
      {hoja?.tipo === 'abono' && <HojaAbono deuda={hoja.deuda} onCerrar={cerrar} />}
      {hoja?.tipo === 'anular' && <HojaAnular titulo="Anular movimiento" detalle={hoja.detalle} onAnular={hoja.fn} onCerrar={cerrar} />}
    </>
  );
}

function Deuda({ deuda, abonos, onPagar, onEditar }) {
  const e = estadoDeuda(deuda, abonos);
  return (
    <article className="tarjeta p-5 flex flex-col gap-4">
      <div className="flex justify-between items-start gap-3">
        <div>
          <h3 className="text-lg">Deuda con {deuda.nombre}</h3>
          {e.falta > 0
            ? <p className="text-suave mt-1">Faltan <span className="cifra text-2xl text-tinta">{formatoPesos(e.falta)}</span> de {formatoPesos(e.total)}</p>
            : <p className="text-bien font-semibold">Pagada por completo</p>}
        </div>
        <button onClick={onEditar} className="min-h-11 -mt-2 text-marca font-semibold hover:underline">Editar</button>
      </div>
      <div>
        <div className="flex gap-[3px]" role="img" aria-label={`${e.cubiertas} de ${deuda.cuotas} cuotas pagadas`}>
          {Array.from({ length: Math.min(deuda.cuotas, 60) }, (_, i) => (
            <span key={i} className={`h-7 flex-1 rounded-[4px] ${i < e.cubiertas * Math.min(1, 60 / deuda.cuotas) ? 'bg-marca' : 'bg-linea'}`} />
          ))}
        </div>
        <p className="flex justify-between gap-3 text-sm text-suave mt-2"><span>{e.cubiertas} de {deuda.cuotas} cuotas pagadas</span><span>Termina el {fechaCorta(e.ultima)}</span></p>
      </div>
      {e.falta > 0 && (
        <div className="flex items-center justify-between gap-3">
          {e.proxima && <p className="text-sm text-suave">{e.atrasada ? 'Atrasada desde el' : 'Próxima cuota'}<span className={`block text-base font-semibold ${e.atrasada ? 'text-alerta' : 'text-tinta'}`}>{fechaCorta(e.proxima)}</span></p>}
          <button onClick={onPagar} className="boton boton-principal flex-1">Anotar pago de cuota</button>
        </div>
      )}
    </article>
  );
}

function HojaGasto({ onCerrar }) {
  const { repo } = useDatos();
  const [id] = useState(nuevoId);
  const [f, setF] = useState(() => ({ fecha: fechaLocal(), categoria: 'servicio', descripcion: '', monto: '' }));
  const { guardando, error, guardar } = useGuardar();
  const poner = c => v => setF(x => ({ ...x, [c]: v }));
  return (
    <Hoja titulo="Anotar gasto" onCerrar={onCerrar}>
      <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); guardar(() => repo.registrarGasto(f, id), onCerrar); }}>
        <Campo titulo="¿Cuánto fue?"><CampoDinero required autoFocus valor={f.monto} onCambiar={poner('monto')} /></Campo>
        <Campo titulo="¿En qué se gastó?"><input required className="campo" value={f.descripcion} onChange={e => poner('descripcion')(e.target.value)} /></Campo>
        <Opciones titulo="Tipo de gasto" valor={f.categoria} opciones={Object.entries(CATEGORIAS)} onCambiar={poner('categoria')} />
        <Campo titulo="Fecha"><input type="date" required min={primeraFechaAnotable()} max={fechaLocal()} className="campo" value={f.fecha} onChange={e => poner('fecha')(e.target.value)} /></Campo>
        <MensajeError>{error}</MensajeError>
        <button disabled={guardando} className="boton boton-principal">{guardando ? 'Guardando…' : 'Guardar gasto'}</button>
      </form>
    </Hoja>
  );
}

function HojaDeuda({ deuda, onCerrar }) {
  const { repo } = useDatos();
  const [visto] = useState(deuda);
  const [id] = useState(() => deuda?.id || nuevoId());
  const [f, setF] = useState(() => deuda || { nombre: '', cuota: '', cuotas: '', primeraFecha: fechaLocal(), pagadasAntes: 0 });
  const { guardando, error, guardar } = useGuardar();
  const poner = c => v => setF(x => ({ ...x, [c]: v }));
  return (
    <Hoja titulo={deuda ? 'Editar deuda' : 'Agregar una deuda'} onCerrar={onCerrar}>
      <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); guardar(() => repo.guardarDeuda(id, f, visto), onCerrar); }}>
        <Campo titulo="¿A quién se le debe?"><input required className="campo" value={f.nombre} onChange={e => poner('nombre')(e.target.value)} /></Campo>
        <Campo titulo="Valor de cada cuota" ayuda="Con los intereses incluidos"><CampoDinero required valor={f.cuota} onCambiar={poner('cuota')} /></Campo>
        <Campo titulo="¿Cuántas cuotas son en total?"><input required inputMode="numeric" className="campo" value={f.cuotas} onChange={e => poner('cuotas')(e.target.value.replace(/\D/g, ''))} /></Campo>
        <Campo titulo="Fecha de la primera cuota"><input type="date" required className="campo" value={f.primeraFecha} onChange={e => poner('primeraFecha')(e.target.value)} /></Campo>
        <Cantidad titulo="Cuotas ya pagadas" ayuda="Antes de empezar a anotarlas aquí" max={Number(f.cuotas) || 0} valor={f.pagadasAntes} onCambiar={poner('pagadasAntes')} />
        <MensajeError>{error}</MensajeError>
        <button disabled={guardando} className="boton boton-principal">{guardando ? 'Guardando…' : 'Guardar deuda'}</button>
      </form>
    </Hoja>
  );
}

function HojaAbono({ deuda, onCerrar }) {
  const { datos, repo } = useDatos();
  const [id] = useState(nuevoId);
  const [f, setF] = useState(() => ({ monto: estadoDeuda(deuda, datos.abonos).valorProxima, fecha: fechaLocal(), metodo: 'transferencia' }));
  const { guardando, error, guardar } = useGuardar();
  const poner = c => v => setF(x => ({ ...x, [c]: v }));
  return (
    <Hoja titulo={`Pago a ${deuda.nombre}`} onCerrar={onCerrar}>
      <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); guardar(() => repo.registrarAbono(deuda.id, f, id), onCerrar); }}>
        <Campo titulo="¿Cuánto se pagó?" ayuda="Puede ser la cuota completa o solo una parte"><CampoDinero required valor={f.monto} onCambiar={poner('monto')} /></Campo>
        <Opciones titulo="¿Cómo se pagó?" valor={f.metodo} opciones={MEDIOS} onCambiar={poner('metodo')} />
        <Campo titulo="Fecha del pago"><input type="date" required min={primeraFechaAnotable()} max={fechaLocal()} className="campo" value={f.fecha} onChange={e => poner('fecha')(e.target.value)} /></Campo>
        <MensajeError>{error}</MensajeError>
        <button disabled={guardando} className="boton boton-principal">{guardando ? 'Guardando…' : 'Guardar pago'}</button>
      </form>
    </Hoja>
  );
}
