import { useState } from 'react';
import App from '../App';
import { Inicio } from './enrutador';
import { enlaceAbierto, verComo } from './firebase';

// La misma app, vista por un administrador o por un cliente.
export default function Demo() {
  const [quien, setQuien] = useState('admin');
  const cambiar = q => { setQuien(q); verComo(q); };
  return (
    <>
      <div className="bg-tinta text-white text-sm px-4 py-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        <p>Demostración con datos inventados. Nada se guarda.</p>
        <div role="group" aria-label="Ver la app como" className="flex gap-1">
          {[['admin', 'Administrador'], ['nuevo', 'Cliente nuevo'], ['cliente', 'Cliente']].map(([q, texto]) => (
            <button key={q} aria-pressed={quien === q} onClick={() => cambiar(q)} className="min-h-10 px-3 rounded-lg font-semibold bg-white/15 aria-pressed:bg-placa aria-pressed:text-tinta">{texto}</button>
          ))}
        </div>
      </div>
      <Inicio.Provider value={quien === 'nuevo' ? enlaceAbierto() : '/'}><App key={quien} /></Inicio.Provider>
    </>
  );
}
