import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import Carro from './Carro';
import { Placa } from './ui';

let yaLlegaron = false;

function Puesto({ p, enFrente, onAbrir }) {
  const debe = p.estado === 'mora';
  const nombre = p.cliente?.nombre || '';
  const detalle = p.contrato ? `${nombre}, placa ${p.contrato.vehiculoId}${debe ? ', debe' : ', al día'}` : 'libre';
  const pintura = { color: p.vehiculo?.color, tipo: p.vehiculo?.tipo };
  return (
    <button onClick={() => onAbrir(p.numero)} className={`puesto ${debe ? 'puesto-debe' : ''}`} aria-label={`Puesto ${p.numero}: ${detalle}`}>
      <span className="puesto-numero">
        {p.numero}
        {debe && <span className="puesto-aviso">Debe</span>}
      </span>
      {p.contrato ? (
        <span className="min-w-0 w-full flex flex-col items-center gap-0.5" style={{ '--n': p.numero % 10 }}>
          <span className="relative w-full grid place-items-center min-[1080px]:hidden">
            <span className="carro block max-w-full"><Carro {...pintura} ancho className={`h-13 max-w-full ${enFrente ? '-scale-x-100' : ''}`} /></span>
            <Placa placa={p.contrato.vehiculoId} className="absolute text-[.8125rem] shadow-md" />
          </span>
          <span className="carro max-[1079px]:hidden"><Carro {...pintura} className={`h-29 ${enFrente ? '' : 'rotate-180'}`} /></span>
          <Placa placa={p.contrato.vehiculoId} className="text-sm max-[1079px]:hidden" />
          <span className="w-full px-1 truncate text-center text-[.8125rem] font-semibold leading-tight">
            {nombre}
          </span>
        </span>
      ) : <span className="justify-self-center flex items-center gap-1.5 text-sm font-medium text-white/85"><Plus size={16} aria-hidden />Libre</span>}
    </button>
  );
}

export default function Patio({ puestos, onAbrir }) {
  const [llegando, setLlegando] = useState(() => !yaLlegaron);
  useEffect(() => {
    const reloj = setTimeout(() => { yaLlegaron = true; setLlegando(false); }, 1200);
    return () => clearTimeout(reloj);
  }, []);
  const mitad = Math.ceil(puestos.length / 2);
  return (
    <div className={`patio ${llegando ? 'llegando' : ''}`}>
      <div className="fila fila-a">{puestos.slice(0, mitad).map(p => <Puesto key={p.numero} p={p} onAbrir={onAbrir} />)}</div>
      <div className="pasillo" aria-hidden />
      <div className="fila fila-b">{puestos.slice(mitad).map(p => <Puesto key={p.numero} p={p} enFrente onAbrir={onAbrir} />)}</div>
    </div>
  );
}
