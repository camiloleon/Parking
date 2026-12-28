import { NavLink } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';

const enlace = ({ isActive }) => `text-sm px-2.5 py-1.5 rounded-lg font-semibold ${
  isActive ? 'bg-green-500/20 text-green-400' : 'text-gray-400 hover:text-white'}`;

export default function Encabezado() {
  return (
    <header className="bg-gray-900 border-b border-gray-800">
      <nav className="max-w-4xl mx-auto px-3 py-3 flex items-center gap-1">
        <NavLink to="/" end className={enlace}>Puestos</NavLink>
        <NavLink to="/finanzas" className={enlace}>Finanzas</NavLink>
        <NavLink to="/copia" className={enlace}>Copia</NavLink>
        <button onClick={() => signOut(auth)} className="ml-auto text-sm px-2.5 py-1.5 text-gray-400 hover:text-red-400">Salir</button>
      </nav>
    </header>
  );
}
