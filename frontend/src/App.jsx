import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import RutaAdmin from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Finanzas from "./pages/Finanzas";
import Copia from "./pages/Copia";
import AccesoCliente from "./pages/AccesoCliente";

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/acceso" element={<AccesoCliente />} />
        <Route path="*" element={
          <RutaAdmin>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/finanzas" element={<Finanzas />} />
              <Route path="/copia" element={<Copia />} />
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </RutaAdmin>
        } />
      </Routes>
    </HashRouter>
  );
}
