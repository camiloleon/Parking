import { useEffect, useRef, useState } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import Aviso from '../components/Aviso';
import { MensajeError } from '../components/ui';
import { NOMBRE } from '../datos/dominio';
import ProveedorDatos from '../datos/ProveedorDatos';

const SIN_ACTIVAR = 'El ingreso con Google todavía no está activado en Firebase.';
const ERRORES = {
  'auth/popup-blocked': 'El navegador bloqueó la ventana de Google. Permítela e intenta de nuevo.',
  'auth/configuration-not-found': SIN_ACTIVAR,
  'auth/operation-not-allowed': SIN_ACTIVAR,
  'auth/unauthorized-domain': 'Falta agregar este sitio a los dominios autorizados de Firebase.',
  'auth/network-request-failed': 'No hay conexión con Google. Puede ser el internet o un bloqueo de esta red. Prueba con otra red.',
  'auth/popup-closed-by-user': 'La ventana de Google se cerró antes de terminar el ingreso.',
};

// Solo muestra el panel a una cuenta registrada como administradora. Las reglas
// de Firestore exigen lo mismo, así que saltarse esta pantalla no da acceso.
export default function RutaAdmin({ children }) {
  const [sesion, setSesion] = useState({ estado: 'cargando' });
  const [error, setError] = useState('');
  const [espera, setEspera] = useState(''); // '' | 'abierta' | 'demorada'
  const intento = useRef(0);

  useEffect(() => {
    let vigente = null;
    const cancelar = onAuthStateChanged(auth, async usuario => {
      vigente = usuario;
      if (!usuario) return setSesion({ estado: 'fuera' });
      setSesion({ estado: 'cargando' });
      let estado;
      try {
        estado = (await getDoc(doc(db, 'admins', usuario.email.toLowerCase()))).exists() ? 'admin' : 'sin-permiso';
      } catch (e) {
        console.error(e);
        estado = e.code === 'permission-denied' ? 'sin-permiso' : 'sin-conexion';
      }
      if (vigente === usuario) setSesion({ estado, uid: usuario.uid, correo: usuario.email.toLowerCase() });
    });
    return () => { vigente = null; cancelar(); };
  }, []);

  useEffect(() => {
    if (espera !== 'abierta') return;
    const reloj = setTimeout(() => setEspera('demorada'), 20000);
    return () => clearTimeout(reloj);
  }, [espera]);

  async function entrar() {
    const este = ++intento.current;
    setError('');
    setEspera('abierta');
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (e) {
      console.error(e);
      // Si volvió a pulsar el botón, manda el intento nuevo.
      if (este !== intento.current) return;
      setError(ERRORES[e.code] || `No se pudo ingresar. Intenta de nuevo. (${e.code || 'error desconocido'})`);
    }
    if (este === intento.current) setEspera('');
  }

  if (sesion.estado === 'cargando') return <Aviso titulo="Cargando…" />;
  if (sesion.estado === 'admin') return <ProveedorDatos key={sesion.uid} uid={sesion.uid}>{children}</ProveedorDatos>;
  if (sesion.estado === 'sin-conexion') {
    return (
      <Aviso titulo="Sin conexión" texto="No se pudo comprobar tu cuenta.">
        <button onClick={() => window.location.reload()} className="boton boton-principal">Reintentar</button>
      </Aviso>
    );
  }
  if (sesion.estado === 'sin-permiso') {
    return (
      <Aviso titulo="Esta cuenta no tiene acceso" texto="Para autorizarla, crea en Firebase un documento en la colección admins. El ID del documento debe ser este correo:">
        <code className="break-all bg-piso rounded-lg p-3 select-all">{sesion.correo}</code>
        <button onClick={() => window.location.reload()} className="boton boton-principal">Ya la autoricé</button>
        <button onClick={() => signOut(auth)} className="boton boton-secundario">Usar otra cuenta</button>
      </Aviso>
    );
  }
  return (
    <Aviso titulo={NOMBRE} texto="Entra con la cuenta de Google autorizada para administrar el parqueadero.">
      <button onClick={entrar} className="boton boton-principal">Ingresar con Google</button>
      {espera && (
        <p role="status">
          {espera === 'abierta'
            ? 'Termina el ingreso en la ventana de Google.'
            : 'Google está tardando. Si su ventana quedó en blanco o cargando, esta red o este equipo puede estar bloqueándola. Prueba desde tu celular con datos móviles.'}
        </p>
      )}
      <MensajeError>{error}</MensajeError>
    </Aviso>
  );
}
