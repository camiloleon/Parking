// Reemplazo de Firebase en memoria para `vite --mode demo`: la app corre igual,
// con las mismas reglas de negocio, pero sin conexión y con datos inventados.
// Implementa solo lo que usan repositorio.js, ProveedorDatos.jsx y Login.jsx.
const ADMIN = { uid: 'demo', email: 'demo@example.com' };
export const CLIENTE = { uid: 'demo-cliente', email: 'cliente@example.com' };
const NUEVO = { uid: 'demo-nuevo', email: 'nuevo@example.com' };
let usuario = ADMIN;
const auth = {};
const docs = new Map();
const oyentes = new Set();
let serie = 0;
const BORRAR = Symbol('borrar');

const enColeccion = ruta => [...docs].filter(([r]) => r.slice(0, r.lastIndexOf('/')) === ruta);
const foto = (ref, d = docs.get(ref.ruta)) => ({ id: ref.id, ref, exists: () => d !== undefined, data: () => d, metadata: { fromCache: false } });
const consulta = c => {
  const lista = enColeccion(c.ruta).filter(([, d]) => (c.filtros || []).every(([campo, valor]) => d[campo] === valor)).map(([r]) => foto(doc(null, r)));
  return { docs: lista, empty: !lista.length, metadata: { fromCache: false } };
};
function aplicar(actual, cambios, conRutas) {
  const nuevo = structuredClone(actual || {});
  for (const [clave, valor] of Object.entries(cambios)) {
    const partes = conRutas ? clave.split('.') : [clave];
    const ultima = partes.pop();
    const destino = partes.reduce((o, k) => (o[k] ??= {}), nuevo);
    if (valor === BORRAR) delete destino[ultima];
    else destino[ultima] = valor;
  }
  return nuevo;
}

export const initializeApp = () => ({});
export const getFirestore = () => ({});
export const connectFirestoreEmulator = () => {};
export const collection = (_, ruta) => ({ ruta });
export function doc(base, ...partes) {
  const completa = partes.length ? partes.join('/') : `${base.ruta}/demo-${++serie}`;
  return { ruta: completa, id: completa.slice(completa.lastIndexOf('/') + 1) };
}
export const where = (campo, _, valor) => [campo, valor];
export const query = (c, ...filtros) => ({ ...c, filtros });
export const serverTimestamp = () => Date.now();
export const deleteField = () => BORRAR;
export const getDoc = async ref => (ref.ruta === `admins/${ADMIN.email}` ? foto(ref, {}) : foto(ref));
export const getDocs = async c => consulta(c);
export function onSnapshot(c, _, alCambiar) {
  const avisar = () => alCambiar(c.id ? foto(c) : consulta(c));
  oyentes.add(avisar);
  avisar();
  return () => oyentes.delete(avisar);
}
export async function runTransaction(_, operacion) {
  const escrituras = [];
  await operacion({
    get: async ref => foto(ref),
    set: (ref, d, { merge } = {}) => escrituras.push(() => docs.set(ref.ruta, aplicar(merge ? docs.get(ref.ruta) : {}, d))),
    update: (ref, d) => escrituras.push(() => docs.set(ref.ruta, aplicar(docs.get(ref.ruta), d, true))),
  });
  escrituras.forEach(f => f());
  oyentes.forEach(f => f());
}

export class GoogleAuthProvider {}
export const getAuth = () => auth;
export const connectAuthEmulator = () => {};
export function onAuthStateChanged(a, alCambiar) {
  a.avisar = alCambiar;
  queueMicrotask(() => alCambiar(usuario));
  return () => {};
}
export const signInWithPopup = async a => a.avisar(usuario);
export const verComo = quien => { usuario = { cliente: CLIENTE, nuevo: NUEVO }[quien] || ADMIN; auth.avisar(usuario); };
export const signOut = async a => a.avisar(null);

// El último enlace de registro, hasta que el cliente nuevo tenga su cuenta.
export function enlaceAbierto() {
  if (docs.get(`parqueaderos/san-joseph/accesos/${NUEVO.email}`)?.activo) return '/';
  const abiertos = enColeccion('parqueaderos/san-joseph/registros').filter(([, d]) => d.estado === 'abierto');
  return abiertos.length ? `/registro/${abiertos.at(-1)[0].split('/').at(-1)}` : '/';
}
