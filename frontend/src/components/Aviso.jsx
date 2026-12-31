import Carro from './Carro';
import Logo from './Logo';

const CARROS = [['rojo', 'auto'], ['blanco', 'camioneta'], null, ['azul', 'auto'], ['gris', 'camioneta'], ['amarillo', 'auto']];

const Fila = ({ className = '' }) => (
  <div className={`flex ${className}`}>
    {CARROS.map((c, i) => (
      <span key={i} className={`h-40 w-19 shrink-0 pt-3 border-l-[2.5px] border-[#e9eef0] ${i === CARROS.length - 1 ? 'border-r-[2.5px]' : ''}`}>
        {c && <Carro color={c[0]} tipo={c[1]} className="h-34 mx-auto" />}
      </span>
    ))}
  </div>
);

// Pantallas de una sola cosa: ingreso, carga y avisos.
export default function Aviso({ titulo, texto, children }) {
  return (
    <div className="min-h-dvh bg-marca-fuerte flex flex-col md:justify-center md:items-center md:p-6">
      <div className="w-full md:max-w-md flex-1 md:flex-none flex flex-col md:rounded-3xl md:overflow-hidden">
        <div aria-hidden className="patio flex-1 md:flex-none md:h-60 min-h-48 flex flex-col justify-between md:justify-end items-center overflow-hidden border-0 rounded-none px-3 pt-0 pb-8 shadow-none">
          <Fila className="rotate-180 md:hidden" />
          <Fila />
        </div>
        <div className="relative bg-white rounded-t-3xl -mt-5 px-6 pt-12 pb-10 flex flex-col gap-4">
          <Logo className="absolute -top-8 left-6 size-16 rounded-2xl ring-4 ring-white" />
          <h1 className="text-2xl">{titulo}</h1>
          {texto && <p className="text-suave">{texto}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}
