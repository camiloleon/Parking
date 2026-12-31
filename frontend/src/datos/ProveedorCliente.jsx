import { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { auth, db } from '../firebase';
import Aviso from '../components/Aviso';
import PortalCliente from '../pages/PortalCliente';
import { RAIZ } from './repositorio';
import { crearRepositorioCliente } from './repositorioCliente';

// Lee solo los registros de este cliente. Las reglas rechazan una consulta más
// amplia, así que cada una lleva el filtro por cliente.
export default function ProveedorCliente({ uid, correo, clienteId }) {
  const [datos, setDatos] = useState({});
  const [error, setError] = useState('');
  const [desdeCache, setDesdeCache] = useState({});
  const repo = useMemo(() => crearRepositorioCliente(db, { uid, correo }), [uid, correo]);

  useEffect(() => {
    const col = nombre => collection(db, `${RAIZ}/${nombre}`);
    const suyos = nombre => query(col(nombre), where('clienteId', '==', clienteId));
    const uno = s => (s.exists() ? { ...s.data(), id: s.id } : null);
    const lista = s => s.docs.map(d => ({ ...d.data(), id: d.id }));
    const fuentes = {
      cliente: [doc(db, `${RAIZ}/clientes/${clienteId}`), uno],
      cobro: [doc(db, `${RAIZ}/ajustes/cobro`), uno],
      contacto: [doc(db, `${RAIZ}/ajustes/contacto`), uno],
      contratos: [suyos('contratos'), lista],
      vehiculos: [suyos('vehiculos'), lista],
      retiros: [suyos('retiros'), lista],
      pagos: [query(col('pagos'), where('clienteId', '==', clienteId), where('anulado', '==', false)), lista],
    };
    const cancelar = Object.entries(fuentes).map(([nombre, [fuente, leer]]) => onSnapshot(
      fuente, { includeMetadataChanges: true },
      s => {
        const { fromCache } = s.metadata;
        setDesdeCache(x => (x[nombre] === fromCache ? x : { ...x, [nombre]: fromCache }));
        // Una respuesta vacía sin conexión no significa que no haya datos.
        if (fromCache && (s.docs ? s.empty : !s.exists())) return;
        setDatos(d => ({ ...d, [nombre]: leer(s) }));
      },
      e => { console.error(e); setError(e.code === 'permission-denied' ? 'permiso' : 'red'); },
    ));
    return () => cancelar.forEach(f => f());
  }, [clienteId]);

  if (error) {
    return (
      <Aviso titulo={error === 'permiso' ? 'Tu acceso cambió' : 'No se pudieron leer los datos'}
        texto={error === 'permiso' ? 'Un administrador quitó el acceso de esta cuenta. Si es un error, pídele una invitación nueva.' : 'Revisa tu conexión y vuelve a cargar la página.'}>
        <button onClick={() => window.location.reload()} className="boton boton-principal">Reintentar</button>
        <button onClick={() => signOut(auth)} className="boton boton-secundario">Usar otra cuenta</button>
      </Aviso>
    );
  }
  const sinConexion = Object.values(desdeCache).some(Boolean);
  const listo = ['cliente', 'cobro', 'contacto', 'contratos', 'vehiculos', 'retiros', 'pagos'].every(n => n in datos);
  if (!listo) return <Aviso titulo="Cargando…" texto={sinConexion ? 'Sin conexión. Reintentando…' : ''} />;
  return <PortalCliente datos={datos} repo={repo} sinConexion={sinConexion} onSalir={() => signOut(auth)} />;
}
