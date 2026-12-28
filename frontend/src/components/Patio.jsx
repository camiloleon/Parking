import { useId } from 'react';
import { Placa } from './ui';

// Pinta el carro del color que se anotó, si se reconoce.
const PINTURA = [
  [/blanc/, '#f2f4f5'], [/negr/, '#15191d'], [/roj|vinotinto/, '#c0322b'], [/azul/, '#3f7fc4'], [/verde/, '#3f8a5c'],
  [/amarill/, '#e3b92b'], [/naranj/, '#dd7a2c'], [/caf|marr/, '#7b5a43'], [/beige|crema|dorad/, '#cdbb95'], [/plat|gris/, '#9aa6b0'],
];
const pinturaDe = color => (PINTURA.find(([r]) => r.test((color || '').toLowerCase())) || [null, '#9aa6b0'])[1];

// Vista desde arriba, con el frente hacia el pasillo.
function Carro({ color, tipo, alReves }) {
  const vidrio = '#25303a';
  return (
    <svg viewBox="0 0 120 50" className={`h-[2.9rem] w-full ${alReves ? '-scale-x-100' : ''}`} preserveAspectRatio="xMidYMid meet" aria-hidden>
      <path d="M88 4l5-4h4l-2 5zM88 46l5 4h4l-2-5z" fill={pinturaDe(color)} />
      <rect x="2" y="3" width="116" height="44" rx={tipo === 'camioneta' ? 8 : 15} fill={pinturaDe(color)} stroke="#0d1216" strokeWidth="1.5" />
      <path d="M84 8q9 17 0 34l-8-4q5-13 0-26z" fill={vidrio} />
      <path d={tipo === 'camioneta' ? 'M10 9q-3 16 0 32l5-3V12z' : 'M22 9q-7 16 0 32l7-4q-4-12 0-24z'} fill={vidrio} />
      <path d="M113 9v7M113 34v7" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Puesto({ p, alReves, onAbrir }) {
  const debe = p.estado === 'mora';
  const nombre = p.cliente?.nombre || '';
  const detalle = p.contrato ? `${nombre}, placa ${p.contrato.vehiculoId}${debe ? ', debe' : ', al día'}` : 'libre';
  return (
    <button onClick={() => onAbrir(p.numero)} className={`puesto ${debe ? 'puesto-debe' : ''}`} aria-label={`Puesto ${p.numero}: ${detalle}`}>
      <span className="puesto-numero">{p.numero}</span>
      {p.contrato ? (
        <span className="min-w-0 flex flex-col items-center">
          <span className="relative w-full grid place-items-center">
            <Carro color={p.vehiculo?.color} tipo={p.vehiculo?.tipo} alReves={alReves} />
            <Placa placa={p.contrato.vehiculoId} className="absolute text-[.8125rem]" />
          </span>
          <span className="w-full truncate text-center text-[.8125rem] font-semibold leading-tight">{debe ? `Debe: ${nombre}` : nombre}</span>
        </span>
      ) : <span className="text-center font-semibold text-white/80">Libre</span>}
    </button>
  );
}

export default function Patio({ puestos, onAbrir }) {
  const titulo = useId();
  const cuenta = estado => puestos.filter(p => p.estado === estado).length;
  const mitad = Math.ceil(puestos.length / 2);
  return (
    <section aria-labelledby={titulo}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 mb-2">
        <h2 id={titulo} className="text-lg font-extrabold">El patio</h2>
        <p className="text-suave">{cuenta('libre')} libres, {cuenta('ocupado')} al día, {cuenta('mora')} {cuenta('mora') === 1 ? 'debe' : 'deben'}</p>
      </div>
      <div className="patio">
        <div className="fila fila-izquierda">{puestos.slice(0, mitad).map(p => <Puesto key={p.numero} p={p} onAbrir={onAbrir} />)}</div>
        <div className="pasillo" aria-hidden />
        <div className="fila fila-derecha">{puestos.slice(mitad).map(p => <Puesto key={p.numero} p={p} alReves onAbrir={onAbrir} />)}</div>
      </div>
    </section>
  );
}
