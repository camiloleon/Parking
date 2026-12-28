// Corre contra el emulador de Firestore con las reglas reales: npm run test:bd
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';
import { RAIZ, crearRepositorio } from '../src/datos/repositorio';

let env, db, repo;
const HOY = '2026-03-15';
const form = (extra = {}) => ({
  nombre: 'Ana Ruiz', cedula: '1.020.333', telefono: '300', placa: 'abc-123', color: 'Rojo',
  tipo: 'auto', duracion: 'mes', precio: 70000, fechaInicio: '2026-01-10', ...extra,
});
const leer = async (c, id) => (await getDoc(doc(db, `${RAIZ}/${c}/${id}`))).data();
const listar = async c => (await getDocs(collection(db, `${RAIZ}/${c}`))).docs.map(d => ({ id: d.id, ...d.data() }));
const pagar = (id, ns) => repo.registrarPagos(id, ns, { fecha: HOY, metodo: 'efectivo' }, HOY);

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-parking',
    firestore: { rules: readFileSync('../firestore.rules', 'utf8') },
  });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'admins/jefe'), { activo: true }));
  db = env.authenticatedContext('jefe').firestore();
  repo = crearRepositorio(db, 'jefe');
});

describe('operaciones', () => {
  it('ocupar crea cliente, vehículo y contrato enlazados', async () => {
    const id = await repo.ocuparPuesto(3, form());
    expect(await leer('puestos', 3)).toMatchObject({ contratoId: id });
    expect(await leer('contratos', id)).toMatchObject({ puesto: 3, vehiculoId: 'ABC123', estado: 'activo' });
    expect(await leer('vehiculos', 'ABC123')).toMatchObject({ contratoId: id });
  });

  it('no permite dos clientes en un puesto ni un carro en dos puestos', async () => {
    await repo.ocuparPuesto(1, form());
    await expect(repo.ocuparPuesto(1, form({ cedula: '9', placa: 'XYZ999' }))).rejects.toThrow('ya está ocupado');
    await expect(repo.ocuparPuesto(2, form())).rejects.toThrow('ya tiene un puesto');
    expect(await listar('contratos')).toHaveLength(1);
    expect(await listar('clientes')).toHaveLength(1);
  });

  it('dos dispositivos a la vez: solo uno ocupa el puesto', async () => {
    const r = await Promise.allSettled([
      repo.ocuparPuesto(1, form()), repo.ocuparPuesto(1, form({ cedula: '9', placa: 'XYZ999' })),
    ]);
    expect(r.filter(x => x.status === 'fulfilled')).toHaveLength(1);
    expect(await listar('contratos')).toHaveLength(1);
  });

  it('dos dispositivos a la vez: una cuota se cobra una sola vez', async () => {
    const id = await repo.ocuparPuesto(1, form());
    const r = await Promise.allSettled([pagar(id, [1]), pagar(id, [1])]);
    expect(r.filter(x => x.status === 'fulfilled')).toHaveLength(1);
    expect(await listar('pagos')).toHaveLength(1);
  });

  it('liberar conserva el historial, y el cliente que vuelve usa el mismo registro', async () => {
    const a = await repo.ocuparPuesto(1, form());
    await pagar(a, [1, 2]);
    await repo.terminarContrato(a, HOY);
    expect((await leer('puestos', 1)).contratoId).toBeNull();
    const b = await repo.ocuparPuesto(5, form({ fechaInicio: HOY }));
    expect(await listar('clientes')).toHaveLength(1);
    expect(await listar('pagos')).toHaveLength(2);
    expect((await leer('contratos', a)).estado).toBe('terminado');
    expect((await leer('contratos', b)).clienteId).toBe((await leer('contratos', a)).clienteId);
  });

  it('se puede cobrar una deuda después de la salida', async () => {
    const id = await repo.ocuparPuesto(1, form());
    await repo.terminarContrato(id, HOY);
    await pagar(id, [1]);
    expect(await listar('pagos')).toHaveLength(1);
  });

  it('mover intercambia puestos y la cámara se queda en su lugar', async () => {
    await repo.guardarCamara(1, 'qr-1');
    const a = await repo.ocuparPuesto(1, form());
    const b = await repo.ocuparPuesto(2, form({ cedula: '9', placa: 'XYZ999' }));
    await repo.moverContrato(a, 2, HOY);
    expect(await leer('puestos', 1)).toMatchObject({ contratoId: b, camara: 'qr-1' });
    expect(await leer('contratos', a)).toMatchObject({ puesto: 2, movimientos: [{ fecha: HOY, de: 1, a: 2 }] });
    await repo.moverContrato(a, 7, HOY);
    expect((await leer('puestos', 2)).contratoId).toBeNull();
  });

  it('anular un pago lo conserva y reabre la cuota', async () => {
    const id = await repo.ocuparPuesto(1, form());
    await pagar(id, [1]);
    const [pago] = await listar('pagos');
    await expect(repo.anularPago(pago.id, ' ')).rejects.toThrow('motivo');
    await repo.anularPago(pago.id, 'valor equivocado');
    expect(await leer('pagos', pago.id)).toMatchObject({ anulado: true, motivoAnulacion: 'valor equivocado' });
    await pagar(id, [1]);
    expect(await listar('pagos')).toHaveLength(2);
  });

  it('editar: el precio nuevo no toca lo pagado y la fecha queda fija', async () => {
    const id = await repo.ocuparPuesto(1, form());
    await pagar(id, [1]);
    await expect(repo.editarContrato(id, form({ fechaInicio: '2026-02-01' }), HOY)).rejects.toThrow('ya tiene pagos');
    await repo.editarContrato(id, form({ precio: 90000, placa: 'NEW111' }), HOY);
    expect((await leer('contratos', id)).precios).toEqual([
      { desde: '2026-01-10', valor: 70000 }, { desde: HOY, valor: 90000 }]);
    expect((await leer('vehiculos', 'ABC123')).contratoId).toBeNull();
    expect((await leer('vehiculos', 'NEW111')).contratoId).toBe(id);
  });

  it('los gastos se anulan, no se borran', async () => {
    await repo.registrarGasto({ fecha: HOY, categoria: 'otro', descripcion: 'Bombillo', monto: '12000' });
    const [g] = await listar('gastos');
    await repo.anularGasto(g.id, 'repetido');
    expect(await listar('gastos')).toMatchObject([{ anulado: true, monto: 12000 }]);
  });
});

describe('reglas de seguridad', () => {
  it('sin permiso no se lee ni se escribe nada', async () => {
    await repo.ocuparPuesto(1, form());
    for (const ctx of [env.unauthenticatedContext(), env.authenticatedContext('extrano')]) {
      const otra = ctx.firestore();
      await assertFails(getDocs(collection(otra, `${RAIZ}/clientes`)));
      await assertFails(getDoc(doc(otra, `${RAIZ}/puestos/1`)));
      await assertFails(getDocs(collection(otra, 'puestos')));
      await assertFails(setDoc(doc(otra, `${RAIZ}/puestos/1`), { numero: 1 }));
    }
  });

  it('nadie se puede nombrar administrador desde la app', async () => {
    const otra = env.authenticatedContext('extrano').firestore();
    await assertFails(setDoc(doc(otra, 'admins/extrano'), { activo: true }));
    await assertSucceeds(getDoc(doc(otra, 'admins/extrano')));
  });

  it('ni el administrador puede borrar historial o cambiar un pago', async () => {
    const id = await repo.ocuparPuesto(1, form());
    await pagar(id, [1]);
    const [pago] = await listar('pagos');
    await assertFails(deleteDoc(doc(db, `${RAIZ}/pagos/${pago.id}`)));
    await assertFails(updateDoc(doc(db, `${RAIZ}/pagos/${pago.id}`), { monto: 1 }));
    await assertFails(deleteDoc(doc(db, `${RAIZ}/contratos/${id}`)));
    await assertFails(deleteDoc(doc(db, `${RAIZ}/clientes/${pago.clienteId}`)));
  });

  it('los datos de la versión anterior quedan de solo lectura', async () => {
    await assertSucceeds(getDocs(collection(db, 'puestos')));
    await assertFails(setDoc(doc(db, 'puestos/1'), { nombre: 'x' }));
  });
});
