import { useState } from 'react';
import { mensajeDeError } from '../datos/repositorio';

// Evita el doble toque y muestra el error si la operación no se guardó.
export function useGuardar() {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  async function guardar(operacion, alTerminar) {
    setGuardando(true);
    setError('');
    try {
      await operacion();
      alTerminar?.();
    } catch (e) {
      console.error(e);
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  }
  return { guardando, error, guardar };
}
