import { useEffect, useState } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import Aviso from '../components/Aviso';
import { botonPrincipal, botonSecundario } from '../components/estilos';
import ProveedorDatos from '../datos/ProveedorDatos';

// Solo muestra el panel a una cuenta registrada como administradora. Las reglas
// de Firestore exigen lo mismo, así que saltarse esta pantalla no da acceso.
export default function RutaAdmin({ children }) {
  const [sesion, setSesion] = useState({ estado: 'cargando' });
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = null;
    const cancelar = onAuthStateChanged(auth, async usuario => {
      vigente = usuario;
      if (!usuario) return setSesion({ estado: 'fuera' });
      setSesion({ estado: 'cargando' });
      let estado;
      try {
        estado = (await getDoc(doc(db, 'admins', usuario.uid))).exists() ? 'admin' : 'sin-permiso';
      } catch (e) {
        console.error(e);
        estado = e.code === 'permission-denied' ? 'sin-permiso' : 'sin-conexion';
      }
      if (vigente === usuario) setSesion({ estado, uid: usuario.uid });
    });
    return () => { vigente = null; cancelar(); };
  }, []);

  async function entrar() {
    setError('');
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (e) {
      console.error(e);
      if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return;
      setError(e.code === 'auth/popup-blocked'
        ? 'El navegador bloqueó la ventana de Google. Permítela e intenta de nuevo.'
        : 'No se pudo ingresar. Intenta de nuevo.');
    }
  }

  if (sesion.estado === 'cargando') return <Aviso titulo="Cargando…" />;
  if (sesion.estado === 'admin') return <ProveedorDatos key={sesion.uid} uid={sesion.uid}>{children}</ProveedorDatos>;
  if (sesion.estado === 'sin-conexion') {
    return (
      <Aviso titulo="Sin conexión" texto="No se pudo comprobar tu cuenta.">
        <button onClick={() => window.location.reload()} className={botonPrincipal}>Reintentar</button>
      </Aviso>
    );
  }
  if (sesion.estado === 'sin-permiso') {
    return (
      <Aviso titulo="Esta cuenta no tiene acceso" texto="Para autorizarla, crea en Firebase un documento en la colección admins con este identificador:">
        <code className="text-sm text-green-400 break-all bg-gray-900 rounded-lg p-3 select-all">{sesion.uid}</code>
        <button onClick={() => window.location.reload()} className={botonPrincipal}>Ya la autoricé</button>
        <button onClick={() => signOut(auth)} className={botonSecundario}>Usar otra cuenta</button>
      </Aviso>
    );
  }
  return (
    <Aviso titulo="ParkSanJoseph" texto="Panel administrativo">
      <button onClick={entrar} className={botonPrincipal}>Ingresar con Google</button>
      {error && <p role="alert" className="text-red-400 text-sm">{error}</p>}
    </Aviso>
  );
}
