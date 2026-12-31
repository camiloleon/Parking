// Acceso de clientes, contra el emulador con las reglas reales: npm run test:bd
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { COLECCIONES, RAIZ, crearRepositorio } from '../src/datos/repositorio';
import { crearRepositorioCliente } from '../src/datos/repositorioCliente';

let env, jefe, repo, ana, beto, contratoAna, contratoBeto, clienteAna, clienteBeto;
const HOY = '2026-03-15';
const form = extra => ({ telefono: '3000000000', color: 'rojo', tipo: 'auto', duracion: 'mes', precio: 70000, fechaInicio: '2026-01-10', llaves: 1, ...extra });
const r = (bd, c, id) => doc(bd, `${RAIZ}/${c}/${id}`);
const leer = async (c, id) => (await getDoc(r(jefe, c, id))).data();
const suyos = (bd, c, clienteId, ...mas) => getDocs(query(collection(bd, `${RAIZ}/${c}`), where('clienteId', '==', clienteId), ...mas));
const vigentes = where('anulado', '==', false);
const cuenta = (uid, verificado = true) => {
  const bd = env.authenticatedContext(uid, { email: `${uid[0].toUpperCase()}${uid.slice(1)}@example.com`, email_verified: verificado }).firestore();
  return { bd, uid, correo: `${uid}@example.com`, repo: crearRepositorioCliente(bd, { uid, correo: `${uid}@example.com` }) };
};
const retiro = (uid, extra) => ({ clienteId: clienteAna, fecha: '2026-04-01', estado: 'pedido', actualizadoEn: serverTimestamp(), actualizadoPor: uid, ...extra });

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-parking-clientes', firestore: { rules: readFileSync('../firestore.rules', 'utf8') } });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'admins/jefe@example.com'), { activo: true }));
  jefe = cuenta('jefe').bd;
  repo = crearRepositorio(jefe, 'jefe');
  contratoAna = await repo.ocuparPuesto(1, form({ nombre: 'Ana', cedula: '1', placa: 'AAA111' }));
  contratoBeto = await repo.ocuparPuesto(2, form({ nombre: 'Beto', cedula: '2', placa: 'BBB222' }));
  clienteAna = (await leer('contratos', contratoAna)).clienteId;
  clienteBeto = (await leer('contratos', contratoBeto)).clienteId;
  for (const id of [contratoAna, contratoBeto]) await repo.registrarPagos(id, [1, 2], { fecha: HOY, metodo: 'nequi' }, HOY);
  await repo.guardarAjuste('cobro', 'Nequi', '');
  ana = cuenta('ana');
  beto = cuenta('beto');
  await ana.repo.aceptarInvitacion(await repo.invitarCliente(clienteAna));
});

describe('lo que ve un cliente', () => {
  it('ve su puesto, su cuenta y cómo pagar', async () => {
    expect((await getDoc(r(ana.bd, 'clientes', clienteAna))).data().nombre).toBe('Ana');
    for (const c of ['contratos', 'vehiculos']) expect((await suyos(ana.bd, c, clienteAna)).size).toBe(1);
    expect((await suyos(ana.bd, 'pagos', clienteAna, vigentes)).size).toBe(2);
    expect((await suyos(ana.bd, 'retiros', clienteAna)).size).toBe(0);
    await assertSucceeds(getDoc(r(ana.bd, 'ajustes', 'cobro')));
    await assertSucceeds(getDoc(r(ana.bd, 'ajustes', 'contacto')));
  });

  it('no ve nada de otro cliente ni del parqueadero', async () => {
    await repo.registrarGasto({ fecha: HOY, categoria: 'otro', descripcion: 'x', monto: 1 }, 'g1', HOY);
    await assertFails(getDoc(r(ana.bd, 'clientes', clienteBeto)));
    await assertFails(getDoc(r(ana.bd, 'contratos', contratoBeto)));
    await assertFails(getDoc(r(ana.bd, 'vehiculos', 'BBB222')));
    await assertFails(getDoc(r(ana.bd, 'puestos', 2)));
    await assertFails(getDoc(r(ana.bd, 'gastos', 'g1')));
    for (const c of COLECCIONES) await assertFails(getDocs(collection(ana.bd, `${RAIZ}/${c}`)));
    for (const c of ['contratos', 'vehiculos', 'retiros']) await assertFails(suyos(ana.bd, c, clienteBeto));
    await assertFails(suyos(ana.bd, 'pagos', clienteBeto, vigentes));
    // Los pagos anulados llevan un motivo interno.
    await assertFails(suyos(ana.bd, 'pagos', clienteAna));
  });

  it('no puede cambiar ni borrar nada de su cuenta', async () => {
    const [pago] = (await suyos(ana.bd, 'pagos', clienteAna, vigentes)).docs;
    await assertFails(updateDoc(r(ana.bd, 'contratos', contratoAna), { cuotasPagadas: { 3: 'x' } }));
    await assertFails(updateDoc(r(ana.bd, 'clientes', clienteAna), { nombre: 'Otra' }));
    await assertFails(updateDoc(pago.ref, { monto: 1 }));
    await assertFails(setDoc(r(ana.bd, 'pagos', 'nuevo'), { clienteId: clienteAna, monto: 1, fecha: HOY, anulado: false }));
    await assertFails(updateDoc(r(ana.bd, 'puestos', 1), { contratoId: null }));
    await assertFails(setDoc(r(ana.bd, 'ajustes', 'cobro'), { texto: 'A mi cuenta' }));
    await assertFails(setDoc(doc(ana.bd, 'admins/ana@example.com'), { activo: true }));
    await assertFails(deleteDoc(r(ana.bd, 'accesos', ana.correo)));
  });
});

describe('invitaciones', () => {
  it('sin invitación no se entra, ni con el correo sin verificar', async () => {
    await assertFails(suyos(beto.bd, 'contratos', clienteBeto));
    await assertFails(getDoc(r(beto.bd, 'ajustes', 'cobro')));
    await assertFails(setDoc(r(beto.bd, 'accesos', beto.correo), { clienteId: clienteBeto, activo: true, invitacion: '0'.repeat(32), actualizadoEn: serverTimestamp(), actualizadoPor: 'beto' }));
    const codigo = await repo.invitarCliente(clienteBeto);
    await expect(cuenta('beto', false).repo.aceptarInvitacion(codigo)).rejects.toThrow();
    await assertFails(getDoc(r(env.unauthenticatedContext().firestore(), 'invitaciones', codigo)));
    await assertFails(getDocs(collection(beto.bd, `${RAIZ}/invitaciones`)));
  });

  it('sirve una sola vez', async () => {
    const codigo = await repo.invitarCliente(clienteBeto);
    await beto.repo.aceptarInvitacion(codigo);
    await beto.repo.aceptarInvitacion(codigo); // Abrir de nuevo el enlace no falla.
    const otro = cuenta('otro');
    await expect(otro.repo.aceptarInvitacion(codigo)).rejects.toThrow('ya se usó');
    await assertFails(setDoc(r(otro.bd, 'accesos', otro.correo), { clienteId: clienteBeto, activo: true, invitacion: codigo, actualizadoEn: serverTimestamp(), actualizadoPor: 'otro' }));
  });

  it('una invitación no sirve para otro cliente, ni sin gastarla', async () => {
    const codigo = await repo.invitarCliente(clienteBeto);
    const otro = cuenta('otro');
    const acceso = { activo: true, invitacion: codigo, actualizadoEn: serverTimestamp(), actualizadoPor: 'otro' };
    await assertFails(setDoc(r(otro.bd, 'accesos', otro.correo), { ...acceso, clienteId: clienteBeto }));
    const lote = writeBatch(otro.bd);
    lote.update(r(otro.bd, 'invitaciones', codigo), { estado: 'usada', usadaPor: otro.correo });
    lote.set(r(otro.bd, 'accesos', otro.correo), { ...acceso, clienteId: clienteAna });
    await assertFails(lote.commit());
    // Gastarla sin tomar el acceso tampoco: dejaría al cliente por fuera.
    await assertFails(updateDoc(r(otro.bd, 'invitaciones', codigo), { estado: 'usada', usadaPor: otro.correo }));
  });

  it('vencida o reemplazada deja de servir', async () => {
    const vencida = await repo.invitarCliente(clienteBeto, Date.now() - 8 * 86400000);
    await expect(beto.repo.aceptarInvitacion(vencida)).rejects.toThrow('venció');
    const lote = writeBatch(beto.bd);
    lote.update(r(beto.bd, 'invitaciones', vencida), { estado: 'usada', usadaPor: beto.correo });
    lote.set(r(beto.bd, 'accesos', beto.correo), { clienteId: clienteBeto, activo: true, invitacion: vencida, actualizadoEn: serverTimestamp(), actualizadoPor: 'beto' });
    await assertFails(lote.commit());
    const primera = await repo.invitarCliente(clienteBeto);
    await repo.invitarCliente(clienteBeto);
    await expect(beto.repo.aceptarInvitacion(primera)).rejects.toThrow('ya se usó');
  });

  it('una cuenta activa no pasa a otro cliente', async () => {
    const codigo = await repo.invitarCliente(clienteBeto);
    await expect(ana.repo.aceptarInvitacion(codigo)).rejects.toThrow('unida a otro cliente');
    await assertFails(updateDoc(r(ana.bd, 'accesos', ana.correo), { clienteId: clienteBeto }));
  });

  it('quitar el acceso lo cierra de inmediato y no se puede recuperar solo', async () => {
    const pendiente = await repo.invitarCliente(clienteAna);
    await repo.quitarAcceso(clienteAna);
    await assertFails(suyos(ana.bd, 'contratos', clienteAna));
    await assertFails(getDoc(r(ana.bd, 'ajustes', 'cobro')));
    await assertFails(updateDoc(r(ana.bd, 'accesos', ana.correo), { activo: true }));
    await expect(ana.repo.aceptarInvitacion(pendiente)).rejects.toThrow('ya se usó');
    await ana.repo.aceptarInvitacion(await repo.invitarCliente(clienteAna));
    expect((await suyos(ana.bd, 'contratos', clienteAna)).size).toBe(1);
  });
});

describe('retiro', () => {
  it('el cliente lo pide, lo cancela y no termina el contrato por su cuenta', async () => {
    await ana.repo.pedirRetiro(contratoAna, '2026-04-01', HOY);
    expect(await leer('retiros', contratoAna)).toMatchObject({ clienteId: clienteAna, fecha: '2026-04-01', estado: 'pedido' });
    expect(await leer('contratos', contratoAna)).toMatchObject({ estado: 'activo' });
    expect((await suyos(ana.bd, 'retiros', clienteAna)).size).toBe(1);
    await ana.repo.cancelarRetiro(contratoAna, '2026-04-01');
    expect((await leer('retiros', contratoAna)).estado).toBe('cancelado');
  });

  it('el administrador lo cierra al recibir la llave, o lo descarta', async () => {
    await ana.repo.pedirRetiro(contratoAna, '2026-04-01', HOY);
    await repo.descartarRetiro(contratoAna, '2026-04-01');
    await ana.repo.pedirRetiro(contratoAna, '2026-03-15', HOY);
    await repo.terminarContrato(contratoAna, HOY, { llaves: 1 }, HOY);
    expect(await leer('puestos', 1)).toMatchObject({ contratoId: null });
    // Después de salir sigue viendo su cuenta, y ya no puede pedir otro retiro.
    expect((await suyos(ana.bd, 'contratos', clienteAna)).docs[0].data().devolucion.llaves).toBe(1);
    await expect(ana.repo.pedirRetiro(contratoAna, '2026-04-01', HOY)).rejects.toThrow('ya terminó');
    await assertFails(setDoc(r(ana.bd, 'retiros', contratoAna), retiro('ana')));
  });

  it('no puede pedir el retiro de otro ni guardar otras cosas', async () => {
    await expect(ana.repo.pedirRetiro(contratoBeto, '2026-04-01', HOY)).rejects.toThrow();
    await assertFails(setDoc(r(ana.bd, 'retiros', contratoBeto), retiro('ana')));
    await assertFails(setDoc(r(ana.bd, 'retiros', contratoAna), retiro('ana', { nota: 'x' })));
    await assertFails(setDoc(r(ana.bd, 'retiros', contratoAna), retiro('ana', { fecha: 'mañana' })));
    await assertFails(setDoc(r(ana.bd, 'retiros', contratoAna), retiro('otro')));
    await assertSucceeds(setDoc(r(ana.bd, 'retiros', contratoAna), retiro('ana')));
  });

  it('el día debe estar entre hoy y tres meses', async () => {
    await expect(ana.repo.pedirRetiro(contratoAna, '2026-03-14', HOY)).rejects.toThrow('anterior a hoy');
    await expect(ana.repo.pedirRetiro(contratoAna, '2026-08-01', HOY)).rejects.toThrow('tres meses');
  });
});

describe('registro que llena el cliente', () => {
  const precios = { auto: 70000, camioneta: 80000, fechaInicio: HOY, comoPagar: 'Nequi 300' };
  const suForm = extra => ({ nombre: 'Caro', telefono: '300 111 2233', cedula: '3', placa: 'ccc-333', tipo: 'camioneta', color: 'azul', ...extra });
  const recibir = (registro, extra) => ({ ...registro.datos, duracion: 'mes', precio: registro.tarifas[registro.datos.tipo], fechaInicio: registro.fechaInicio, llaves: 1, ...extra });
  let caro, codigo;
  beforeEach(async () => {
    caro = cuenta('caro');
    codigo = await repo.abrirRegistro(5, precios, HOY);
  });

  it('se registra, avisa el pago y queda recibido con su primera cuota y su acceso', async () => {
    await caro.repo.llenarRegistro(codigo, suForm());
    await caro.repo.avisarPago(codigo, 'nequi');
    // Nada existe todavía: ni contrato ni pago ni acceso.
    expect((await leer('puestos', 5))?.contratoId).toBeUndefined();
    await assertFails(getDoc(r(caro.bd, 'ajustes', 'cobro')));
    const registro = await leer('registros', codigo);
    expect(registro).toMatchObject({ estado: 'lleno', pago: 'nequi', datos: { placa: 'CCC333', tipo: 'camioneta' } });
    const id = await repo.ocuparPuesto(5, recibir(registro), HOY, { codigo, metodo: 'nequi' });
    const c = await leer('contratos', id);
    const pagos = (await suyos(caro.bd, 'pagos', c.clienteId, vigentes)).docs.map(d => d.data());
    expect(pagos).toHaveLength(1);
    expect(pagos[0]).toMatchObject({ monto: 80000, cuota: 1, contratoId: id });
    expect(Object.keys(c.cuotasPagadas)).toEqual(['1']);
    expect((await leer('registros', codigo))).toMatchObject({ estado: 'aceptado', contratoId: id });
    await expect(caro.repo.llenarRegistro(codigo, suForm())).rejects.toThrow('ya no sirve');
  });

  it('el enlace muestra el cambio de precio que viene, y el contrato lo trae', async () => {
    const visto = { cambios: [], precios: Object.fromEntries((await getDocs(query(collection(jefe, `${RAIZ}/contratos`), where('estado', '==', 'activo')))).docs.map(d => [d.id, d.data().precios])) };
    const tarifa = { auto: { mes: 75000, dia: 10000 }, camioneta: { mes: 90000, dia: 12000 } };
    await repo.cambiarPrecios({ desde: '2026-04-01', tarifa, valores: {} }, visto, HOY);
    codigo = await repo.abrirRegistro(5, { ...precios, auto: 65000 }, HOY);
    const proximo = { desde: '2026-04-01', valor: 90000 };
    expect((await leer('registros', codigo)).proximos).toEqual({ auto: null, camioneta: proximo });
    await caro.repo.llenarRegistro(codigo, suForm());
    const id = await repo.ocuparPuesto(5, recibir(await leer('registros', codigo)), HOY, { codigo });
    expect((await leer('contratos', id)).precios).toEqual([{ desde: HOY, valor: 80000 }, proximo]);
  });

  it('sin pago recibido queda la cuota por cobrar', async () => {
    await caro.repo.llenarRegistro(codigo, suForm());
    const id = await repo.ocuparPuesto(5, recibir(await leer('registros', codigo)), HOY, { codigo });
    expect((await leer('contratos', id)).cuotasPagadas).toEqual({});
  });

  it('una cédula ajena no abre la cuenta de otro', async () => {
    await caro.repo.llenarRegistro(codigo, suForm({ cedula: '1' }));
    const f = recibir(await leer('registros', codigo));
    await expect(repo.ocuparPuesto(5, f, HOY, { codigo })).rejects.toThrow('misma persona');
    expect((await leer('clientes', clienteAna)).nombre).toBe('Ana');
    await assertFails(suyos(caro.bd, 'contratos', clienteAna));
  });

  it('un cliente con acceso registra otro carro y ve los dos; sin cédula no pierde la que tenía', async () => {
    await ana.repo.llenarRegistro(codigo, suForm({ nombre: 'Ana', cedula: '' }));
    await repo.ocuparPuesto(5, recibir(await leer('registros', codigo)), HOY, { codigo });
    expect((await suyos(ana.bd, 'contratos', clienteAna)).size).toBe(2);
    expect((await leer('clientes', clienteAna)).cedula).toBe('1');
  });

  it('solo lo ve y lo cambia quien lo llenó', async () => {
    await caro.repo.llenarRegistro(codigo, suForm());
    const otro = cuenta('otro');
    await assertFails(getDoc(r(otro.bd, 'registros', codigo)));
    await assertFails(getDocs(collection(otro.bd, `${RAIZ}/registros`)));
    await assertFails(updateDoc(r(otro.bd, 'registros', codigo), { correo: otro.correo }));
    expect((await getDocs(query(collection(caro.bd, `${RAIZ}/registros`), where('correo', '==', caro.correo), where('estado', '==', 'lleno')))).size).toBe(1);
    await caro.repo.llenarRegistro(codigo, suForm({ placa: 'DDD444' }));
    expect((await leer('registros', codigo)).datos.placa).toBe('DDD444');
  });

  it('no puede cambiar el precio, aceptarse solo ni darse acceso', async () => {
    await caro.repo.llenarRegistro(codigo, suForm());
    const suyo = r(caro.bd, 'registros', codigo);
    await assertFails(updateDoc(suyo, { 'tarifas.camioneta': 1, llenadoEn: serverTimestamp() }));
    await assertFails(updateDoc(suyo, { puesto: 1, llenadoEn: serverTimestamp() }));
    await assertFails(updateDoc(suyo, { estado: 'aceptado', llenadoEn: serverTimestamp() }));
    await assertFails(setDoc(r(caro.bd, 'accesos', caro.correo), { clienteId: clienteAna, activo: true, registro: codigo, actualizadoEn: serverTimestamp(), actualizadoPor: 'caro' }));
    await assertFails(setDoc(r(caro.bd, 'registros', 'f'.repeat(32)), { estado: 'abierto', correo: null, puesto: 6, venceEn: 9e15 }));
  });

  it('vencido o reemplazado no sirve, y uno lleno no se reemplaza sin revisarlo', async () => {
    const vencido = await repo.abrirRegistro(6, precios, HOY, Date.now() - 8 * 86400000);
    await expect(caro.repo.llenarRegistro(vencido, suForm())).rejects.toThrow('ya no sirve');
    await assertFails(updateDoc(r(caro.bd, 'registros', vencido), { estado: 'lleno', correo: caro.correo, datos: { ...suForm(), placa: 'CCC333' }, pago: '', llenadoEn: serverTimestamp() }));
    const nuevo = await repo.abrirRegistro(5, precios, HOY);
    await expect(caro.repo.llenarRegistro(codigo, suForm())).rejects.toThrow();
    await caro.repo.llenarRegistro(nuevo, suForm());
    await expect(repo.abrirRegistro(5, precios, HOY)).rejects.toThrow('ya llenó');
    await repo.anularRegistro(nuevo);
    await expect(repo.ocuparPuesto(5, suForm({ duracion: 'mes', precio: 1, fechaInicio: HOY }), HOY, { codigo: nuevo })).rejects.toThrow('se anuló');
  });

  it('si el puesto se ocupó mientras tanto, no se pierde el registro', async () => {
    await caro.repo.llenarRegistro(codigo, suForm());
    await repo.ocuparPuesto(5, form({ nombre: 'Dora', cedula: '9', placa: 'EEE555' }), HOY);
    await expect(repo.ocuparPuesto(5, recibir(await leer('registros', codigo)), HOY, { codigo })).rejects.toThrow('ya está ocupado');
    expect((await leer('registros', codigo)).estado).toBe('lleno');
  });
});
