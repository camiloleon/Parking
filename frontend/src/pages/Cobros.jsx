import { useState } from 'react';
import FormularioCobro from '../components/FormularioCobro';
import HojaAnular from '../components/HojaAnular';
import { Hoja, Lista, Placa, Vacio } from '../components/ui';
import { useDatos } from '../datos/contexto';
import { cuotasDe, fechaCorta, fechaLocal, formatoPesos, nombreMes, resumenFinanciero, saldoDe } from '../datos/dominio';

export default function Cobros() {
  const { datos, repo } = useDatos();
  const [cobro, setCobro] = useState(null);
  const [anular, setAnular] = useState(null);
  const clientes = new Map(datos.clientes.map(c => [c.id, c]));
  const nombre = x => clientes.get(x.clienteId)?.nombre || 'Sin nombre';
  const r = resumenFinanciero(datos);

  const contratos = datos.contratos.map(contrato => ({ contrato, saldo: saldoDe(contrato) }));
  const primeraFecha = x => x.saldo.pendientes[0].vence;
  const porFecha = (a, b) => primeraFecha(a).localeCompare(primeraFecha(b));
  const vencidos = contratos.filter(x => x.saldo.vencidas.length).sort(porFecha);
  const proximos = contratos.filter(x => x.saldo.total && !x.saldo.vencidas.length).sort(porFecha);
  const alDia = contratos.filter(x => x.contrato.estado === 'activo' && !x.saldo.total).sort((a, b) => a.contrato.puesto - b.contrato.puesto);
  const pagos = [...datos.pagos].sort((a, b) => b.fecha.localeCompare(a.fecha));

  const fila = ({ contrato: c, saldo }) => {
    const vencido = saldo.vencidas.length > 0;
    return (
      <li key={c.id} className="flex items-center gap-3 px-4 py-3">
        <div className="flex-1 min-w-0">
          <p className="font-semibold leading-tight">{nombre(c)} <Placa placa={c.vehiculoId} className="text-xs align-middle ml-1" /></p>
          <p className="text-sm text-suave">
            {c.estado === 'activo' ? `Puesto ${c.puesto}` : 'Ya salió'}, {vencido ? 'venció' : 'vence'} el {fechaCorta(primeraFecha({ saldo }))}
          </p>
          <p className={`font-extrabold ${vencido ? 'text-alerta' : ''}`}>{formatoPesos(vencido ? saldo.totalVencido : saldo.total)}</p>
        </div>
        <button onClick={() => setCobro(c)} aria-label={`Cobrar a ${nombre(c)}`} className={`boton shrink-0 ${vencido ? 'boton-principal' : 'boton-secundario'}`}>Cobrar</button>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-7">
      <header>
        <h1 className="text-2xl font-extrabold">Cobros</h1>
        <p className="text-lg">
          {nombreMes(fechaLocal().slice(0, 7)).split(' ')[0]}: recibiste <strong>{formatoPesos(r.cobradoMes)}</strong>.{' '}
          {r.porCobrar > 0 ? <>Falta cobrar <strong>{formatoPesos(r.porCobrar)}</strong>{r.vencido > 0 && <>; de eso, <strong className="text-alerta">{formatoPesos(r.vencido)}</strong> ya venció</>}.</> : 'No falta nada por cobrar.'}
        </p>
      </header>

      <div className="grid gap-7 lg:grid-cols-2 items-start">
        <div className="flex flex-col gap-7">
          <section>
            <h2 className="text-lg font-extrabold mb-2">Vencidos</h2>
            {vencidos.length ? <Lista>{vencidos.map(fila)}</Lista> : <p className="bg-bien-claro text-bien font-semibold rounded-xl p-4">Nadie tiene pagos vencidos.</p>}
          </section>
          {proximos.length > 0 && <section><h2 className="text-lg font-extrabold mb-2">Por vencer</h2><Lista>{proximos.map(fila)}</Lista></section>}
          {alDia.length > 0 && (
            <section>
              <h2 className="text-lg font-extrabold mb-2">Al día</h2>
              <Lista>
                {alDia.map(({ contrato: c }) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="font-semibold">{nombre(c)} <Placa placa={c.vehiculoId} className="text-xs align-middle ml-1" /></span>
                    <span className="text-sm text-suave text-right">{cuotasDe(c).length ? `Hasta el ${fechaCorta(cuotasDe(c).at(-1).vence)}` : `Empieza el ${fechaCorta(c.fechaInicio)}`}</span>
                  </li>
                ))}
              </Lista>
            </section>
          )}
        </div>

        <section>
          <h2 className="text-lg font-extrabold mb-2">Pagos recibidos</h2>
          {!pagos.length && <Vacio>Todavía no hay pagos. Al cobrar una cuota, aparece aquí.</Vacio>}
          {pagos.length > 0 && (
            <Lista>
              {pagos.map(p => (
                <li key={p.id} className="flex items-center gap-3 pl-4 py-2">
                  <div className="flex-1 min-w-0 py-1">
                    <p className="font-semibold leading-tight">{nombre(p)}</p>
                    <p className="text-sm text-suave">{p.etiqueta}, {p.metodo}, {fechaCorta(p.fecha)}</p>
                    {p.anulado && <p className="text-sm text-alerta">Anulado: {p.motivoAnulacion}</p>}
                  </div>
                  <span className={p.anulado ? 'line-through text-suave pr-4' : 'font-bold'}>{formatoPesos(p.monto)}</span>
                  {!p.anulado && (
                    <button className="min-h-11 pl-1 pr-4 text-sm text-suave underline"
                      onClick={() => setAnular({ detalle: `${nombre(p)}, ${p.etiqueta}, ${formatoPesos(p.monto)}.`, fn: m => repo.anularPago(p.id, m) })}>Anular</button>
                  )}
                </li>
              ))}
            </Lista>
          )}
        </section>
      </div>

      {cobro && (
        <Hoja titulo={`Cobrar a ${nombre(cobro)}`} onCerrar={() => setCobro(null)}>
          <FormularioCobro contrato={datos.contratos.find(c => c.id === cobro.id)} cliente={clientes.get(cobro.clienteId)} onListo={() => setCobro(null)} />
        </Hoja>
      )}
      {anular && <HojaAnular titulo="Anular pago" detalle={anular.detalle} onAnular={anular.fn} onCerrar={() => setAnular(null)} />}
    </div>
  );
}
