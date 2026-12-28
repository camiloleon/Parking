import { useState } from "react";
import Encabezado from "../components/Encabezado";
import ModalPuesto from "../components/ModalPuesto";
import { useDatos } from "../datos/contexto";
import { armarPuestos, formatoPesos } from "../datos/dominio";

const COLORES = {
  libre:   "border-green-500 bg-green-950/40 text-green-400",
  ocupado: "border-blue-500 bg-blue-950/40 text-blue-300",
  mora:    "border-red-500 bg-red-950/40 text-red-400",
};

export default function Dashboard() {
  const { datos } = useDatos();
  const [abierto, setAbierto] = useState(null);
  const puestos = armarPuestos(datos);
  const cuenta = estado => puestos.filter(p => p.estado === estado).length;
  const puestoAbierto = puestos.find(p => p.numero === abierto);

  return (
    <div className="min-h-screen bg-gray-950 pb-10">
      <Encabezado />
      <main className="max-w-2xl mx-auto px-3 pt-5">
        <p className="text-sm text-gray-400 mb-4">
          {cuenta("libre")} libres, {cuenta("ocupado")} al día, {cuenta("mora")} en mora
        </p>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {puestos.map(p => (
            <button key={p.numero} onClick={() => setAbierto(p.numero)}
              className={`rounded-xl border-2 p-3 min-w-0 flex flex-col items-center gap-0.5 ${COLORES[p.estado]}`}>
              <span className="text-2xl font-black text-white">{p.numero}</span>
              <span className="text-xs font-bold capitalize">{p.estado}</span>
              {p.contrato && (
                <>
                  <span className="text-xs text-gray-200 truncate w-full text-center">{p.cliente?.nombre}</span>
                  <span className="text-xs text-gray-400 font-mono">{p.contrato.vehiculoId}</span>
                  {p.saldo.totalVencido > 0 && <span className="text-xs font-bold">{formatoPesos(p.saldo.totalVencido)}</span>}
                </>
              )}
            </button>
          ))}
        </div>
      </main>
      {puestoAbierto && (
        <ModalPuesto key={abierto} puesto={puestoAbierto} puestos={puestos} onCerrar={() => setAbierto(null)} />
      )}
    </div>
  );
}
