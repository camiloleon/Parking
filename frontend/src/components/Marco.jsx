import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Cctv, HandCoins, MoreHorizontal, NotebookText, SquareParking } from 'lucide-react';
import { useDatos } from '../datos/contexto';
import { armarPuestos } from '../datos/dominio';
import HojaPuesto from './HojaPuesto';
import { usePanel } from './usePanel';

const SECCIONES = [
  ['/', 'Puestos', <SquareParking size={24} aria-hidden />],
  ['/cobros', 'Cobros', <HandCoins size={24} aria-hidden />],
  ['/cuentas', 'Cuentas', <NotebookText size={24} aria-hidden />],
  ['/camaras', 'Cámaras', <Cctv size={24} aria-hidden />],
  ['/mas', 'Más', <MoreHorizontal size={24} aria-hidden />],
];

// Barra abajo en el celular, al alcance del pulgar; al lado en el computador.
export default function Marco() {
  const { datos } = useDatos();
  const panel = usePanel();
  const puestos = armarPuestos(datos);
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const puesto = puestos.find(p => p.numero === panel.numero);
  return (
    <div className="md:pl-52">
      <nav aria-label="Secciones" className="fixed z-10 inset-x-0 bottom-0 bg-senal text-white flex pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:w-52 md:flex-col md:p-3 md:gap-1">
        <p className="hidden md:block text-xl font-extrabold leading-tight px-3 pt-3 pb-5">Parking San Joseph</p>
        {SECCIONES.map(([ruta, texto, icono]) => (
          <NavLink key={ruta} to={ruta} end={ruta === '/'} className={({ isActive }) => `flex-1 md:flex-none flex flex-col md:flex-row items-center gap-0.5 md:gap-3 py-2 md:px-3 md:py-3 text-[.8125rem] md:text-base font-semibold md:rounded-[.6rem] focus-visible:outline-placa focus-visible:-outline-offset-4 ${
            isActive ? 'bg-white text-senal' : 'hover:bg-white/15'}`}>
            {icono}{texto}
          </NavLink>
        ))}
      </nav>
      <main className="max-w-5xl mx-auto px-4 pt-5 pb-28 md:px-8 md:pt-8 md:pb-10">
        <Outlet context={{ puestos, abrir: panel.abrir }} />
      </main>
      {puesto && <HojaPuesto key={puesto.numero} puesto={puesto} puestos={puestos} vistaInicial={panel.vista} onCerrar={panel.cerrar} />}
    </div>
  );
}
