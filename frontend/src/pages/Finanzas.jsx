import { useState } from "react";
import Encabezado from "../components/Encabezado";
import ModalAnular from "../components/ModalAnular";
import ModalPago from "../components/ModalPago";
import { useGuardar } from "../components/useGuardar";
import { botonPrincipal, campo, etiqueta } from "../components/estilos";
import { useDatos } from "../datos/contexto";
import { cuotasDe, fechaLocal, formatoFecha, formatoPesos, resumenFinanciero, saldoDe } from "../datos/dominio";

const PESTANAS = [["mora", "En mora"], ["cuotas", "Cuotas"], ["pagos", "Pagos"], ["gastos", "Gastos"]];
const CATEGORIAS = { servicio: "Servicios", mantenimiento: "Mantenimiento", nomina: "Nómina", otro: "Otro" };
const tarjeta = "bg-gray-900 border border-gray-800 rounded-xl px-4 py-3";
const porFecha = (a, b) => b.fecha.localeCompare(a.fecha);

function Dato({ titulo, valor, color = "text-white" }) {
  return (
    <div className={`${tarjeta} min-w-0`}>
      <p className="text-xs text-gray-400">{titulo}</p>
      <p className={`text-lg sm:text-xl font-bold ${color}`}>{valor}</p>
    </div>
  );
}

const Vacio = ({ children }) => <p className="text-gray-400 text-sm text-center py-8">{children}</p>;

export default function Finanzas() {
  const { datos, repo } = useDatos();
  const [pestana, setPestana] = useState("mora");
  const [pago, setPago] = useState(null);
  const [anular, setAnular] = useState(null);
  const r = resumenFinanciero(datos);

  const clientes = new Map(datos.clientes.map(c => [c.id, c]));
  const nombre = x => clientes.get(x.clienteId)?.nombre || "Sin nombre";
  const descripcion = c => `Puesto ${c.puesto}, ${nombre(c)}, ${c.vehiculoId}`;
  const contratos = datos.contratos
    .map(c => ({ ...c, saldo: saldoDe(c) }))
    // Un contrato terminado sigue en la lista mientras deba algo.
    .filter(c => c.estado === "activo" || c.saldo.total > 0)
    .sort((a, b) => a.puesto - b.puesto);
  const enMora = contratos.filter(c => c.saldo.totalVencido > 0);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 pb-10">
      <Encabezado />
      <main className="max-w-4xl mx-auto px-3 mt-5">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
          <Dato titulo="Cobrado este mes" valor={formatoPesos(r.cobradoMes)} color="text-green-400" />
          <Dato titulo="Vencido" valor={formatoPesos(r.vencido)} color={r.vencido ? "text-red-400" : "text-white"} />
          <Dato titulo="Por cobrar en total" valor={formatoPesos(r.porCobrar)} color="text-yellow-400" />
          <Dato titulo="Total recaudado" valor={formatoPesos(r.recaudado)} />
          <Dato titulo="Total gastos" valor={formatoPesos(r.gastado)} />
          <Dato titulo="Recaudado menos gastos" valor={formatoPesos(r.neto)} color={r.neto < 0 ? "text-red-400" : "text-green-400"} />
        </div>

        <div className="flex gap-1 mb-4 bg-gray-900 border border-gray-800 rounded-xl p-1">
          {PESTANAS.map(([id, texto]) => (
            <button key={id} onClick={() => setPestana(id)} aria-pressed={pestana === id}
              className={`flex-1 px-2 py-2 rounded-lg text-sm ${
                pestana === id ? "bg-green-500 text-black font-bold" : "text-gray-400 hover:text-white"}`}>{texto}</button>
          ))}
        </div>

        {pestana === "mora" && (
          <div className="space-y-2">
            {enMora.length === 0 && <Vacio>Nadie está en mora.</Vacio>}
            {enMora.map(c => (
              <div key={c.id} className="bg-red-950/30 border border-red-800/50 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-red-300">{descripcion(c)}</p>
                  <p className="text-sm text-gray-400">
                    {formatoPesos(c.saldo.totalVencido)}, vencido desde el {formatoFecha(c.saldo.vencidas[0].vence)}
                    {c.estado === "terminado" && " (ya salió)"}
                  </p>
                </div>
                <button onClick={() => setPago({ contrato: c, cuotas: c.saldo.vencidas })} className={`${botonPrincipal} shrink-0`}>Cobrar</button>
              </div>
            ))}
          </div>
        )}

        {pestana === "cuotas" && (
          <div className="space-y-4">
            {contratos.length === 0 && <Vacio>No hay puestos ocupados.</Vacio>}
            {contratos.map(c => (
              <section key={c.id} className={tarjeta}>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h2 className="text-sm font-bold text-white">{descripcion(c)}{c.estado === "terminado" && " (ya salió)"}</h2>
                  {c.saldo.pendientes.length > 1 && (
                    <button onClick={() => setPago({ contrato: c, cuotas: c.saldo.pendientes })} className="text-sm text-green-400 shrink-0 py-1">
                      Cobrar las {c.saldo.pendientes.length}
                    </button>
                  )}
                </div>
                <ul className="divide-y divide-gray-800">
                  {cuotasDe(c).map(q => (
                    <li key={q.n} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span>
                        {q.etiqueta}{" "}
                        <span className={q.pagoId ? "text-green-400" : q.vencida ? "text-red-400" : "text-yellow-400"}>
                          {q.pagoId ? "pagada" : q.vencida ? `venció el ${formatoFecha(q.vence)}` : `vence el ${formatoFecha(q.vence)}`}
                        </span>
                      </span>
                      <span className="flex items-center gap-3 shrink-0">
                        {formatoPesos(q.monto)}
                        {!q.pagoId && <button onClick={() => setPago({ contrato: c, cuotas: [q] })} className="text-green-400 font-semibold py-1">Cobrar</button>}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        {pestana === "pagos" && (
          <div className="space-y-2">
            {datos.pagos.length === 0 && <Vacio>Todavía no hay pagos.</Vacio>}
            {[...datos.pagos].sort(porFecha).map(p => (
              <Movimiento key={p.id} x={p} titulo={descripcion(p)} detalle={`${p.etiqueta}, ${formatoFecha(p.fecha)}, ${p.metodo}`}
                onAnular={() => setAnular({ titulo: "Anular pago", detalle: `${p.etiqueta}, ${formatoPesos(p.monto)}.`, fn: m => repo.anularPago(p.id, m) })} />
            ))}
          </div>
        )}

        {pestana === "gastos" && (
          <div className="space-y-2">
            <FormularioGasto repo={repo} />
            {datos.gastos.length === 0 && <Vacio>Todavía no hay gastos.</Vacio>}
            {[...datos.gastos].sort(porFecha).map(g => (
              <Movimiento key={g.id} x={g} titulo={g.descripcion} detalle={`${CATEGORIAS[g.categoria] || g.categoria}, ${formatoFecha(g.fecha)}`}
                onAnular={() => setAnular({ titulo: "Anular gasto", detalle: `${g.descripcion}, ${formatoPesos(g.monto)}.`, fn: m => repo.anularGasto(g.id, m) })} />
            ))}
          </div>
        )}
      </main>

      {pago && <ModalPago {...pago} titulo={descripcion(pago.contrato)} onCerrar={() => setPago(null)} />}
      {anular && <ModalAnular titulo={anular.titulo} detalle={anular.detalle} onAnular={anular.fn} onCerrar={() => setAnular(null)} />}
    </div>
  );
}

function Movimiento({ x, titulo, detalle, onAnular }) {
  return (
    <div className={`${tarjeta} flex items-center justify-between gap-3`}>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-white">{titulo}</p>
        <p className="text-sm text-gray-400">{detalle}</p>
        {x.anulado && <p className="text-sm text-red-400">Anulado: {x.motivoAnulacion}</p>}
      </div>
      <div className="flex items-center gap-3 shrink-0 text-sm">
        <span className={x.anulado ? "line-through text-gray-500" : "font-bold"}>{formatoPesos(x.monto)}</span>
        {!x.anulado && <button onClick={onAnular} className="text-gray-400 hover:text-red-400 py-1">Anular</button>}
      </div>
    </div>
  );
}

function FormularioGasto({ repo }) {
  const vacio = () => ({ fecha: fechaLocal(), categoria: "servicio", descripcion: "", monto: "" });
  const [f, setF] = useState(vacio);
  const { guardando, error, guardar } = useGuardar();
  const poner = c => e => setF(x => ({ ...x, [c]: e.target.value }));
  return (
    <form className={`${tarjeta} grid grid-cols-2 gap-3`}
      onSubmit={e => { e.preventDefault(); guardar(() => repo.registrarGasto(f), () => setF(vacio())); }}>
      <label><span className={etiqueta}>Fecha</span><input type="date" className={campo} value={f.fecha} onChange={poner("fecha")} /></label>
      <label><span className={etiqueta}>Categoría</span>
        <select className={campo} value={f.categoria} onChange={poner("categoria")}>
          {Object.entries(CATEGORIAS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select></label>
      <label><span className={etiqueta}>Descripción</span><input className={campo} value={f.descripcion} onChange={poner("descripcion")} /></label>
      <label><span className={etiqueta}>Monto</span><input type="number" min="1" className={campo} value={f.monto} onChange={poner("monto")} /></label>
      {error && <p role="alert" className="col-span-2 text-red-400 text-sm">{error}</p>}
      <button disabled={guardando} className={`${botonPrincipal} col-span-2`}>Agregar gasto</button>
    </form>
  );
}
