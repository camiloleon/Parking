// Corre contra el emulador de Firestore con las reglas reales: npm run test:bd
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';
import { saldoDe } from '../src/datos/dominio';
import { RAIZ, crearRepositorio } from '../src/datos/repositorio';
import { leerPermiso } from '../src/datos/permiso';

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
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'admins/jefe@example.com'), { activo: true }));
  db = env.authenticatedContext('jefe', { email: 'Jefe@example.com', email_verified: true }).firestore();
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

  it('mover intercambia los puestos', async () => {
    const a = await repo.ocuparPuesto(1, form());
    const b = await repo.ocuparPuesto(2, form({ cedula: '9', placa: 'XYZ999' }));
    await repo.moverContrato(a, 2, HOY);
    expect(await leer('puestos', 1)).toMatchObject({ contratoId: b });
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

  it('cobra cuotas por adelantado, una sola vez y sin dejar huecos', async () => {
    const id = await repo.ocuparPuesto(1, form());
    await expect(pagar(id, [5])).rejects.toThrow('antes');
    await expect(pagar(id, [40])).rejects.toThrow('ya no existe');
    await pagar(id, [1, 2, 3, 4, 5]);
    await expect(pagar(id, [4])).rejects.toThrow('ya estaba pagada');
    expect((await listar('pagos')).map(p => p.cuota).sort()).toEqual([1, 2, 3, 4, 5]);
    expect((await listar('pagos')).find(p => p.cuota === 5)).toMatchObject({ etiqueta: 'Mayo 2026', monto: 70000, fecha: HOY });
  });

  it('pagar al terminar el mes es una excepción que aprueba un socio, y se puede quitar', async () => {
    const id = await repo.ocuparPuesto(1, form());
    expect(await leer('contratos', id)).toMatchObject({ pagaAlFinal: false });
    await pagar(id, [1]);
    await expect(repo.editarContrato(id, form({ pagaAlFinal: true }), form(), HOY)).rejects.toThrow('socio');
    const permitido = form({ pagaAlFinal: true, aprobadoPor: ' Luis ' });
    await repo.editarContrato(id, permitido, form(), HOY);
    expect(await leer('contratos', id)).toMatchObject({ pagaAlFinal: true, aprobadoPor: 'Luis', cuotasPagadas: { 1: expect.any(String) } });
    await repo.editarContrato(id, form(), permitido, HOY);
    expect(await leer('contratos', id)).toMatchObject({ pagaAlFinal: false, aprobadoPor: '' });
  });

  it('un contrato guardado antes de este cambio también se puede editar', async () => {
    const id = await repo.ocuparPuesto(1, form());
    await updateDoc(doc(db, `${RAIZ}/contratos/${id}`), { pagaAlFinal: deleteField(), aprobadoPor: deleteField() });
    await repo.editarContrato(id, form({ nombre: 'Ana María' }), form(), HOY);
    expect(await leer('contratos', id)).toMatchObject({ pagaAlFinal: false });
  });

  it('el adelanto sin usar se puede anular después de la salida y no deja deuda', async () => {
    const id = await repo.ocuparPuesto(1, form());
    await pagar(id, [1, 2, 3, 4]);
    await repo.terminarContrato(id, HOY, {}, HOY);
    await repo.anularPago((await listar('pagos')).find(p => p.cuota === 4).id, 'se le devolvió');
    expect(saldoDe(await leer('contratos', id), HOY).total).toBe(0);
    await expect(pagar(id, [4])).rejects.toThrow('ya no existe');
  });

  it('editar: el precio nuevo no toca lo pagado y la fecha queda fija', async () => {
    const id = await repo.ocuparPuesto(1, form());
    await pagar(id, [1]);
    await expect(repo.editarContrato(id, form({ fechaInicio: '2026-02-01' }), form(), HOY)).rejects.toThrow('ya tiene pagos');
    await repo.editarContrato(id, form({ precio: 90000, placa: 'NEW111' }), form(), HOY);
    expect((await leer('contratos', id)).precios).toEqual([
      { desde: '2026-01-10', valor: 70000 }, { desde: HOY, valor: 90000 }]);
    expect((await leer('vehiculos', 'ABC123')).contratoId).toBeNull();
    expect((await leer('vehiculos', 'NEW111')).contratoId).toBe(id);
  });

  it('los gastos se anulan, no se borran', async () => {
    await repo.registrarGasto({ fecha: HOY, categoria: 'otro', descripcion: 'Bombillo', monto: '12000' }, 'g', HOY);
    const [g] = await listar('gastos');
    await repo.anularGasto(g.id, 'repetido');
    expect(await listar('gastos')).toMatchObject([{ anulado: true, monto: 12000 }]);
  });
});

describe('entrega, cámara y deuda', () => {
  it('la salida deja pendiente lo que no devolvió, y se puede completar después', async () => {
    const id = await repo.ocuparPuesto(1, form({ llaves: 2, camaras: ['k'] }));
    await expect(repo.actualizarDevolucion(id, { llaves: 2 })).rejects.toThrow('todavía ocupa');
    await expect(repo.terminarContrato(id, HOY, { llaves: 3 })).rejects.toThrow('más llaves');
    await repo.terminarContrato(id, HOY, { llaves: 1 });
    expect(await leer('contratos', id)).toMatchObject({ entrega: { llaves: 2 }, devolucion: { llaves: 1 }, camaras: ['k'] });
    await repo.actualizarDevolucion(id, { llaves: 2, camarasQuitadas: ['k'] });
    expect(await leer('contratos', id)).toMatchObject({ estado: 'terminado', devolucion: { llaves: 2 }, camaras: [] });
  });

  it('una cámara se guarda una vez y se comparte con varios clientes', async () => {
    const k = await repo.guardarCamara(null, { nombre: 'Entrada', puestos: [2, 1, 2], qr: 'qr' });
    expect(await leer('camaras', k)).toMatchObject({ nombre: 'Entrada', puestos: [1, 2], qr: 'qr', video: '' });
    const a = await repo.ocuparPuesto(1, form({ camaras: [k] }));
    const b = await repo.ocuparPuesto(2, form({ cedula: '9', placa: 'XYZ999' }));
    await repo.marcarCamara(b, k, true);
    await repo.marcarCamara(b, k, true);
    expect((await leer('contratos', b)).camaras).toEqual([k]);
    await repo.editarContrato(a, form({ nombre: 'Ana R' }), form(), HOY);
    expect((await leer('contratos', a)).camaras).toEqual([k]);
    await repo.terminarContrato(a, HOY);
    await repo.marcarCamara(a, k, false);
    expect((await leer('contratos', a)).camaras).toEqual([]);
    await expect(repo.marcarCamara(a, k, true)).rejects.toThrow('ya terminó');
    await assertFails(deleteDoc(doc(db, `${RAIZ}/camaras/${k}`)));
  });

  it('la cámara exige nombre, puestos válidos y video https', async () => {
    const camara = { nombre: 'Entrada', puestos: [1] };
    await expect(repo.guardarCamara(null, { ...camara, nombre: ' ' })).rejects.toThrow('nombre');
    await expect(repo.guardarCamara(null, { ...camara, puestos: [] })).rejects.toThrow('puestos');
    await expect(repo.guardarCamara(null, { ...camara, puestos: [21] })).rejects.toThrow('no existe');
    await expect(repo.guardarCamara(null, { ...camara, video: 'javascript:alert(1)' })).rejects.toThrow('https');
  });

  it('la deuda se edita; los abonos solo se anulan', async () => {
    const deuda = { nombre: 'Prueba', cuota: '1000', cuotas: '10', primeraFecha: '2026-01-01', pagadasAntes: '2' };
    await expect(repo.guardarDeuda(null, { ...deuda, pagadasAntes: 11 })).rejects.toThrow('más que el total');
    await repo.guardarDeuda(null, deuda);
    const [d] = await listar('deudas');
    await repo.guardarDeuda(d.id, { ...deuda, cuotas: 12 });
    expect(await listar('deudas')).toMatchObject([{ cuota: 1000, cuotas: 12, pagadasAntes: 2 }]);
    await repo.registrarAbono(d.id, { monto: '1000', fecha: HOY, metodo: 'nequi' }, 'a', HOY);
    const [a] = await listar('abonos');
    await assertFails(updateDoc(doc(db, `${RAIZ}/abonos/${a.id}`), { monto: 1 }));
    await assertFails(deleteDoc(doc(db, `${RAIZ}/deudas/${d.id}`)));
    await repo.anularAbono(a.id, 'repetido');
    expect(await listar('abonos')).toMatchObject([{ anulado: true, monto: 1000 }]);
  });
});

// El celular pierde la señal después de enviar: la base guardó, pero la app no se entera.
describe('nada se duplica ni se pisa', () => {
  const gasto = { fecha: HOY, categoria: 'otro', descripcion: 'Bombillo', monto: '12000' };

  it('repetir el mismo gasto o abono no lo guarda dos veces', async () => {
    await repo.registrarGasto(gasto, 'g1', HOY);
    await repo.registrarGasto(gasto, 'g1', HOY);
    expect(await listar('gastos')).toHaveLength(1);
    await expect(repo.registrarGasto({ ...gasto, monto: '15000' }, 'g1', HOY)).rejects.toThrow('ya quedó guardado');

    await repo.guardarDeuda('d1', { nombre: 'Prueba', cuota: 1000, cuotas: 10, primeraFecha: '2026-01-01', pagadasAntes: 0 });
    const abono = { monto: 1000, fecha: HOY, metodo: 'nequi' };
    await repo.registrarAbono('d1', abono, 'a1', HOY);
    await repo.registrarAbono('d1', abono, 'a1', HOY);
    expect(await listar('abonos')).toHaveLength(1);
    await expect(repo.registrarAbono('d1', { ...abono, monto: 5 }, 'a1', HOY)).rejects.toThrow('ya quedó guardado');
  });

  it('dos gastos iguales pero distintos sí se guardan los dos', async () => {
    await repo.registrarGasto(gasto, 'g1', HOY);
    await repo.registrarGasto(gasto, 'g2', HOY);
    expect(await listar('gastos')).toHaveLength(2);
  });

  it('una edición con datos viejos no pisa el cambio de otra persona', async () => {
    const id = await repo.ocuparPuesto(1, form());
    const visto = form();
    await repo.editarContrato(id, form({ telefono: '311' }), visto, HOY);
    await expect(repo.editarContrato(id, form({ color: 'Azul' }), visto, HOY)).rejects.toThrow('Otra persona');
    const { clienteId } = await leer('contratos', id);
    expect((await leer('clientes', clienteId)).telefono).toBe('311');
    await repo.editarContrato(id, form({ telefono: '311', color: 'Azul' }), form({ telefono: '311' }), HOY);
    expect((await leer('vehiculos', 'ABC123')).color).toBe('Azul');
  });

  it('un pago o una cámara de por medio no impide editar', async () => {
    const id = await repo.ocuparPuesto(1, form());
    await pagar(id, [1]);
    await repo.editarContrato(id, form({ telefono: '311' }), form(), HOY);
  });

  it('tampoco se pisan deudas ni cámaras', async () => {
    const d = { nombre: 'Prueba', cuota: 1000, cuotas: 10, primeraFecha: '2026-01-01', pagadasAntes: 0 };
    await repo.guardarDeuda('d1', d);
    await repo.guardarDeuda('d1', { ...d, cuotas: 12 }, d);
    await expect(repo.guardarDeuda('d1', { ...d, pagadasAntes: 3 }, d)).rejects.toThrow('Otra persona');
    const c = { nombre: 'Entrada', puestos: [1], qr: '', video: '' };
    const k = await repo.guardarCamara(null, c);
    await repo.guardarCamara(k, { ...c, puestos: [1, 2] }, c);
    await expect(repo.guardarCamara(k, { ...c, nombre: 'Fondo' }, c)).rejects.toThrow('Otra persona');
  });
});

describe('salidas, precios y fechas', () => {
  it('no acepta una salida futura', async () => {
    const id = await repo.ocuparPuesto(1, form());
    await expect(repo.terminarContrato(id, '2027-03-05', {}, HOY)).rejects.toThrow('futura');
    expect((await leer('puestos', 1)).contratoId).toBe(id);
  });

  it('deshacer la salida devuelve el contrato con sus pagos', async () => {
    const id = await repo.ocuparPuesto(1, form({ llaves: 1 }));
    await pagar(id, [1]);
    await expect(repo.deshacerSalida(id)).rejects.toThrow('todavía ocupa');
    await repo.terminarContrato(id, HOY, { llaves: 1 }, HOY);
    await repo.deshacerSalida(id);
    const c = await leer('contratos', id);
    expect(c).toMatchObject({ estado: 'activo', fechaFin: null, devolucion: null });
    expect(Object.keys(c.cuotasPagadas)).toEqual(['1']);
    expect((await leer('puestos', 1)).contratoId).toBe(id);
    expect((await leer('vehiculos', 'ABC123')).contratoId).toBe(id);
  });

  it('no se deshace si el puesto o el carro ya están ocupados', async () => {
    const id = await repo.ocuparPuesto(1, form());
    await repo.terminarContrato(id, HOY, {}, HOY);
    const b = await repo.ocuparPuesto(1, form({ cedula: '9', placa: 'XYZ999' }));
    await expect(repo.deshacerSalida(id)).rejects.toThrow('otro cliente');
    await repo.terminarContrato(b, HOY, {}, HOY);
    await repo.ocuparPuesto(2, form());
    await expect(repo.deshacerSalida(id)).rejects.toThrow('otro puesto');
  });

  it('las reglas no dejan reactivar un contrato sin su puesto, ni cambiarle otras cosas', async () => {
    const id = await repo.ocuparPuesto(1, form());
    await repo.terminarContrato(id, HOY, {}, HOY);
    const r = doc(db, `${RAIZ}/contratos/${id}`);
    await assertFails(updateDoc(r, { estado: 'activo', fechaFin: null }));
    await assertFails(updateDoc(r, { fechaFin: '2026-02-01' }));
  });

  it('subir el precio sin pagos no cambia lo que ya se debía', async () => {
    const id = await repo.ocuparPuesto(1, form());
    await repo.editarContrato(id, form({ precio: 90000 }), form(), HOY);
    expect((await leer('contratos', id)).precios).toEqual([{ desde: '2026-01-10', valor: 70000 }, { desde: HOY, valor: 90000 }]);
    await repo.editarContrato(id, form({ precio: 80000, precioDesde: 'inicio' }), form({ precio: 90000 }), HOY);
    expect((await leer('contratos', id)).precios).toEqual([{ desde: '2026-01-10', valor: 80000 }]);
  });

  it('rechaza gastos, pagos e inicios con el año equivocado', async () => {
    const gasto = { categoria: 'otro', descripcion: 'x', monto: 1 };
    await expect(repo.registrarGasto({ ...gasto, fecha: '2027-03-15' }, 'a', HOY)).rejects.toThrow('futura');
    await expect(repo.registrarGasto({ ...gasto, fecha: '2025-03-15' }, 'a', HOY)).rejects.toThrow('más de un año');
    await expect(repo.ocuparPuesto(1, form({ fechaInicio: '0026-01-10' }))).rejects.toThrow('Revisa el año');
    const id = await repo.ocuparPuesto(1, form());
    await expect(repo.registrarPagos(id, [1], { fecha: '2006-03-05', metodo: 'nequi' }, HOY)).rejects.toThrow('más de un año');
  });

  it('los datos para pagar se guardan sin pisar los de otra persona', async () => {
    await repo.guardarAjuste('cobro', 'Nequi 300', '');
    expect(await leer('ajustes', 'cobro')).toMatchObject({ texto: 'Nequi 300' });
    await expect(repo.guardarAjuste('cobro', 'Otra', '')).rejects.toThrow('Otra persona');
    await assertFails(setDoc(doc(db, `${RAIZ}/ajustes/otro`), { texto: 'x' }));
  });
});

describe('qué ve cada cuenta al entrar', () => {
  const cuenta = (e, correo) => leerPermiso(e.authenticatedContext('u', { email: correo, email_verified: true }).firestore(), correo);
  it('distingue al administrador de quien no está autorizado', async () => {
    expect(await cuenta(env, 'jefe@example.com')).toEqual({ estado: 'admin' });
    expect(await cuenta(env, 'extrano@example.com')).toEqual({ estado: 'sin-permiso' });
  });
  it('si las reglas de Firebase son viejas, lo dice en vez de culpar a la cuenta', async () => {
    const viejas = await initializeTestEnvironment({
      projectId: 'demo-viejas',
      firestore: { rules: "rules_version = '2'; service cloud.firestore { match /databases/{d}/documents { match /admins/{uid} { allow get: if request.auth.uid == uid; } } }" },
    });
    expect(await cuenta(viejas, 'jefe@example.com')).toEqual({ estado: 'reglas-viejas' });
    await viejas.cleanup();
  });
});

describe('reglas de seguridad', () => {
  it('sin permiso no se lee ni se escribe nada', async () => {
    await repo.ocuparPuesto(1, form());
    for (const ctx of [
      env.unauthenticatedContext(),
      env.authenticatedContext('extrano', { email: 'extrano@example.com', email_verified: true }),
      // Tener el correo de un administrador sin haberlo verificado no sirve.
      env.authenticatedContext('falso', { email: 'jefe@example.com', email_verified: false }),
    ]) {
      const otra = ctx.firestore();
      await assertFails(getDocs(collection(otra, `${RAIZ}/clientes`)));
      await assertFails(getDoc(doc(otra, `${RAIZ}/puestos/1`)));
      await assertFails(getDocs(collection(otra, 'puestos')));
      await assertFails(setDoc(doc(otra, `${RAIZ}/puestos/1`), { numero: 1 }));
    }
  });

  it('nadie se puede nombrar administrador desde la app', async () => {
    const otra = env.authenticatedContext('extrano', { email: 'extrano@example.com', email_verified: true }).firestore();
    await assertFails(getDoc(doc(otra, 'admins/jefe@example.com')));
    await assertFails(setDoc(doc(otra, 'admins/extrano@example.com'), { activo: true }));
    await assertSucceeds(getDoc(doc(otra, 'admins/extrano@example.com')));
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

describe('cambio general de precios', () => {
  const tarifa = { auto: { mes: 80000, dia: 11000 }, camioneta: { mes: 95000, dia: 13000 } };
  const visto = async () => ({
    cambios: (await leer('ajustes', 'tarifas'))?.cambios || [],
    precios: Object.fromEntries((await listar('contratos')).filter(c => c.estado === 'activo').map(c => [c.id, c.precios])),
  });
  const base = { desde: '2026-01-10', valor: 70000 };
  const abril = { desde: '2026-04-01', valor: 80000 };

  it('con los 20 puestos llenos cambia a todos de una vez, y repetirlo no duplica', async () => {
    const ids = [];
    for (let n = 1; n <= 20; n++) ids.push(await repo.ocuparPuesto(n, form({ cedula: '', placa: `AAA${100 + n}` }), HOY));
    const antes = await visto();
    const cambio = { desde: abril.desde, tarifa, valores: Object.fromEntries(ids.slice(1).map(id => [id, 80000])) };
    await repo.cambiarPrecios(cambio, antes, HOY);
    await repo.cambiarPrecios(cambio, antes, HOY);
    expect((await leer('contratos', ids[0])).precios).toEqual([base]);
    for (const id of ids.slice(1)) expect((await leer('contratos', id)).precios).toEqual([base, abril]);
    expect((await leer('ajustes', 'tarifas')).cambios).toEqual([{ ...tarifa, desde: abril.desde }]);
  }, 30000);

  it('corregir reemplaza lo programado y cancelar lo quita', async () => {
    const id = await repo.ocuparPuesto(1, form(), HOY);
    await repo.cambiarPrecios({ desde: abril.desde, tarifa, valores: { [id]: 80000 } }, await visto(), HOY);
    await repo.cambiarPrecios({ desde: '2026-05-01', tarifa, valores: { [id]: 85000 } }, await visto(), HOY);
    expect((await leer('contratos', id)).precios).toEqual([base, { desde: '2026-05-01', valor: 85000 }]);
    const nuevo = await repo.ocuparPuesto(2, form({ cedula: '9', placa: 'XYZ999' }), HOY);
    expect((await leer('contratos', nuevo)).precios).toEqual([base, { desde: '2026-05-01', valor: 80000 }]);
    await repo.cancelarCambioDePrecios(await visto(), HOY);
    for (const c of await listar('contratos')) expect(c.precios).toEqual([base]);
    expect((await leer('ajustes', 'tarifas')).cambios).toEqual([]);
  });

  it('no guarda sobre lo que otra persona cambió, ni fechas o precios imposibles', async () => {
    const id = await repo.ocuparPuesto(1, form(), HOY);
    const antes = await visto();
    const cambio = { desde: abril.desde, tarifa, valores: { [id]: 80000 } };
    await repo.ocuparPuesto(2, form({ cedula: '9', placa: 'XYZ999' }), HOY);
    await expect(repo.cambiarPrecios(cambio, antes, HOY)).rejects.toThrow('mientras tanto');
    const v = await visto();
    await expect(repo.cambiarPrecios({ ...cambio, desde: '2026-02-28' }, v, HOY)).rejects.toThrow('anterior');
    await expect(repo.cambiarPrecios({ ...cambio, desde: '2028-01-01' }, v, HOY)).rejects.toThrow('año');
    await expect(repo.cambiarPrecios({ ...cambio, valores: { [id]: 0 } }, v, HOY)).rejects.toThrow('mayores que cero');
    expect((await leer('contratos', id)).precios).toEqual([base]);
  });

  it('un cambio con fecha de este mes sube la cuota sin pagar que empezó después', async () => {
    const id = await repo.ocuparPuesto(1, form(), HOY);
    await pagar(id, [1, 2]);
    await repo.cambiarPrecios({ desde: '2026-03-01', tarifa, valores: { [id]: 80000 } }, await visto(), HOY);
    await pagar(id, [3]);
    expect((await listar('pagos')).map(p => p.monto).sort()).toEqual([70000, 70000, 80000]);
  });

  it('solo un administrador cambia las tarifas', async () => {
    const otro = env.authenticatedContext('x', { email: 'x@example.com', email_verified: true }).firestore();
    await assertFails(setDoc(doc(otro, `${RAIZ}/ajustes/tarifas`), { cambios: [] }));
    await assertFails(setDoc(doc(db, `${RAIZ}/ajustes/otra`), { cambios: [] }));
  });
});
