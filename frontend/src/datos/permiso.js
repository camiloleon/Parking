import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { RAIZ } from './repositorio';

// Un administrador ve el panel; un cliente invitado, solo su cuenta.
async function buscarPermiso(db, correo) {
  if ((await getDoc(doc(db, 'admins', correo))).exists()) return { estado: 'admin' };
  const acceso = (await getDoc(doc(db, `${RAIZ}/accesos/${correo}`))).data();
  if (acceso?.activo) return { estado: 'cliente', clienteId: acceso.clienteId };
  // Llenó su registro y vuelve sin el enlace.
  const suyos = await getDocs(query(collection(db, `${RAIZ}/registros`), where('correo', '==', correo), where('estado', '==', 'lleno')));
  return suyos.empty ? { estado: 'sin-permiso' } : { estado: 'registrando', codigo: suyos.docs[0].id };
}

// Con las reglas al día, cualquier cuenta puede hacer estas consultas. Si Firebase
// las niega, lo que falta es publicar las reglas, no autorizar la cuenta.
export async function leerPermiso(db, correo) {
  try {
    return await buscarPermiso(db, correo);
  } catch (e) {
    if (e.code === 'permission-denied') return { estado: 'reglas-viejas' };
    throw e;
  }
}
