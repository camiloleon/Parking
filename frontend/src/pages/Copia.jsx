import { useState } from 'react';
import Encabezado from '../components/Encabezado';
import { useDatos } from '../datos/contexto';
import { fechaLocal } from '../datos/dominio';
import { botonPrincipal, botonSecundario } from '../components/estilos';

function descargar(nombre, contenido) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(contenido, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Lo que la versión anterior guardaba solo en este navegador. Nunca se borra.
function datosAnteriores() {
  const claves = Object.keys(localStorage).filter(k => k.startsWith('parkcontrol_') && k !== 'parkcontrol_config');
  return Object.fromEntries(claves.map(k => [k, localStorage.getItem(k)]));
}

export default function Copia() {
  const { datos } = useDatos();
  const [anteriores] = useState(datosAnteriores);
  const hoy = fechaLocal();
  return (
    <div className="min-h-screen bg-gray-950 pb-10">
      <Encabezado />
      <main className="max-w-md mx-auto px-4 pt-6 flex flex-col gap-8">
        <section className="flex flex-col gap-3 items-start">
          <h1 className="text-lg font-bold text-white">Copia de seguridad</h1>
          <p className="text-sm text-gray-400">
            Descarga clientes, vehículos, contratos, pagos y gastos en un archivo. Contiene datos personales: guárdalo en un lugar privado.
          </p>
          <button className={botonPrincipal} onClick={() => descargar(`parqueadero-${hoy}.json`, { fecha: hoy, version: 1, ...datos })}>
            Descargar copia
          </button>
        </section>
        {Object.keys(anteriores).length > 0 && (
          <section className="flex flex-col gap-3 items-start">
            <h2 className="text-lg font-bold text-white">Datos de la versión anterior</h2>
            <p className="text-sm text-gray-400">Este navegador todavía tiene datos de la app vieja. Descárgalos antes de borrar el historial del navegador.</p>
            <button className={botonSecundario} onClick={() => descargar(`parqueadero-version-anterior-${hoy}.json`, anteriores)}>
              Descargar datos anteriores
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
