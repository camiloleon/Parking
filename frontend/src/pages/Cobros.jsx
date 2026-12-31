import { useState } from 'react';
import { Check } from 'lucide-react';
import Encabezado, { Dato } from '../components/Encabezado';
import FormularioCobro from '../components/FormularioCobro';
import HojaAnular from '../components/HojaAnular';
import { Hoja, Icono, Lista, Placa, Tarjeta, Vacio } from '../components/ui';
import { useDatos } from '../datos/contexto';
import { fechaCorta, fechaLocal, formatoPesos, nombreMes, pagadoHasta, porVencer, resumenFinanciero, saldoDe } from '../datos/dominio';

const PAGOS_VISIBLES = 12;

export default function Cobros() {
  const { datos, repo } = useDatos();
  const [cobro, setCobro] = useState(null);
  const [anular, setAnular] = useState(null);
  const [cuantos, setCuantos] = useState(PAGOS_VISIBLES);
  const clientes = new Map(datos.clientes.map(c => [c.id, c]));
  const nombre = x => clientes.get(x.clienteId)?.nombre || 'Sin nombre';
  const r = resumenFinanciero(datos);

  const contratos = datos.contratos.map(contrato => ({ contrato, saldo: saldoDe(contrato) }));
  const cuotaQueSigue = saldo => saldo.pendientes[0] || porVencer(saldo)[0];
  const primeraFecha = x => cuotaQueSigue(x.saldo).vence;
  const porFecha = (a, b) => primeraFecha(a).localeCompare(primeraFecha(b));
  const vencidos = contratos.filter(x => x.saldo.vencidas.length).sort(porFecha);
  const proximos = contratos.filter(x => !x.saldo.vencidas.length && cuotaQueSigue(x.saldo)).sort(porFecha);
  const alDia = contratos.filter(x => x.contrato.estado === 'activo' && !cuotaQueSigue(x.saldo)).sort((a, b) => a.contrato.puesto - b.contrato.puesto);
  const pagos = [...datos.pagos].sort((a, b) => b.fecha.localeCompare(a.fecha));

  const fila = ({ contrato: c, saldo }) => {
    const vencido = saldo.vencidas.length > 0;
    return (
      <li key={c.id} className="flex max-[359px]:flex-wrap items-center gap-3 px-5 py-3.5">
        <div className="flex-1 min-w-0">
          <p className="font-semibold leading-snug">{nombre(c)}</p>
          <p className="text-sm text-suave mt-0.5"><Placa placa={c.vehiculoId} className="text-xs mr-1.5" />{c.estado === 'activo' ? `Puesto ${c.puesto}` : 'Ya salió'}</p>
        </div>
        <div className="text-right">
          <p className={`cifra text-lg ${vencido ? 'text-alerta' : ''}`}>{formatoPesos(vencido ? saldo.totalVencido : saldo.total || cuotaQueSigue(saldo).monto)}</p>
          <p className="text-sm text-suave"><span className="max-sm:sr-only">{vencido ? 'Venció' : 'Vence'} el </span>{fechaCorta(primeraFecha({ saldo }))}</p>
        </div>
        <button onClick={() => setCobro(c)} aria-label={`Cobrar a ${nombre(c)}`} className={`boton boton-chico shrink-0 max-[359px]:w-full ${vencido ? 'boton-principal' : 'boton-secundario'}`}>Cobrar</button>
      </li>
    );
  };

  // Lo pendiente que no ha vencido, más las cuotas que empiezan en estos días.
  const porCobrarPronto = r.porCobrar - r.vencido + contratos.reduce((s, { saldo }) => s + porVencer(saldo).filter(c => c === saldo.proxima).reduce((t, c) => t + c.monto, 0), 0);
  const tramos = [['Recibido', r.cobradoMes, 'bg-white'], ['Por vencer', porCobrarPronto, 'bg-white/35'], ['Vencido', r.vencido, 'bg-placa']];
  const visibles = pagos.slice(0, cuantos);
  const meses = [...new Set(visibles.map(p => p.fecha.slice(0, 7)))].map(mes => [mes, visibles.filter(p => p.fecha.startsWith(mes))]);

  return (
    <>
      <Encabezado titulo="Cobros" detalle={nombreMes(fechaLocal().slice(0, 7))}>
        <div className="flex flex-col gap-4 max-w-3xl">
          <div className="flex gap-1 h-3" aria-hidden>
            {tramos.map(([t, monto, color]) => monto > 0 && <span key={t} className={`rounded-full min-w-3 ${color}`} style={{ flexGrow: monto, flexBasis: 0 }} />)}
          </div>
          <dl className="grid grid-cols-3 gap-3">
            {tramos.map(([t, monto, color]) => (
              <Dato key={t} titulo={<span className="flex items-center gap-2"><span aria-hidden className={`size-2.5 rounded-full shrink-0 ${color}`} />{t}</span>}>{formatoPesos(monto)}</Dato>
            ))}
          </dl>
        </div>
      </Encabezado>

      <div className="contenido -mt-10 grid gap-5 lg:grid-cols-2 items-start">
        <div className="flex flex-col gap-5">
          <Tarjeta titulo="Vencidos">
            {vencidos.length ? <Lista>{vencidos.map(fila)}</Lista>
              : <p className="flex items-center gap-3 px-5 pt-1 pb-5"><Icono tono="bien"><Check size={22} /></Icono>Nadie tiene pagos vencidos.</p>}
          </Tarjeta>
          {proximos.length > 0 && <Tarjeta titulo="Por vencer"><Lista>{proximos.map(fila)}</Lista></Tarjeta>}
          {alDia.length > 0 && (
            <Tarjeta titulo="Al día">
              <Lista>
                {alDia.map(({ contrato: c }) => (
                  <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold leading-snug">{nombre(c)}</p>
                      <p className="text-sm text-bien mt-0.5"><Placa placa={c.vehiculoId} className="text-xs mr-1.5" />{pagadoHasta(c) ? `Hasta el ${fechaCorta(pagadoHasta(c))}` : `Empieza el ${fechaCorta(c.fechaInicio)}`}</p>
                    </div>
                    <button onClick={() => setCobro(c)} aria-label={`Cobrar por adelantado a ${nombre(c)}`} className="boton boton-chico boton-secundario shrink-0">Adelantar</button>
                  </li>
                ))}
              </Lista>
            </Tarjeta>
          )}
        </div>

        <Tarjeta titulo="Pagos recibidos">
          {!pagos.length && <Vacio>Todavía no hay pagos. Al cobrar una cuota, aparece aquí.</Vacio>}
          {meses.map(([mes, lista]) => (
            <section key={mes}>
              <h3 className="font-sans text-sm font-semibold text-suave bg-piso px-5 py-2">{nombreMes(mes)}</h3>
              <Lista>
                {lista.map(p => (
                  <li key={p.id} className="flex items-center gap-3 pl-5 py-1.5">
                    <div className="flex-1 min-w-0 py-1">
                      <p className="font-semibold leading-snug">{nombre(p)}</p>
                      <p className="text-sm text-suave">{p.etiqueta}, {p.metodo}, {fechaCorta(p.fecha)}</p>
                      {p.anulado && <p className="text-sm text-alerta">Anulado: {p.motivoAnulacion}</p>}
                    </div>
                    <span className={p.anulado ? 'line-through text-suave pr-5' : 'cifra'}>{formatoPesos(p.monto)}</span>
                    {!p.anulado && (
                      <button className="min-h-11 pl-1 pr-5 text-sm text-suave underline hover:text-alerta"
                        onClick={() => setAnular({ detalle: `${nombre(p)}, ${p.etiqueta}, ${formatoPesos(p.monto)}.`, fn: m => repo.anularPago(p.id, m) })}>Anular</button>
                    )}
                  </li>
                ))}
              </Lista>
            </section>
          ))}
          {pagos.length > cuantos && <button onClick={() => setCuantos(cuantos + 30)} className="w-full min-h-13 border-t border-linea font-semibold text-marca hover:bg-piso">Ver pagos anteriores</button>}
        </Tarjeta>
      </div>

      {cobro && (
        <Hoja titulo={`Cobrar a ${nombre(cobro)}`} onCerrar={() => setCobro(null)}>
          <FormularioCobro contrato={datos.contratos.find(c => c.id === cobro.id)} cliente={clientes.get(cobro.clienteId)} onListo={() => setCobro(null)} />
        </Hoja>
      )}
      {anular && <HojaAnular titulo="Anular pago" detalle={anular.detalle} onAnular={anular.fn} onCerrar={() => setAnular(null)} />}
    </>
  );
}
