// Única puerta de escritura a Firestore. Cada operación es una transacción:
// se guarda completa o no se guarda, y falla si otro dispositivo se adelantó.
// Nada se borra: los contratos se terminan, los pagos y los gastos se anulan.
import {
  collection, deleteField, doc, getDocs, query, runTransaction, serverTimestamp, where,
} from 'firebase/firestore';
import {
  DIAS_INVITACION, MAX_ADELANTO, TOTAL_PUESTOS, cambioProgramado, cuotasDe, enlaceWhatsApp, fechaCorta, fechaLocal, inicioPosible, normalizarCedula, normalizarPlaca, precioActual,
  preciosAlEditar, preciosConCambio, preciosIniciales, primeraFechaAnotable, primeraVigencia, proximasCuotas, sinProgramado, ultimaVigencia,
} from './dominio';

export const RAIZ = 'parqueaderos/san-joseph';
export const COLECCIONES = ['puestos', 'clientes', 'vehiculos', 'contratos', 'pagos', 'gastos', 'deudas', 'abonos', 'camaras', 'ajustes', 'accesos', 'invitaciones', 'retiros', 'registros'];

// Error con un mensaje pensado para mostrarse en pantalla.
export class ErrorDeNegocio extends Error {}
export const exigir = (condicion, mensaje) => { if (!condicion) throw new ErrorDeNegocio(mensaje); };
const esFecha = f => /^\d{4}-\d{2}-\d{2}$/.test(f || '');

function exigirFechaDeMovimiento(fecha, hoy, que) {
  exigir(esFecha(fecha), `Elige la fecha del ${que}.`);
  exigir(fecha <= hoy, `La fecha del ${que} no puede ser futura.`);
  exigir(fecha >= primeraFechaAnotable(hoy), `La fecha del ${que} es de hace más de un año. Revisa el año.`);
}
const exigirInicioPosible = (fecha, hoy) => exigir(inicioPosible(fecha, hoy), 'Revisa el año de la fecha de inicio.');

const soloCampos = (doc, campos) => Object.fromEntries(Object.keys(campos).map(k => [k, doc[k]]));
const esCantidad = n => Number.isInteger(n) && n >= 0;

export function mensajeDeError(e) {
  if (e instanceof ErrorDeNegocio) return e.message;
  if (e?.code === 'permission-denied') return 'Firebase no permitió guardar este cambio. Si eres administrador, revisa que las reglas de Firebase sean las últimas.';
  if (e?.code === 'unavailable') return 'Sin conexión: el cambio no se guardó. Intenta de nuevo.';
  return 'No se pudo guardar. Intenta de nuevo.';
}

function validarFormulario(f) {
  const datos = {
    nombre: (f.nombre || '').trim(),
    cedula: normalizarCedula(f.cedula),
    telefono: (f.telefono || '').trim(),
    placa: normalizarPlaca(f.placa),
    color: (f.color || '').trim(),
    tipo: f.tipo, duracion: f.duracion, fechaInicio: f.fechaInicio,
    precio: Number(f.precio),
    entrega: { llaves: Number(f.llaves || 0) },
    pagaAlFinal: !!f.pagaAlFinal,
    aprobadoPor: f.pagaAlFinal ? (f.aprobadoPor || '').trim() : '',
  };
  exigir(datos.nombre, 'Escribe el nombre del cliente.');
  exigir(datos.placa, 'Escribe la placa del vehículo.');
  exigir(esFecha(datos.fechaInicio), 'Elige la fecha de inicio del contrato.');
  exigir(Number.isFinite(datos.precio) && datos.precio > 0, 'El precio debe ser mayor que cero.');
  exigir(esCantidad(datos.entrega.llaves), 'Revisa cuántas llaves entregaste.');
  exigir(!datos.pagaAlFinal || datos.aprobadoPor, 'Escribe qué socio aprobó que pague al terminar.');
  return datos;
}

// ¿Tiene `a` los mismos valores que `b`, en los campos de `b`?
const iguales = (a, b) => Object.keys(b).every(k => JSON.stringify(a[k]) === JSON.stringify(b[k]));

// Quien edita vio unos datos al abrir el formulario. Si otro dispositivo los
// cambió mientras tanto, guardar encima borraría ese cambio sin que nadie se entere.
function exigirSinCambios(visto, actual) {
  exigir(iguales(visto, actual),
    'Otra persona cambió estos datos mientras editabas. Cierra y vuelve a abrir para ver lo actual.');
}

// Un registro nuevo lleva el ID de su formulario. Si se pierde la señal justo
// después de guardar, repetirlo encuentra el mismo registro y no lo duplica.
function yaGuardado(s, datos) {
  if (!s.exists()) return false;
  exigir(iguales(s.data(), datos),
    'Este registro ya quedó guardado con los datos anteriores. Ciérralo y revísalo en Movimientos.');
  return true;
}

// 128 bits al azar: no se puede adivinar.
const codigoSecreto = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');

// Hay un solo documento de retiro por contrato, con lo último que se pidió.
export async function cambiarRetiro(db, uid, contratoId, cambio) {
  await runTransaction(db, async tx => {
    const c = (await tx.get(doc(db, `${RAIZ}/contratos/${contratoId}`))).data();
    exigir(c?.estado === 'activo', 'Este contrato ya terminó.');
    const r = doc(db, `${RAIZ}/retiros/${contratoId}`);
    tx.set(r, { clienteId: c.clienteId, ...cambio, actualizadoEn: serverTimestamp(), actualizadoPor: uid });
  });
}

export function crearRepositorio(db, uid) {
  const col = nombre => collection(db, `${RAIZ}/${nombre}`);
  const ref = (nombre, id) => doc(db, `${RAIZ}/${nombre}/${id}`);
  const refPuesto = numero => {
    exigir(Number.isInteger(numero) && numero >= 1 && numero <= TOTAL_PUESTOS, 'Ese puesto no existe.');
    return ref('puestos', numero);
  };
  const creado = () => ({ creadoEn: serverTimestamp(), creadoPor: uid });
  const cambiado = () => ({ actualizadoEn: serverTimestamp(), actualizadoPor: uid });

  async function clientePorCedula(cedula) {
    if (!cedula) return null;
    const r = await getDocs(query(col('clientes'), where('cedula', '==', cedula)));
    return r.empty ? null : r.docs[0].id;
  }

  async function leerContrato(tx, id) {
    const s = await tx.get(ref('contratos', id));
    exigir(s.exists(), 'El contrato no existe.');
    return s.data();
  }

  const leerCambios = async tx => (await tx.get(ref('ajustes', 'tarifas'))).data()?.cambios || [];

  // Un cliente que vuelve (misma cédula) o un carro conocido (misma placa)
  // reutilizan su registro, y así conservan el historial.
  // `solicitud`: el registro que llenó el propio cliente ({ codigo, metodo,
  // mismaPersona }). Se acepta, se cobra y se le da acceso en el mismo paso.
  async function ocuparPuesto(numero, formulario, hoy = fechaLocal(), solicitud = null) {
    const f = validarFormulario(formulario);
    exigirInicioPosible(f.fechaInicio, hoy);
    exigir(!solicitud?.metodo || f.fechaInicio <= hoy, 'El contrato empieza después: anota el pago ese día, en Cobros.');
    const porCedula = await clientePorCedula(f.cedula);
    const rPuesto = refPuesto(numero);
    const rVehiculo = ref('vehiculos', f.placa);
    const rClienteNuevo = doc(col('clientes'));
    const rContrato = doc(col('contratos'));
    const rPago = doc(col('pagos'));
    await runTransaction(db, async tx => {
      const puesto = await tx.get(rPuesto);
      // Un reintento automático encuentra lo que él mismo alcanzó a guardar.
      if (puesto.data()?.contratoId === rContrato.id) return;
      const vehiculo = await tx.get(rVehiculo);
      const cambios = await leerCambios(tx);
      exigir(!puesto.data()?.contratoId, `El puesto ${numero} ya está ocupado.`);
      exigir(!vehiculo.data()?.contratoId, `El vehículo ${f.placa} ya tiene un puesto asignado.`);

      let clienteExistente = porCedula;
      let rAcceso = null;
      if (solicitud) {
        const registro = (await tx.get(ref('registros', solicitud.codigo))).data();
        exigir(registro?.estado === 'lleno', 'Este registro ya se aceptó o se anuló.');
        const rCuenta = ref('accesos', registro.correo);
        const cuenta = (await tx.get(rCuenta)).data();
        const deLaCuenta = cuenta?.activo ? cuenta.clienteId : null;
        // La cédula la escribió el cliente: con una ajena entraría a la cuenta de otro.
        exigir(!deLaCuenta || !porCedula || porCedula === deLaCuenta, 'Esa cédula ya es de otro cliente. Revísala con él.');
        exigir(deLaCuenta || !porCedula || solicitud.mismaPersona, 'Esa cédula ya está registrada. Confirma que es la misma persona.');
        clienteExistente = deLaCuenta || porCedula;
        if (!deLaCuenta) rAcceso = rCuenta;
      }
      const rCliente = clienteExistente ? ref('clientes', clienteExistente) : rClienteNuevo;
      const cedula = f.cedula || (clienteExistente && (await tx.get(rCliente)).data()?.cedula) || '';
      const contrato = {
        clienteId: rCliente.id, vehiculoId: f.placa, puesto: numero, estado: 'activo',
        duracion: f.duracion, fechaInicio: f.fechaInicio, fechaFin: null,
        precios: preciosIniciales(f, cambios),
        cuotasPagadas: solicitud?.metodo ? { 1: rPago.id } : {},
        pagaAlFinal: f.pagaAlFinal, aprobadoPor: f.aprobadoPor,
        movimientos: [], entrega: f.entrega, camaras: formulario.camaras || [],
      };
      if (solicitud) tx.update(ref('registros', solicitud.codigo), { estado: 'aceptado', contratoId: rContrato.id, ...cambiado() });
      if (rAcceso) tx.set(rAcceso, { clienteId: rCliente.id, activo: true, registro: solicitud.codigo, ...cambiado() });
      if (solicitud?.metodo) {
        const [cuota] = cuotasDe(contrato, hoy);
        tx.set(rPago, {
          contratoId: rContrato.id, clienteId: rCliente.id, vehiculoId: f.placa, puesto: numero,
          cuota: 1, etiqueta: cuota.etiqueta, monto: cuota.monto, fecha: hoy, metodo: solicitud.metodo,
          anulado: false, ...creado(),
        });
      }
      tx.set(rCliente, {
        nombre: f.nombre, cedula, telefono: f.telefono,
        ...(clienteExistente ? cambiado() : creado()),
      }, { merge: true });
      tx.set(rVehiculo, {
        placa: f.placa, tipo: f.tipo, color: f.color,
        clienteId: rCliente.id, contratoId: rContrato.id,
        ...(vehiculo.exists() ? cambiado() : creado()),
      }, { merge: true });
      tx.set(rContrato, { ...contrato, ...creado() });
      tx.set(rPuesto, { numero, contratoId: rContrato.id, ...cambiado() }, { merge: true });
    });
    return rContrato.id;
  }

  // `visto`: el formulario como estaba al abrirlo.
  async function editarContrato(contratoId, formulario, visto, hoy = fechaLocal()) {
    const f = validarFormulario(formulario);
    const antes = validarFormulario(visto);
    const otroCliente = await clientePorCedula(f.cedula);
    await runTransaction(db, async tx => {
      const c = await leerContrato(tx, contratoId);
      exigir(c.estado === 'activo', 'Este contrato ya terminó.');
      exigir(!otroCliente || otroCliente === c.clienteId, 'Otro cliente ya tiene esa cédula.');
      const cliente = (await tx.get(ref('clientes', c.clienteId))).data();
      const carro = (await tx.get(ref('vehiculos', c.vehiculoId))).data();
      const actual = {
        nombre: cliente.nombre, cedula: cliente.cedula, telefono: cliente.telefono,
        placa: c.vehiculoId, color: carro.color, tipo: carro.tipo,
        duracion: c.duracion, fechaInicio: c.fechaInicio, precio: precioActual(c, hoy),
        entrega: { llaves: c.entrega?.llaves || 0 },
        pagaAlFinal: !!c.pagaAlFinal, aprobadoPor: c.aprobadoPor || '',
      };
      if (iguales(f, actual)) return;
      exigirSinCambios(antes, actual);
      const cambiaPlaca = f.placa !== c.vehiculoId;
      const rVehiculo = ref('vehiculos', f.placa);
      const vehiculo = await tx.get(rVehiculo);
      exigir(!cambiaPlaca || !vehiculo.data()?.contratoId, `El vehículo ${f.placa} ya tiene un puesto asignado.`);

      const tienePagos = Object.keys(c.cuotasPagadas).length > 0;
      exigir(!tienePagos || (f.fechaInicio === c.fechaInicio && f.duracion === c.duracion),
        'Este contrato ya tiene pagos: no se puede cambiar la fecha de inicio ni la modalidad.');
      if (f.fechaInicio !== c.fechaInicio) exigirInicioPosible(f.fechaInicio, hoy);
      const precios = preciosAlEditar(c, { ...f, precioDesde: tienePagos ? 'hoy' : formulario.precioDesde }, hoy, await leerCambios(tx));

      if (cambiaPlaca) tx.update(ref('vehiculos', c.vehiculoId), { contratoId: null, ...cambiado() });
      tx.set(rVehiculo, {
        placa: f.placa, tipo: f.tipo, color: f.color, clienteId: c.clienteId, contratoId,
        ...(vehiculo.exists() ? cambiado() : creado()),
      }, { merge: true });
      tx.update(ref('clientes', c.clienteId), {
        nombre: f.nombre, cedula: f.cedula, telefono: f.telefono, ...cambiado(),
      });
      tx.update(ref('contratos', contratoId), {
        vehiculoId: f.placa, duracion: f.duracion, fechaInicio: f.fechaInicio, precios,
        entrega: f.entrega, pagaAlFinal: f.pagaAlFinal, aprobadoPor: f.aprobadoPor, ...cambiado(),
      });
    });
  }

  // Anota que a un cliente se le compartió una cámara, o que ya se le quitó.
  async function marcarCamara(contratoId, camaraId, compartida) {
    await runTransaction(db, async tx => {
      const c = await leerContrato(tx, contratoId);
      exigir(!compartida || c.estado === 'activo', 'Este contrato ya terminó.');
      const otras = (c.camaras || []).filter(id => id !== camaraId);
      tx.update(ref('contratos', contratoId), { camaras: compartida ? [...otras, camaraId] : otras, ...cambiado() });
    });
  }

  // Si el destino está ocupado, los dos clientes intercambian puesto.
  async function moverContrato(contratoId, destino, hoy = fechaLocal()) {
    const rDestino = refPuesto(destino);
    await runTransaction(db, async tx => {
      const c = await leerContrato(tx, contratoId);
      exigir(c.estado === 'activo', 'Este contrato ya terminó.');
      exigir(c.puesto !== destino, 'El cliente ya está en ese puesto.');
      const otroId = (await tx.get(rDestino)).data()?.contratoId || null;
      const otro = otroId ? await leerContrato(tx, otroId) : null;
      const mover = (id, contrato, a) => tx.update(ref('contratos', id), {
        puesto: a,
        movimientos: [...contrato.movimientos, { fecha: hoy, de: contrato.puesto, a }],
        ...cambiado(),
      });
      mover(contratoId, c, destino);
      if (otro) mover(otroId, otro, c.puesto);
      tx.set(rDestino, { numero: destino, contratoId, ...cambiado() }, { merge: true });
      tx.update(refPuesto(c.puesto), { contratoId: otroId, ...cambiado() });
    });
  }

  const validarDevolucion = (d, entrega) => {
    const llaves = Number(d.llaves || 0);
    exigir(esCantidad(llaves) && llaves <= (entrega?.llaves || 0), 'Devolvió más llaves de las que recibió. Revisa la cantidad.');
    return { llaves, nota: (d.nota || '').trim() };
  };

  const alSalir = (c, d) => ({
    devolucion: validarDevolucion(d, c.entrega),
    camaras: (c.camaras || []).filter(id => !(d.camarasQuitadas || []).includes(id)),
  });

  // `devolucion`: llaves que entregó y cámaras (`camarasQuitadas`) que ya no ve.
  // Lo que falte queda pendiente, pero no impide liberar el puesto.
  async function terminarContrato(contratoId, fechaFin, devolucion = {}, hoy = fechaLocal()) {
    exigir(esFecha(fechaFin), 'Elige la fecha de salida.');
    exigir(fechaFin <= hoy, 'La fecha de salida no puede ser futura. Regístrala el día en que se vaya.');
    await runTransaction(db, async tx => {
      const c = await leerContrato(tx, contratoId);
      exigir(c.estado === 'activo', 'Este contrato ya terminó.');
      exigir(fechaFin >= c.fechaInicio, 'La salida no puede ser anterior al inicio del contrato.');
      tx.update(ref('contratos', contratoId), {
        estado: 'terminado', fechaFin, ...alSalir(c, devolucion), ...cambiado(),
      });
      tx.update(refPuesto(c.puesto), { contratoId: null, ...cambiado() });
      tx.update(ref('vehiculos', c.vehiculoId), { contratoId: null, ...cambiado() });
    });
  }

  // Una salida registrada por error se deshace si el puesto y el carro siguen
  // libres. El contrato vuelve a quedar como estaba, con sus pagos.
  async function deshacerSalida(contratoId) {
    await runTransaction(db, async tx => {
      const c = await leerContrato(tx, contratoId);
      exigir(c.estado === 'terminado', 'Este cliente todavía ocupa el puesto.');
      const rVehiculo = ref('vehiculos', c.vehiculoId);
      const puesto = await tx.get(refPuesto(c.puesto));
      const vehiculo = await tx.get(rVehiculo);
      exigir(!puesto.data()?.contratoId, `El puesto ${c.puesto} ya lo ocupa otro cliente.`);
      exigir(!vehiculo.data()?.contratoId, `El vehículo ${c.vehiculoId} ya tiene otro puesto asignado.`);
      tx.update(ref('contratos', contratoId), { estado: 'activo', fechaFin: null, devolucion: null, ...cambiado() });
      tx.update(refPuesto(c.puesto), { contratoId, ...cambiado() });
      tx.update(rVehiculo, { contratoId, clienteId: c.clienteId, ...cambiado() });
    });
  }

  async function actualizarDevolucion(contratoId, devolucion) {
    await runTransaction(db, async tx => {
      const c = await leerContrato(tx, contratoId);
      exigir(c.estado === 'terminado', 'Este cliente todavía ocupa el puesto.');
      tx.update(ref('contratos', contratoId), {
        ...alSalir(c, devolucion), ...cambiado(),
      });
    });
  }

  // Registra una o varias cuotas, también por adelantado. El contrato recuerda qué pago cubre cada
  // cuota, así que dos dispositivos no pueden cobrar la misma dos veces.
  async function registrarPagos(contratoId, numeros, { fecha, metodo }, hoy = fechaLocal()) {
    exigir(numeros.length > 0, 'Elige al menos una cuota.');
    exigirFechaDeMovimiento(fecha, hoy, 'pago');
    const refs = new Map(numeros.map(n => [n, doc(col('pagos'))]));
    await runTransaction(db, async tx => {
      const c = await leerContrato(tx, contratoId);
      // Un reintento automático encuentra lo que él mismo alcanzó a guardar.
      if ([...refs].every(([n, r]) => c.cuotasPagadas[n] === r.id)) return;
      const proximas = proximasCuotas(c, MAX_ADELANTO[c.duracion], hoy);
      const cuotas = new Map([...proximas, ...cuotasDe(c, hoy)].map(q => [q.n, q]));
      const adelantadas = proximas.filter(q => refs.has(q.n));
      exigir(adelantadas.every((q, i) => q.n === proximas[i].n), 'Para pagar por adelantado, cobra antes las cuotas anteriores.');
      const cambios = {};
      for (const [n, rPago] of refs) {
        const cuota = cuotas.get(n);
        exigir(cuota, 'Esa cuota ya no existe. Revisa el contrato.');
        exigir(!cuota.pagoId, `La cuota de ${cuota.etiqueta} ya estaba pagada.`);
        tx.set(rPago, {
          contratoId, clienteId: c.clienteId, vehiculoId: c.vehiculoId, puesto: c.puesto,
          cuota: n, etiqueta: cuota.etiqueta, monto: cuota.monto, fecha, metodo,
          anulado: false, ...creado(),
        });
        cambios[`cuotasPagadas.${n}`] = rPago.id;
      }
      tx.update(ref('contratos', contratoId), { ...cambios, ...cambiado() });
    });
  }

  const anulacion = motivo => {
    exigir((motivo || '').trim(), 'Escribe el motivo de la anulación.');
    return { anulado: true, motivoAnulacion: motivo.trim(), anuladoEn: serverTimestamp(), anuladoPor: uid };
  };

  async function anularPago(pagoId, motivo) {
    const cambios = anulacion(motivo);
    await runTransaction(db, async tx => {
      const s = await tx.get(ref('pagos', pagoId));
      exigir(s.exists() && !s.data().anulado, 'Ese pago ya estaba anulado.');
      const p = s.data();
      tx.update(s.ref, cambios);
      tx.update(ref('contratos', p.contratoId), {
        [`cuotasPagadas.${p.cuota}`]: deleteField(), ...cambiado(),
      });
    });
  }

  async function registrarGasto({ fecha, categoria, descripcion, monto }, id, hoy = fechaLocal()) {
    const valor = Number(monto);
    exigirFechaDeMovimiento(fecha, hoy, 'gasto');
    exigir((descripcion || '').trim(), 'Describe el gasto.');
    exigir(Number.isFinite(valor) && valor > 0, 'El monto debe ser mayor que cero.');
    const datos = { fecha, categoria, descripcion: descripcion.trim(), monto: valor };
    const r = ref('gastos', id);
    await runTransaction(db, async tx => {
      if (yaGuardado(await tx.get(r), datos)) return;
      tx.set(r, { ...datos, anulado: false, ...creado() });
    });
  }

  async function anularGasto(gastoId, motivo) {
    const cambios = anulacion(motivo);
    await runTransaction(db, async tx => {
      const s = await tx.get(ref('gastos', gastoId));
      exigir(s.exists() && !s.data().anulado, 'Ese gasto ya estaba anulado.');
      tx.update(s.ref, cambios);
    });
  }

  // `visto`: la deuda como estaba al abrir el formulario, si se está editando.
  async function guardarDeuda(deudaId, d, visto) {
    const datos = {
      nombre: (d.nombre || '').trim(), cuota: Number(d.cuota), cuotas: Number(d.cuotas),
      primeraFecha: d.primeraFecha, pagadasAntes: Number(d.pagadasAntes || 0),
    };
    exigir(datos.nombre, 'Escribe a quién se le debe.');
    exigir(Number.isFinite(datos.cuota) && datos.cuota > 0, 'La cuota debe ser mayor que cero.');
    exigir(esCantidad(datos.cuotas) && datos.cuotas > 0, 'Escribe cuántas cuotas son en total.');
    exigir(esFecha(datos.primeraFecha), 'Elige la fecha de la primera cuota.');
    exigir(esCantidad(datos.pagadasAntes) && datos.pagadasAntes <= datos.cuotas, 'Las cuotas ya pagadas no pueden ser más que el total.');
    const r = deudaId ? ref('deudas', deudaId) : doc(col('deudas'));
    await runTransaction(db, async tx => {
      const s = await tx.get(r);
      if (s.exists() && iguales(s.data(), datos)) return;
      if (visto) exigirSinCambios(visto, soloCampos(s.data(), datos));
      tx.set(r, { ...datos, ...(s.exists() ? cambiado() : creado()) }, { merge: true });
    });
  }

  async function registrarAbono(deudaId, { monto, fecha, metodo }, id, hoy = fechaLocal()) {
    const valor = Number(monto);
    exigir(Number.isFinite(valor) && valor > 0, 'El valor debe ser mayor que cero.');
    exigirFechaDeMovimiento(fecha, hoy, 'pago');
    await runTransaction(db, async tx => {
      const s = await tx.get(ref('deudas', deudaId));
      exigir(s.exists(), 'Esa deuda no existe.');
      const datos = { deudaId, monto: valor, fecha, metodo };
      const r = ref('abonos', id);
      if (yaGuardado(await tx.get(r), datos)) return;
      tx.set(r, { ...datos, nombre: s.data().nombre, anulado: false, ...creado() });
    });
  }

  async function anularAbono(abonoId, motivo) {
    const cambios = anulacion(motivo);
    await runTransaction(db, async tx => {
      const s = await tx.get(ref('abonos', abonoId));
      exigir(s.exists() && !s.data().anulado, 'Ese abono ya estaba anulado.');
      tx.update(s.ref, cambios);
    });
  }

  // Cada cámara se guarda una vez, con los puestos que ve. `video` es una
  // dirección que el navegador pueda abrir; casi siempre va vacía.
  async function guardarCamara(camaraId, f, visto) {
    const datos = {
      nombre: (f.nombre || '').trim(), qr: f.qr || '', video: (f.video || '').trim(),
      puestos: [...new Set(f.puestos)].sort((a, b) => a - b),
    };
    exigir(datos.nombre, 'Ponle un nombre a la cámara.');
    exigir(camaraId || datos.puestos.length, 'Marca los puestos que ve la cámara.');
    datos.puestos.forEach(refPuesto);
    exigir(!datos.video || /^https:\/\/[^\s/]+/.test(datos.video), 'El enlace debe empezar por https://');
    const r = camaraId ? ref('camaras', camaraId) : doc(col('camaras'));
    await runTransaction(db, async tx => {
      const s = await tx.get(r);
      if (s.exists() && iguales(s.data(), datos)) return;
      if (visto) exigirSinCambios(visto, soloCampos(s.data(), datos));
      tx.set(r, { ...datos, ...(s.exists() ? cambiado() : creado()) }, { merge: true });
    });
    return r.id;
  }

  // `cobro`: cómo pueden pagar los clientes (cuenta, llave). `contacto`: el
  // celular al que un cliente avisa que se retira.
  async function guardarAjuste(id, texto, visto) {
    const datos = { texto: (texto || '').trim() };
    exigir(datos.texto.length <= 200, 'Escríbelo en menos de 200 letras.');
    exigir(id !== 'contacto' || !datos.texto || enlaceWhatsApp(datos.texto, ''), 'Escribe un celular de 10 dígitos.');
    const r = ref('ajustes', id);
    await runTransaction(db, async tx => {
      const actual = (await tx.get(r)).data()?.texto || '';
      if (actual === datos.texto) return;
      exigirSinCambios({ texto: visto || '' }, { texto: actual });
      tx.set(r, { ...datos, ...cambiado() });
    });
  }

  // Lee en la misma transacción las tarifas y los contratos de los 20 puestos:
  // si alguien recibe un carro mientras tanto, no queda por fuera del cambio.
  async function escribirTarifas(visto, calcular) {
    const rTarifas = ref('ajustes', 'tarifas');
    await runTransaction(db, async tx => {
      const cambios = await leerCambios(tx);
      const puestos = await Promise.all(Array.from({ length: TOTAL_PUESTOS }, (_, i) => tx.get(refPuesto(i + 1))));
      const ids = puestos.map(p => p.data()?.contratoId).filter(Boolean);
      const contratos = await Promise.all(ids.map(async id => ({ id, ...await leerContrato(tx, id) })));
      const actual = { cambios, precios: Object.fromEntries(contratos.map(c => [c.id, c.precios])) };
      const nuevo = calcular(actual, contratos);
      const mismos = c => iguales({ p: c.precios }, { p: nuevo.precios[c.id] });
      // Repetir un guardado que sí había llegado no cambia nada.
      if (iguales(actual, { cambios: nuevo.cambios }) && contratos.every(mismos)) return;
      exigir(ids.length === Object.keys(visto.precios).length && iguales(visto, { cambios }) && iguales(visto.precios, actual.precios),
        'Alguien cambió precios o clientes mientras tanto. Cierra y vuelve a abrir para ver lo actual.');
      tx.set(rTarifas, { cambios: nuevo.cambios, ...cambiado() });
      for (const c of contratos) if (!mismos(c)) tx.update(ref('contratos', c.id), { precios: nuevo.precios[c.id], ...cambiado() });
    });
  }

  // Cambia la tarifa y el precio de todos los contratos activos desde una fecha.
  // `valores`: precio nuevo por contrato; quien no esté conserva el suyo. `visto`: tarifas y precios al abrir.
  // Solo hay un cambio programado a la vez: uno nuevo reemplaza al que no ha empezado.
  async function cambiarPrecios({ desde, tarifa, valores }, visto, hoy = fechaLocal()) {
    exigir(esFecha(desde), 'Elige desde cuándo rigen los precios nuevos.');
    exigir(desde >= primeraVigencia(hoy), `La fecha no puede ser anterior al ${fechaCorta(primeraVigencia(hoy), hoy)}.`);
    exigir(desde <= ultimaVigencia(hoy), 'La fecha es de dentro de más de un año. Revisa el año.');
    const esPrecio = n => Number.isInteger(n) && n > 0;
    const { auto, camioneta } = tarifa;
    exigir([auto.mes, auto.dia, camioneta.mes, camioneta.dia, ...Object.values(valores)].every(esPrecio), 'Todos los precios deben ser mayores que cero.');
    // En orden alfabético, como los devuelve Firestore: así se reconoce un guardado repetido.
    const cambio = { auto: { dia: auto.dia, mes: auto.mes }, camioneta: { dia: camioneta.dia, mes: camioneta.mes }, desde };
    await escribirTarifas(visto, ({ cambios }, contratos) => {
      const programado = cambioProgramado(cambios, hoy);
      return {
        cambios: [...cambios.filter(c => c.desde <= hoy && c.desde < desde), cambio],
        precios: Object.fromEntries(contratos.map(c => {
          const base = { ...c, precios: sinProgramado(c.precios, programado) };
          return [c.id, c.id in valores ? preciosConCambio(base, valores[c.id], desde) : base.precios];
        })),
      };
    });
  }

  async function cancelarCambioDePrecios(visto, hoy = fechaLocal()) {
    await escribirTarifas(visto, ({ cambios }, contratos) => {
      const programado = cambioProgramado(cambios, hoy);
      return {
        cambios: cambios.filter(c => c.desde <= hoy),
        precios: Object.fromEntries(contratos.map(c => [c.id, sinProgramado(c.precios, programado)])),
      };
    });
  }

  // Una invitación nueva reemplaza las que el cliente no haya usado.
  async function invitarCliente(clienteId, ahora = Date.now()) {
    const codigo = codigoSecreto();
    const previas = await getDocs(query(col('invitaciones'), where('clienteId', '==', clienteId)));
    await runTransaction(db, async tx => {
      exigir((await tx.get(ref('clientes', clienteId))).exists(), 'Ese cliente no existe.');
      const abiertas = [];
      for (const d of previas.docs) if ((await tx.get(d.ref)).data().estado === 'abierta') abiertas.push(d.ref);
      abiertas.forEach(r => tx.update(r, { estado: 'anulada', ...cambiado() }));
      tx.set(ref('invitaciones', codigo), { clienteId, estado: 'abierta', venceEn: ahora + DIAS_INVITACION * 86400000, ...creado() });
    });
    return codigo;
  }

  // Abre un enlace para que el cliente se registre solo en un puesto. Lleva el
  // precio y los datos para pagar, porque esa persona todavía no puede leer nada más.
  async function abrirRegistro(puesto, { auto, camioneta, fechaInicio, comoPagar = '', contacto = '' }, hoy = fechaLocal(), ahora = Date.now()) {
    exigir([auto, camioneta].every(v => Number.isFinite(v) && v > 0), 'El precio debe ser mayor que cero.');
    exigir(esFecha(fechaInicio), 'Elige desde cuándo se cobra.');
    exigirInicioPosible(fechaInicio, hoy);
    const codigo = codigoSecreto();
    const previos = await getDocs(query(col('registros'), where('puesto', '==', puesto)));
    await runTransaction(db, async tx => {
      exigir(!(await tx.get(refPuesto(puesto))).data()?.contratoId, `El puesto ${puesto} ya está ocupado.`);
      const abiertos = [];
      for (const d of previos.docs) {
        const { estado } = (await tx.get(d.ref)).data();
        exigir(estado !== 'lleno', 'Alguien ya llenó el registro de este puesto. Revísalo primero.');
        if (estado === 'abierto') abiertos.push(d.ref);
      }
      // Si el precio base ya tiene un cambio con fecha, el cliente lo ve antes de aceptar.
      const cambios = await leerCambios(tx);
      const proximo = (tipo, precio) => preciosIniciales({ tipo, duracion: 'mes', fechaInicio, precio }, cambios)[1] || null;
      const proximos = { auto: proximo('auto', auto), camioneta: proximo('camioneta', camioneta) };
      abiertos.forEach(r => tx.update(r, { estado: 'anulado', ...cambiado() }));
      tx.set(ref('registros', codigo), {
        puesto, tarifas: { auto, camioneta }, proximos, fechaInicio, comoPagar, contacto,
        estado: 'abierto', correo: null, venceEn: ahora + DIAS_INVITACION * 86400000, ...creado(),
      });
    });
    return codigo;
  }

  async function anularRegistro(codigo) {
    await runTransaction(db, async tx => {
      const r = ref('registros', codigo);
      const estado = (await tx.get(r)).data()?.estado;
      if (estado === 'anulado') return;
      exigir(estado !== 'aceptado', 'Este registro ya se aceptó.');
      tx.update(r, { estado: 'anulado', ...cambiado() });
    });
  }

  // Cierra la entrada de todas las cuentas del cliente y sus invitaciones.
  async function quitarAcceso(clienteId) {
    const [cuentas, invitaciones] = await Promise.all(['accesos', 'invitaciones']
      .map(c => getDocs(query(col(c), where('clienteId', '==', clienteId)))));
    await runTransaction(db, async tx => {
      const cambios = [];
      for (const d of cuentas.docs) {
        const a = (await tx.get(d.ref)).data();
        if (a.activo && a.clienteId === clienteId) cambios.push([d.ref, { activo: false }]);
      }
      for (const d of invitaciones.docs) if ((await tx.get(d.ref)).data().estado === 'abierta') cambios.push([d.ref, { estado: 'anulada' }]);
      cambios.forEach(([r, cambio]) => tx.update(r, { ...cambio, ...cambiado() }));
    });
  }

  // El cliente pidió retirarse y al final se queda.
  const descartarRetiro = (contratoId, fecha) => cambiarRetiro(db, uid, contratoId, { fecha, estado: 'cancelado' });

  return {
    abrirRegistro, anularRegistro, invitarCliente, quitarAcceso, descartarRetiro,
    ocuparPuesto, editarContrato, moverContrato, terminarContrato, deshacerSalida, actualizarDevolucion,
    marcarCamara,
    registrarPagos, anularPago, registrarGasto, anularGasto,
    guardarDeuda, registrarAbono, anularAbono, guardarCamara, guardarAjuste, cambiarPrecios, cancelarCambioDePrecios,
  };
}
