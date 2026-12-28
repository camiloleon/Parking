import { useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { useDatos } from '../datos/contexto';
import { fechaLocal } from '../datos/dominio';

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
  try {
    const claves = Object.keys(localStorage).filter(k => k.startsWith('parkcontrol_') && k !== 'parkcontrol_config');
    return Object.fromEntries(claves.map(k => [k, localStorage.getItem(k)]));
  } catch {
    return {}; // El navegador tiene bloqueado el almacenamiento.
  }
}

export default function Mas() {
  const { datos } = useDatos();
  const [anteriores] = useState(datosAnteriores);
  const hoy = fechaLocal();
  return (
    <div className="max-w-md flex flex-col gap-8">
      <h1 className="text-2xl font-extrabold">Más</h1>
      <section className="flex flex-col gap-3 items-start">
        <h2 className="text-lg font-extrabold">Copia de seguridad</h2>
        <p className="text-suave">
          Descarga clientes, carros, contratos, pagos, gastos y deudas en un archivo. Tiene datos personales: guárdalo en un lugar privado.
        </p>
        <button className="boton boton-principal" onClick={() => descargar(`parqueadero-${hoy}.json`, { fecha: hoy, version: 1, ...datos })}>
          Descargar copia
        </button>
      </section>
      {Object.keys(anteriores).length > 0 && (
        <section className="flex flex-col gap-3 items-start">
          <h2 className="text-lg font-extrabold">Datos de la versión anterior</h2>
          <p className="text-suave">Este navegador todavía tiene datos de la app vieja. Descárgalos antes de borrar el historial del navegador.</p>
          <button className="boton boton-secundario" onClick={() => descargar(`parqueadero-version-anterior-${hoy}.json`, anteriores)}>
            Descargar datos anteriores
          </button>
        </section>
      )}
      <section className="flex flex-col gap-3 items-start">
        <h2 className="text-lg font-extrabold">Tu cuenta</h2>
        <button className="boton boton-secundario" onClick={() => signOut(auth)}>Cerrar sesión</button>
      </section>
    </div>
  );
}
