import { useState } from 'react';
import { Check, KeyRound, LogOut, MessageCircle } from 'lucide-react';
import Carro from '../components/Carro';
import Encabezado from '../components/Encabezado';
import { useGuardar } from '../components/useGuardar';
import { Campo, Etiqueta, Hoja, Lista, MensajeError, Placa, Tarjeta, Vacio } from '../components/ui';
import {
  NOMBRE, cuotasDe, enlaceWhatsApp, fechaCorta, fechaLocal, formatoPesos, llavesPorDevolver, mensajeDeRetiro, pagadoHasta, precioActual, precioProgramado, primeraCuotaDesde,
  retiroPedido, saldoAlSalir, saldoDe, ultimaFechaDeRetiro,
} from '../datos/dominio';

const textoLlaves = n => (n === 1 ? 'la llave' : `las ${n} llaves`);

// Lo que ve el cliente: su puesto, su cuenta y su retiro. Nada de los demás.
export default function PortalCliente({ datos, repo, sinConexion, onSalir }) {
  const activos = datos.contratos.filter(c => c.estado === 'activo').sort((a, b) => a.puesto - b.puesto);
  const anteriores = datos.contratos.filter(c => c.estado === 'terminado').sort((a, b) => b.fechaFin.localeCompare(a.fechaFin));
  return (
    <>
      {sinConexion && <p role="status" className="sticky top-0 z-20 bg-placa text-tinta text-sm font-semibold text-center py-1.5 px-3">Sin conexión. Lo que ves puede no estar al día.</p>}
      <Encabezado titulo={`Hola, ${datos.cliente?.nombre || ''}`} detalle={NOMBRE}
        accion={<button onClick={onSalir} className="min-h-11 flex items-center gap-2 font-semibold focus-visible:outline-placa"><LogOut size={20} aria-hidden />Salir</button>} />
      <main className="contenido -mt-10 pb-12 flex flex-col gap-8">
        {!datos.contratos.length && <section className="tarjeta"><Vacio>Todavía no tienes un puesto asignado.</Vacio></section>}
        {activos.map(c => <Puesto key={c.id} contrato={c} datos={datos} repo={repo} />)}
        {anteriores.map(c => <Anterior key={c.id} contrato={c} datos={datos} />)}
      </main>
    </>
  );
}

function Puesto({ contrato, datos, repo }) {
  const carro = datos.vehiculos.find(v => v.id === contrato.vehiculoId);
  const llaves = contrato.entrega?.llaves || 0;
  const programado = precioProgramado(contrato);
  const cambio = programado ? `. Pasa a ${formatoPesos(programado.valor)} desde tu cuota del ${fechaCorta(primeraCuotaDesde(contrato, programado.desde))}` : '';
  return (
    <section aria-label={`Puesto ${contrato.puesto}`} className="grid gap-5 lg:grid-cols-2 items-start">
      <div className="flex flex-col gap-5">
        <div className="patio block px-5 py-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-white/80">Tu puesto</p>
              <p className="puesto-numero text-7xl mt-2">{contrato.puesto}</p>
            </div>
            <div className="text-center">
              <Carro color={carro?.color} tipo={carro?.tipo} ancho className="h-24" />
              <Placa placa={contrato.vehiculoId} className="text-2xl mt-2" />
            </div>
          </div>
        </div>
        <Saldo contrato={contrato} datos={datos} />
        <Retiro contrato={contrato} datos={datos} repo={repo} />
      </div>
      <Cuenta contrato={contrato} pagos={datos.pagos}
        detalle={`${formatoPesos(precioActual(contrato))} por ${contrato.duracion === 'mes' ? 'mes' : 'día'}, ${contrato.pagaAlFinal ? 'que pagas al terminar' : 'por adelantado'}, desde el ${fechaCorta(contrato.fechaInicio)}${cambio}${llaves ? `. Tienes ${llaves === 1 ? 'una llave' : `${llaves} llaves`}` : ''}`} />
    </section>
  );
}

function Saldo({ contrato, datos }) {
  const saldo = saldoDe(contrato);
  const hasta = pagadoHasta(contrato);
  const debe = saldo.vencidas.length > 0;
  return (
    <section className="tarjeta p-5 flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h2 className={`text-lg ${debe ? 'text-alerta' : saldo.total ? '' : 'text-bien'}`}>{debe ? 'Tienes un pago vencido' : saldo.total ? 'Próximo pago' : 'Estás al día'}</h2>
          <p className="text-suave">
            {debe ? `Venció el ${fechaCorta(saldo.vencidas[0].vence)}`
              : saldo.total ? `Vence el ${fechaCorta(saldo.pendientes[0].vence)}`
                : hasta ? `Pagado hasta el ${fechaCorta(hasta)}` : `Se cobra desde el ${fechaCorta(contrato.fechaInicio)}`}
          </p>
        </div>
        {saldo.total > 0 && <p className={`cifra text-3xl ${debe ? 'text-alerta' : ''}`}>{formatoPesos(debe ? saldo.totalVencido : saldo.total)}</p>}
      </div>
      <ComoPagar saldo={saldo} datos={datos} />
    </section>
  );
}

const ComoPagar = ({ saldo, datos }) => saldo.total > 0 && datos.cobro?.texto && (
  <p className="bg-piso rounded-xl px-4 py-3"><span className="block text-sm text-suave">Puedes pagar así</span><span className="font-semibold select-all">{datos.cobro.texto}</span></p>
);

function Cuenta({ contrato, pagos, detalle }) {
  const porId = new Map(pagos.map(p => [p.id, p]));
  const cuotas = cuotasDe(contrato).reverse();
  return (
    <Tarjeta titulo="Estado de cuenta">
      <p className="px-5 pb-3 text-suave">{detalle}</p>
      {!cuotas.length && <Vacio>Todavía no hay cuotas.</Vacio>}
      <Lista>
        {cuotas.map(c => {
          const pago = porId.get(c.pagoId);
          return (
            <li key={c.n} className="px-5 py-3 flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{c.etiqueta}</p>
                <p className="text-sm text-suave">{pago ? `Pagaste el ${fechaCorta(pago.fecha)}, ${pago.metodo}` : `${c.vencida ? 'Venció' : 'Vence'} el ${fechaCorta(c.vence)}`}</p>
              </div>
              <div className="text-right">
                <p className="cifra">{formatoPesos(pago ? pago.monto : c.monto)}</p>
                <Etiqueta tono={c.pagoId ? 'bien' : c.vencida ? 'alerta' : 'neutro'}>{c.pagoId ? 'Pagada' : c.vencida ? 'Vencida' : 'Por pagar'}</Etiqueta>
              </div>
            </li>
          );
        })}
      </Lista>
    </Tarjeta>
  );
}

function Retiro({ contrato, datos, repo }) {
  const [abierto, setAbierto] = useState(false);
  const { guardando, error, guardar } = useGuardar();
  const pedido = retiroPedido(contrato, datos.retiros);
  const llaves = contrato.entrega?.llaves || 0;
  if (!pedido) {
    return (
      <section className="tarjeta p-5 flex flex-col items-start gap-3">
        <div>
          <h2 className="text-lg">¿Vas a dejar el puesto?</h2>
          <p className="text-suave">Avisa qué día te vas{llaves ? ` y entrega ${textoLlaves(llaves)}` : ''}. Un administrador confirma la salida.</p>
        </div>
        <button onClick={() => setAbierto(true)} className="boton boton-secundario">Pedir retiro</button>
        {abierto && <Hoja titulo="Pedir retiro" onCerrar={() => setAbierto(false)}><PedirRetiro contrato={contrato} repo={repo} onListo={() => setAbierto(false)} /></Hoja>}
      </section>
    );
  }
  const debera = saldoAlSalir(contrato, pedido.fecha).total;
  const aviso = enlaceWhatsApp(datos.contacto?.texto, mensajeDeRetiro({ nombre: datos.cliente?.nombre, contrato, fecha: pedido.fecha }));
  return (
    <section className="tarjeta p-5 flex flex-col gap-4">
      <div>
        <h2 className="text-lg">Pediste retirarte el {fechaCorta(pedido.fecha)}</h2>
        <p className="text-suave">El puesto sigue siendo tuyo, y se sigue cobrando, hasta que un administrador confirme la salida.</p>
      </div>
      <ol className="flex flex-col gap-3">
        <Paso listo>Pediste el retiro</Paso>
        {llaves > 0 && <Paso icono={<KeyRound size={18} />}>Entrega {textoLlaves(llaves)} a un administrador</Paso>}
        {debera > 0 && <Paso>Paga lo pendiente: {formatoPesos(debera)} si sales ese día</Paso>}
        <Paso>El administrador confirma y termina tu contrato</Paso>
      </ol>
      <MensajeError>{error}</MensajeError>
      {aviso && <a href={aviso} target="_blank" rel="noopener noreferrer" className="boton boton-principal"><MessageCircle size={20} aria-hidden />Avisar por WhatsApp</a>}
      <button disabled={guardando} onClick={() => guardar(() => repo.cancelarRetiro(contrato.id, pedido.fecha))} className="boton boton-secundario">Ya no me voy</button>
    </section>
  );
}

const Paso = ({ listo, icono, children }) => (
  <li className="flex items-center gap-3">
    <span aria-hidden className={`size-8 shrink-0 grid place-items-center rounded-full ${listo ? 'bg-bien text-white' : 'bg-marca-claro text-marca'}`}>{listo ? <Check size={18} /> : icono || <span className="size-2 rounded-full bg-marca" />}</span>
    <span className={listo ? 'text-suave' : 'font-semibold'}>{children}</span>
  </li>
);

function PedirRetiro({ contrato, repo, onListo }) {
  const [fecha, setFecha] = useState('');
  const { guardando, error, guardar } = useGuardar();
  const hoy = fechaLocal();
  const llaves = contrato.entrega?.llaves || 0;
  const { total } = fecha >= hoy ? saldoAlSalir(contrato, fecha) : { total: 0 };
  return (
    <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); guardar(() => repo.pedirRetiro(contrato.id, fecha), onListo); }}>
      <Campo titulo="¿Qué día te vas?">
        <input type="date" required min={hoy} max={ultimaFechaDeRetiro(hoy)} className="campo" value={fecha} onChange={e => setFecha(e.target.value)} />
      </Campo>
      {fecha >= hoy && <p>{total > 0 ? <>Si sales ese día, te queda por pagar <strong>{formatoPesos(total)}</strong>.</> : 'Si sales ese día, no debes nada.'}</p>}
      {llaves > 0 && (
        <p className="bg-aviso-claro rounded-xl p-4 flex gap-3"><KeyRound size={22} aria-hidden className="shrink-0" />
          <span>Entrega {textoLlaves(llaves)} a un administrador. Tu salida se confirma cuando {llaves === 1 ? 'la' : 'las'} reciba.</span></p>
      )}
      <MensajeError>{error}</MensajeError>
      <button disabled={guardando || !fecha} className="boton boton-principal">{guardando ? 'Enviando…' : 'Pedir retiro'}</button>
    </form>
  );
}

function Anterior({ contrato, datos }) {
  const saldo = saldoDe(contrato);
  const faltan = llavesPorDevolver(contrato);
  return (
    <section aria-label={`Contrato anterior, puesto ${contrato.puesto}`} className="grid gap-5 lg:grid-cols-2 items-start">
      <div className="tarjeta p-5 flex flex-col gap-3">
        <div>
          <h2 className="text-lg">Saliste del puesto {contrato.puesto}</h2>
          <p className="text-suave">El {fechaCorta(contrato.fechaFin)}, con el carro <Placa placa={contrato.vehiculoId} className="text-xs" /></p>
        </div>
        {contrato.entrega?.llaves > 0 && <p className={faltan ? 'text-alerta font-semibold' : ''}>{faltan ? `Falta que entregues ${textoLlaves(faltan)}.` : contrato.entrega.llaves === 1 ? 'Ya entregaste la llave.' : 'Ya entregaste las llaves.'}</p>}
        <p className={`font-semibold ${saldo.total ? 'text-alerta' : 'text-bien'}`}>{saldo.total ? `Quedó pendiente ${formatoPesos(saldo.total)}.` : 'No debes nada.'}</p>
        <ComoPagar saldo={saldo} datos={datos} />
      </div>
      <Cuenta contrato={contrato} pagos={datos.pagos} detalle={`Desde el ${fechaCorta(contrato.fechaInicio)} hasta el ${fechaCorta(contrato.fechaFin)}`} />
    </section>
  );
}
