import { Navigate, Route, Routes } from 'react-router-dom';
import { Enrutador } from './enrutador';
import Marco from './components/Marco';
import AccesoCliente from './pages/AccesoCliente';
import Camaras from './pages/Camaras';
import Cobros from './pages/Cobros';
import Cuentas from './pages/Cuentas';
import RutaAdmin from './pages/Login';
import Mas from './pages/Mas';
import Puestos from './pages/Puestos';

export default function App() {
  return (
    <Enrutador>
      <Routes>
        <Route path="/acceso" element={<AccesoCliente />} />
        <Route element={<RutaAdmin><Marco /></RutaAdmin>}>
          <Route path="/" element={<Puestos />} />
          <Route path="/cobros" element={<Cobros />} />
          <Route path="/cuentas" element={<Cuentas />} />
          <Route path="/camaras" element={<Camaras />} />
          <Route path="/mas" element={<Mas />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Enrutador>
  );
}
