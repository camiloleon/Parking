import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { COLECCIONES, RAIZ, crearRepositorio } from './repositorio';
import { ContextoDatos } from './contexto';
import Aviso from '../components/Aviso';

// Escucha la base en vivo: un cambio en un dispositivo aparece en los demás.
export default function ProveedorDatos({ uid, children }) {
  const [datos, setDatos] = useState({});
  const [sinConexion, setSinConexion] = useState({});
  const [error, setError] = useState('');
  const repo = useMemo(() => crearRepositorio(db, uid), [uid]);

  useEffect(() => {
    const cancelar = COLECCIONES.map(nombre => onSnapshot(
      collection(db, `${RAIZ}/${nombre}`),
      { includeMetadataChanges: true },
      s => {
        const { fromCache } = s.metadata;
        setSinConexion(x => (x[nombre] === fromCache ? x : { ...x, [nombre]: fromCache }));
        // Una respuesta vacía sin conexión no significa que no haya datos.
        if (fromCache && s.empty) return;
        setDatos(d => ({ ...d, [nombre]: s.docs.map(x => ({ ...x.data(), id: x.id })) }));
      },
      e => setError(e.code),
    ));
    return () => cancelar.forEach(f => f());
  }, []);

  const hayCache = Object.values(sinConexion).some(Boolean);
  const listo = COLECCIONES.every(n => datos[n]);
  const valor = useMemo(() => ({ datos, repo }), [datos, repo]);

  if (error) return <Aviso titulo="No se pudieron leer los datos" texto={error === 'permission-denied' ? 'Las reglas publicadas en Firebase no son las de esta versión de la app. Pega las más recientes y vuelve a cargar la página.' : 'Revisa tu conexión y vuelve a cargar la página.'} />;
  if (!listo) return <Aviso titulo="Cargando…" texto={hayCache ? 'Sin conexión con la base de datos. Reintentando…' : ''} />;
  return (
    <ContextoDatos.Provider value={valor}>
      {hayCache && (
        <p role="status" className="sticky top-0 z-20 bg-placa text-tinta text-sm font-semibold text-center py-1.5 px-3">
          Sin conexión. Lo que ves puede no estar al día y los cambios no se guardarán.
        </p>
      )}
      {children}
    </ContextoDatos.Provider>
  );
}
