import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import HojaAnular from '../components/HojaAnular';
import { useGuardar } from '../components/useGuardar';
import { Campo, CampoDinero, Cantidad, Hoja, Lista, MensajeError, Opciones, Vacio } from '../components/ui';
import { useDatos } from '../datos/contexto';
import { MEDIOS, estadoDeuda, fechaCorta, fechaLocal, formatoPesos, nombreMes, resumenMes, sumarMeses } from '../datos/dominio';

const CATEGORIAS = { servicio: 'Servicios', mantenimiento: 'Mantenimiento', nomina: 'Nómina', otro: 'Otro' };

export default function Cuentas() {
  const { datos, repo } = useDatos();
  const actual = fechaLocal().slice(0, 7);
  const [mes, setMes] = useState(actual);
  const [hoja, setHoja] = useState(null);
  const r = resumenMes(datos, mes);
  const clientes = new Map(datos.clientes.map(c => [c.id, c]));
  const cambiarMes = n => setMes(sumarMeses(`${mes}-01`, n).slice(0, 7));
  const cerrar = () => setHoja(null);
  const flecha = 'size-12 grid place-items-center rounded-full text-senal hover:bg-senal-claro disabled:opacity-30';

  const describir = m => {
    if (m.clase === 'pago') return { titulo: clientes.get(m.clienteId)?.nombre || 'Pago', detalle: m.etiqueta, anular: x => repo.anularPago(m.id, x) };
    if (m.clase === 'abono') return { titulo: `Cuota a ${m.nombre}`, detalle: m.metodo, anular: x => repo.anularAbono(m.id, x) };
    return { titulo: m.descripcion, detalle: CATEGORIAS[m.categoria] || m.categoria, anular: x => repo.anularGasto(m.id, x) };
  };

  return (
    <div className="flex flex-col gap-7">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Cuentas</h1>
        <button onClick={() => setHoja({ tipo: 'gasto' })} className="boton boton-principal"><Plus size={20} aria-hidden />Anotar gasto</button>
      </header>

      <div className="grid gap-7 lg:grid-cols-2 items-start">
        <section className="bg-hoja rounded-xl p-4">
          <div className="flex items-center justify-between">
            <button className={flecha} onClick={() => cambiarMes(-1)} aria-label="Mes anterior"><ChevronLeft aria-hidden /></button>
            <h2 className="text-lg font-extrabold" aria-live="polite">{nombreMes(mes)}</h2>
            <button className={flecha} onClick={() => cambiarMes(1)} disabled={mes >= actual} aria-label="Mes siguiente"><ChevronRight aria-hidden /></button>
          </div>
          <dl className="mt-2 text-lg [&>div]:flex [&>div]:justify-between [&>div]:py-1.5">
            <div><dt>Entró</dt><dd className="font-semibold">{formatoPesos(r.entro)}</dd></div>
            <div><dt>Gastos</dt><dd className="font-semibold">− {formatoPesos(r.gastado)}</dd></div>
            {(datos.deudas.length > 0 || r.abonado > 0) && <div><dt>Pago de deuda</dt><dd className="font-semibold">− {formatoPesos(r.abonado)}</dd></div>}
            <div className="border-t-2 border-tinta mt-1 text-xl font-extrabold">
              <dt>{r.queda < 0 ? 'Faltó' : 'Quedó'}</dt><dd className={r.queda < 0 ? 'text-alerta' : 'text-bien'}>{formatoPesos(Math.abs(r.queda))}</dd>
            </div>
          </dl>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="sr-only">Deudas</h2>
          {datos.deudas.map(d => (
            <Deuda key={d.id} deuda={d} abonos={datos.abonos} onPagar={() => setHoja({ tipo: 'abono', deuda: d })} onEditar={() => setHoja({ tipo: 'deuda', deuda: d })} />
          ))}
          <button onClick={() => setHoja({ tipo: 'deuda' })} className="boton boton-secundario">Agregar una deuda</button>
        </section>
      </div>

      <section>
        <h2 className="text-lg font-extrabold mb-2">Movimientos de {nombreMes(mes).toLowerCase()}</h2>
        {!r.movimientos.length ? <Vacio>No hay movimientos en este mes.</Vacio> : (
          <Lista>
            {r.movimientos.map(m => {
              const x = describir(m);
              const entra = m.clase === 'pago';
              return (
                <li key={m.id} className="flex items-center gap-3 pl-4 py-2">
                  <div className="flex-1 min-w-0 py-1">
                    <p className="font-semibold leading-tight">{x.titulo}</p>
                    <p className="text-sm text-suave">{x.detalle}, {fechaCorta(m.fecha)}</p>
                    {m.anulado && <p className="text-sm text-alerta">Anulado: {m.motivoAnulacion}</p>}
                  </div>
                  <span className={`whitespace-nowrap ${m.anulado ? 'line-through text-suave pr-4' : `font-bold ${entra ? 'text-bien' : ''}`}`}>{entra ? '+' : '−'} {formatoPesos(m.monto)}</span>
                  {!m.anulado && (
                    <button className="min-h-11 pl-1 pr-4 text-sm text-suave underline"
                      onClick={() => setHoja({ tipo: 'anular', detalle: `${x.titulo}, ${formatoPesos(m.monto)}.`, fn: x.anular })}>Anular</button>
                  )}
                </li>
              );
            })}
          </Lista>
        )}
      </section>

      {hoja?.tipo === 'gasto' && <HojaGasto onCerrar={cerrar} />}
      {hoja?.tipo === 'deuda' && <HojaDeuda deuda={hoja.deuda} onCerrar={cerrar} />}
      {hoja?.tipo === 'abono' && <HojaAbono deuda={hoja.deuda} onCerrar={cerrar} />}
      {hoja?.tipo === 'anular' && <HojaAnular titulo="Anular movimiento" detalle={hoja.detalle} onAnular={hoja.fn} onCerrar={cerrar} />}
    </div>
  );
}

function Deuda({ deuda, abonos, onPagar, onEditar }) {
  const e = estadoDeuda(deuda, abonos);
  return (
    <article className="bg-hoja rounded-xl p-4 flex flex-col gap-3">
      <div className="flex justify-between items-start gap-3">
        <div>
          <h3 className="text-lg font-extrabold">Deuda con {deuda.nombre}</h3>
          <p>{e.falta > 0 ? <>Faltan <strong>{formatoPesos(e.falta)}</strong> de {formatoPesos(e.total)}</> : 'Pagada por completo'}</p>
        </div>
        <button onClick={onEditar} className="min-h-11 text-senal font-semibold underline">Editar</button>
      </div>
      <div className="flex gap-[3px]" role="img" aria-label={`${e.cubiertas} de ${deuda.cuotas} cuotas pagadas`}>
        {Array.from({ length: Math.min(deuda.cuotas, 60) }, (_, i) => (
          <span key={i} className={`h-5 flex-1 rounded-[2px] ${i < e.cubiertas * Math.min(1, 60 / deuda.cuotas) ? 'bg-senal' : 'bg-linea'}`} />
        ))}
      </div>
      <p className="text-suave">
        {e.cubiertas} de {deuda.cuotas} cuotas pagadas.
        {e.proxima && <span className={e.atrasada ? 'text-alerta font-semibold' : ''}> {e.atrasada ? 'Atrasada desde el' : 'La próxima es el'} {fechaCorta(e.proxima)}.</span>}
        {' '}Termina el {fechaCorta(e.ultima)}.
      </p>
      {e.falta > 0 && <button onClick={onPagar} className="boton boton-principal">Anotar pago de cuota</button>}
    </article>
  );
}

function HojaGasto({ onCerrar }) {
  const { repo } = useDatos();
  const [f, setF] = useState(() => ({ fecha: fechaLocal(), categoria: 'servicio', descripcion: '', monto: '' }));
  const { guardando, error, guardar } = useGuardar();
  const poner = c => v => setF(x => ({ ...x, [c]: v }));
  return (
    <Hoja titulo="Anotar gasto" onCerrar={onCerrar}>
      <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); guardar(() => repo.registrarGasto(f), onCerrar); }}>
        <Campo titulo="¿Cuánto fue?"><CampoDinero required autoFocus valor={f.monto} onCambiar={poner('monto')} /></Campo>
        <Campo titulo="¿En qué se gastó?"><input required className="campo" value={f.descripcion} onChange={e => poner('descripcion')(e.target.value)} /></Campo>
        <Opciones titulo="Tipo de gasto" valor={f.categoria} opciones={Object.entries(CATEGORIAS)} onCambiar={poner('categoria')} />
        <Campo titulo="Fecha"><input type="date" required className="campo" value={f.fecha} onChange={e => poner('fecha')(e.target.value)} /></Campo>
        <MensajeError>{error}</MensajeError>
        <button disabled={guardando} className="boton boton-principal">{guardando ? 'Guardando…' : 'Guardar gasto'}</button>
      </form>
    </Hoja>
  );
}

function HojaDeuda({ deuda, onCerrar }) {
  const { repo } = useDatos();
  const [f, setF] = useState(() => deuda || { nombre: '', cuota: '', cuotas: '', primeraFecha: fechaLocal(), pagadasAntes: 0 });
  const { guardando, error, guardar } = useGuardar();
  const poner = c => v => setF(x => ({ ...x, [c]: v }));
  return (
    <Hoja titulo={deuda ? 'Editar deuda' : 'Agregar una deuda'} onCerrar={onCerrar}>
      <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); guardar(() => repo.guardarDeuda(deuda?.id, f), onCerrar); }}>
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
  const [f, setF] = useState(() => ({ monto: estadoDeuda(deuda, datos.abonos).valorProxima, fecha: fechaLocal(), metodo: 'transferencia' }));
  const { guardando, error, guardar } = useGuardar();
  const poner = c => v => setF(x => ({ ...x, [c]: v }));
  return (
    <Hoja titulo={`Pago a ${deuda.nombre}`} onCerrar={onCerrar}>
      <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); guardar(() => repo.registrarAbono(deuda.id, f), onCerrar); }}>
        <Campo titulo="¿Cuánto se pagó?" ayuda="Puede ser la cuota completa o solo una parte"><CampoDinero required valor={f.monto} onCambiar={poner('monto')} /></Campo>
        <Opciones titulo="¿Cómo se pagó?" valor={f.metodo} opciones={MEDIOS} onCambiar={poner('metodo')} />
        <Campo titulo="Fecha del pago"><input type="date" required max={fechaLocal()} className="campo" value={f.fecha} onChange={e => poner('fecha')(e.target.value)} /></Campo>
        <MensajeError>{error}</MensajeError>
        <button disabled={guardando} className="boton boton-principal">{guardando ? 'Guardando…' : 'Guardar pago'}</button>
      </form>
    </Hoja>
  );
}
