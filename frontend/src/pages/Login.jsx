import { useEffect, useRef, useState } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { useMatch, useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase';
import Aviso from '../components/Aviso';
import { useGuardar } from '../components/useGuardar';
import { MensajeError } from '../components/ui';
import { NOMBRE } from '../datos/dominio';
import ProveedorCliente from '../datos/ProveedorCliente';
import ProveedorDatos from '../datos/ProveedorDatos';
import { leerPermiso } from '../datos/permiso';
import { crearRepositorioCliente } from '../datos/repositorioCliente';
import RegistroCliente from './RegistroCliente';

const REGLAS = 'https://console.firebase.google.com/project/parksanjoseph/firestore/rules';
const SIN_ACTIVAR = 'El ingreso con Google todavía no está activado en Firebase.';
const ERRORES = {
  'auth/popup-blocked': 'El navegador bloqueó la ventana de Google. Permítela e intenta de nuevo.',
  'auth/configuration-not-found': SIN_ACTIVAR,
  'auth/operation-not-allowed': SIN_ACTIVAR,
  'auth/unauthorized-domain': 'Falta agregar este sitio a los dominios autorizados de Firebase.',
  'auth/network-request-failed': 'No hay conexión con Google. Puede ser el internet o un bloqueo de esta red. Prueba con otra red.',
  'auth/popup-closed-by-user': 'La ventana de Google se cerró antes de terminar el ingreso.',
};

// Decide qué ve cada cuenta. Las reglas de Firestore exigen lo mismo, así que
// saltarse esta pantalla no da acceso.
export default function RutaPrivada({ children }) {
  const invitacion = useMatch('/invitacion/:codigo')?.params.codigo;
  const enlaceDeRegistro = useMatch('/registro/:codigo')?.params.codigo;
  const navegar = useNavigate();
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
      const correo = usuario.email.toLowerCase();
      let permiso;
      try {
        permiso = await leerPermiso(db, correo);
      } catch (e) {
        console.error(e);
        permiso = { estado: 'sin-conexion' };
      }
      if (vigente === usuario) setSesion({ ...permiso, uid: usuario.uid, correo });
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
  const irAlInicio = () => navegar('/', { replace: true });
  if ((invitacion || enlaceDeRegistro) && sesion.estado === 'admin') {
    return (
      <Aviso titulo="Este enlace es para un cliente" texto="Entraste con una cuenta de administrador, así que no se usó. Envíaselo al cliente.">
        <button onClick={irAlInicio} className="boton boton-principal">Ir a Puestos</button>
      </Aviso>
    );
  }
  const alEntrar = async () => {
    const permiso = await leerPermiso(db, sesion.correo);
    setSesion(s => ({ ...s, ...permiso }));
    irAlInicio();
  };
  const conCuenta = ['cliente', 'sin-permiso', 'registrando'].includes(sesion.estado);
  if (invitacion && conCuenta) return <AceptarInvitacion codigo={invitacion} sesion={sesion} onAceptada={alEntrar} />;
  if (conCuenta && (enlaceDeRegistro || sesion.estado === 'registrando')) {
    const codigo = enlaceDeRegistro || sesion.codigo;
    return <RegistroCliente key={codigo} codigo={codigo} sesion={sesion} onAceptado={() => alEntrar().catch(() => window.location.reload())} />;
  }
  if (sesion.estado === 'cliente') return <ProveedorCliente key={`${sesion.uid}-${sesion.clienteId}`} {...sesion} />;
  if (sesion.estado === 'admin') return <ProveedorDatos key={sesion.uid} uid={sesion.uid}>{children}</ProveedorDatos>;
  if (sesion.estado === 'sin-conexion') {
    return (
      <Aviso titulo="Sin conexión" texto="No se pudo comprobar tu cuenta.">
        <button onClick={() => window.location.reload()} className="boton boton-principal">Reintentar</button>
      </Aviso>
    );
  }
  if (sesion.estado === 'reglas-viejas') {
    return (
      <Aviso titulo="Falta un ajuste en Firebase" texto="Tu cuenta no es el problema: las reglas publicadas en Firebase no son las de esta versión de la app. Avísale al administrador.">
        <p className="text-suave">Si administras el parqueadero, copia el archivo de reglas más reciente, pégalo completo en Firestore, en la pestaña Reglas, y presiona Publicar.</p>
        <a href={REGLAS} target="_blank" rel="noopener noreferrer" className="boton boton-secundario">Abrir las reglas en Firebase</a>
        <button onClick={() => window.location.reload()} className="boton boton-principal">Ya las publiqué</button>
      </Aviso>
    );
  }
  if (sesion.estado === 'sin-permiso') {
    return (
      <Aviso titulo="Esta cuenta no tiene acceso" texto="Si alquilas un puesto, abre el enlace de la invitación que te envió el administrador, o pídele una nueva.">
        <p className="text-suave">Si administras el parqueadero, crea en Firebase un documento en la colección admins. El ID del documento debe ser este correo:</p>
        <code className="break-all bg-piso rounded-lg p-3 select-all">{sesion.correo}</code>
        <button onClick={() => window.location.reload()} className="boton boton-principal">Ya la autoricé</button>
        <button onClick={() => signOut(auth)} className="boton boton-secundario">Usar otra cuenta</button>
      </Aviso>
    );
  }
  return (
    <Aviso titulo={NOMBRE} texto={enlaceDeRegistro ? 'Regístrate para tomar tu puesto. Entra con tu cuenta de Google.' : invitacion ? 'Te invitaron a ver tu puesto y tu estado de cuenta. Entra con tu cuenta de Google.' : 'Entra con tu cuenta de Google.'}>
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

// Se acepta con un botón, para poder cambiar de cuenta antes de gastarla.
function AceptarInvitacion({ codigo, sesion, onAceptada }) {
  const { guardando, error, guardar } = useGuardar();
  const aceptar = () => guardar(async () => {
    await crearRepositorioCliente(db, sesion).aceptarInvitacion(codigo);
    await onAceptada();
  });
  return (
    <Aviso titulo="Ver mi puesto" texto="Desde ahora verás tu puesto y tu estado de cuenta con esta cuenta de Google:">
      <p className="font-semibold break-all bg-piso rounded-lg p-3">{sesion.correo}</p>
      <MensajeError>{error}</MensajeError>
      <button disabled={guardando} onClick={aceptar} className="boton boton-principal">{guardando ? 'Abriendo…' : 'Continuar'}</button>
      <button onClick={() => signOut(auth)} className="boton boton-secundario">Usar otra cuenta</button>
    </Aviso>
  );
}
