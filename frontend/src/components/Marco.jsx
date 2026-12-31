import { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Cctv, HandCoins, Settings, NotebookText, SquareParking } from 'lucide-react';
import { useDatos } from '../datos/contexto';
import { armarPuestos } from '../datos/dominio';
import HojaPuesto from './HojaPuesto';
import Logo from './Logo';
import { usePanel } from './usePanel';

const SECCIONES = [
  ['/', 'Puestos', <SquareParking size={23} aria-hidden />],
  ['/cobros', 'Cobros', <HandCoins size={23} aria-hidden />],
  ['/cuentas', 'Cuentas', <NotebookText size={23} aria-hidden />],
  ['/camaras', 'Cámaras', <Cctv size={23} aria-hidden />],
  ['/mas', 'Más', <Settings size={23} aria-hidden />],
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
    <div className="md:pl-56">
      <nav aria-label="Secciones" className="fixed z-10 inset-x-0 bottom-0 flex bg-white shadow-[0_-1px_0_var(--color-linea),0_-8px_24px_-12px_rgb(10_51_64/.25)] pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:w-56 md:flex-col md:gap-1 md:p-4 md:bg-marca-fuerte md:shadow-none md:border-r md:border-white/10">
        <p className="hidden md:flex items-center gap-3 px-1 pt-2 pb-7 text-white font-titulo font-bold leading-tight text-lg">
          <Logo className="size-11 shrink-0" />Parking San Joseph
        </p>
        {SECCIONES.map(([ruta, texto, icono]) => (
          <NavLink key={ruta} to={ruta} end={ruta === '/'} className="group flex-1 md:flex-none flex flex-col md:flex-row items-center gap-0.5 md:gap-3 pt-1.5 pb-2 md:px-3 md:py-3 text-[.8125rem] md:text-base font-medium text-suave aria-[current=page]:text-marca-fuerte aria-[current=page]:font-bold md:rounded-xl md:text-white/80 md:hover:bg-white/10 md:aria-[current=page]:bg-placa md:aria-[current=page]:text-marca-fuerte focus-visible:-outline-offset-4 md:focus-visible:outline-placa">
            <span className="px-4 py-1 rounded-full transition-colors group-aria-[current=page]:bg-placa md:p-0 md:group-aria-[current=page]:bg-transparent">{icono}</span>{texto}
          </NavLink>
        ))}
      </nav>
      <main className="pb-28 md:pb-12">
        <Outlet context={{ puestos, abrir: panel.abrir }} />
      </main>
      {puesto && <HojaPuesto key={puesto.numero} puesto={puesto} puestos={puestos} vistaInicial={panel.vista} onCerrar={panel.cerrar} />}
    </div>
  );
}
