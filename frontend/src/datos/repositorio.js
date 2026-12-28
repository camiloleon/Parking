// Única puerta de escritura a Firestore. Cada operación es una transacción:
// se guarda completa o no se guarda, y falla si otro dispositivo se adelantó.
// Nada se borra: los contratos se terminan, los pagos y los gastos se anulan.
import {
  collection, deleteField, doc, getDocs, query, runTransaction, serverTimestamp, where,
} from 'firebase/firestore';
import {
  TOTAL_PUESTOS, cuotasDe, fechaLocal, normalizarCedula, normalizarPlaca, precioActual,
} from './dominio';

export const RAIZ = 'parqueaderos/san-joseph';
export const COLECCIONES = ['puestos', 'clientes', 'vehiculos', 'contratos', 'pagos', 'gastos'];

// Error con un mensaje pensado para mostrarse en pantalla.
export class ErrorDeNegocio extends Error {}
const exigir = (condicion, mensaje) => { if (!condicion) throw new ErrorDeNegocio(mensaje); };
const esFecha = f => /^\d{4}-\d{2}-\d{2}$/.test(f || '');

export function mensajeDeError(e) {
  if (e instanceof ErrorDeNegocio) return e.message;
  if (e?.code === 'permission-denied') return 'Tu cuenta no tiene permiso para hacer este cambio.';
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
  };
  exigir(datos.nombre, 'Escribe el nombre del cliente.');
  exigir(datos.placa, 'Escribe la placa del vehículo.');
  exigir(esFecha(datos.fechaInicio), 'Elige la fecha de inicio del contrato.');
  exigir(Number.isFinite(datos.precio) && datos.precio > 0, 'El precio debe ser mayor que cero.');
  return datos;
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

  // Un cliente que vuelve (misma cédula) o un carro conocido (misma placa)
  // reutilizan su registro, y así conservan el historial.
  async function ocuparPuesto(numero, formulario) {
    const f = validarFormulario(formulario);
    const clienteExistente = await clientePorCedula(f.cedula);
    const rPuesto = refPuesto(numero);
    const rVehiculo = ref('vehiculos', f.placa);
    const rCliente = clienteExistente ? ref('clientes', clienteExistente) : doc(col('clientes'));
    const rContrato = doc(col('contratos'));
    await runTransaction(db, async tx => {
      const puesto = await tx.get(rPuesto);
      const vehiculo = await tx.get(rVehiculo);
      exigir(!puesto.data()?.contratoId, `El puesto ${numero} ya está ocupado.`);
      exigir(!vehiculo.data()?.contratoId, `El vehículo ${f.placa} ya tiene un puesto asignado.`);
      tx.set(rCliente, {
        nombre: f.nombre, cedula: f.cedula, telefono: f.telefono,
        ...(clienteExistente ? cambiado() : creado()),
      }, { merge: true });
      tx.set(rVehiculo, {
        placa: f.placa, tipo: f.tipo, color: f.color,
        clienteId: rCliente.id, contratoId: rContrato.id,
        ...(vehiculo.exists() ? cambiado() : creado()),
      }, { merge: true });
      tx.set(rContrato, {
        clienteId: rCliente.id, vehiculoId: f.placa, puesto: numero, estado: 'activo',
        duracion: f.duracion, fechaInicio: f.fechaInicio, fechaFin: null,
        precios: [{ desde: f.fechaInicio, valor: f.precio }],
        cuotasPagadas: {}, movimientos: [], ...creado(),
      });
      tx.set(rPuesto, { numero, contratoId: rContrato.id, ...cambiado() }, { merge: true });
    });
    return rContrato.id;
  }

  async function editarContrato(contratoId, formulario, hoy = fechaLocal()) {
    const f = validarFormulario(formulario);
    const otroCliente = await clientePorCedula(f.cedula);
    await runTransaction(db, async tx => {
      const c = await leerContrato(tx, contratoId);
      exigir(c.estado === 'activo', 'Este contrato ya terminó.');
      exigir(!otroCliente || otroCliente === c.clienteId, 'Otro cliente ya tiene esa cédula.');
      const cambiaPlaca = f.placa !== c.vehiculoId;
      const rVehiculo = ref('vehiculos', f.placa);
      const vehiculo = await tx.get(rVehiculo);
      exigir(!cambiaPlaca || !vehiculo.data()?.contratoId, `El vehículo ${f.placa} ya tiene un puesto asignado.`);

      const tienePagos = Object.keys(c.cuotasPagadas).length > 0;
      exigir(!tienePagos || (f.fechaInicio === c.fechaInicio && f.duracion === c.duracion),
        'Este contrato ya tiene pagos: no se puede cambiar la fecha de inicio ni la modalidad.');
      let precios = c.precios;
      if (!tienePagos) {
        precios = [{ desde: f.fechaInicio, valor: f.precio }];
      } else if (f.precio !== precioActual(c)) {
        // El precio nuevo rige para las cuotas que empiecen desde hoy.
        precios = [...c.precios.filter(p => p.desde < hoy), { desde: hoy, valor: f.precio }];
      }

      if (cambiaPlaca) tx.update(ref('vehiculos', c.vehiculoId), { contratoId: null, ...cambiado() });
      tx.set(rVehiculo, {
        placa: f.placa, tipo: f.tipo, color: f.color, clienteId: c.clienteId, contratoId,
        ...(vehiculo.exists() ? cambiado() : creado()),
      }, { merge: true });
      tx.update(ref('clientes', c.clienteId), {
        nombre: f.nombre, cedula: f.cedula, telefono: f.telefono, ...cambiado(),
      });
      tx.update(ref('contratos', contratoId), {
        vehiculoId: f.placa, duracion: f.duracion, fechaInicio: f.fechaInicio, precios, ...cambiado(),
      });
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

  async function terminarContrato(contratoId, fechaFin) {
    exigir(esFecha(fechaFin), 'Elige la fecha de salida.');
    await runTransaction(db, async tx => {
      const c = await leerContrato(tx, contratoId);
      exigir(c.estado === 'activo', 'Este contrato ya terminó.');
      exigir(fechaFin >= c.fechaInicio, 'La salida no puede ser anterior al inicio del contrato.');
      tx.update(ref('contratos', contratoId), { estado: 'terminado', fechaFin, ...cambiado() });
      tx.update(refPuesto(c.puesto), { contratoId: null, ...cambiado() });
      tx.update(ref('vehiculos', c.vehiculoId), { contratoId: null, ...cambiado() });
    });
  }

  // Registra una o varias cuotas. El contrato recuerda qué pago cubre cada
  // cuota, así que dos dispositivos no pueden cobrar la misma dos veces.
  async function registrarPagos(contratoId, numeros, { fecha, metodo }, hoy = fechaLocal()) {
    exigir(numeros.length > 0, 'Elige al menos una cuota.');
    exigir(esFecha(fecha) && fecha <= hoy, 'La fecha del pago no puede ser futura.');
    await runTransaction(db, async tx => {
      const c = await leerContrato(tx, contratoId);
      const cuotas = new Map(cuotasDe(c, hoy).map(q => [q.n, q]));
      const cambios = {};
      for (const n of new Set(numeros)) {
        const cuota = cuotas.get(n);
        exigir(cuota, 'Esa cuota ya no existe. Revisa el contrato.');
        exigir(!cuota.pagoId, `La cuota de ${cuota.etiqueta} ya estaba pagada.`);
        const rPago = doc(col('pagos'));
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

  async function registrarGasto({ fecha, categoria, descripcion, monto }) {
    const valor = Number(monto);
    exigir(esFecha(fecha), 'Elige la fecha del gasto.');
    exigir((descripcion || '').trim(), 'Describe el gasto.');
    exigir(Number.isFinite(valor) && valor > 0, 'El monto debe ser mayor que cero.');
    const r = doc(col('gastos'));
    await runTransaction(db, async tx => {
      // La lectura obliga a tener conexión: sin ella falla en vez de quedar en espera.
      await tx.get(r);
      tx.set(r, {
        fecha, categoria, descripcion: descripcion.trim(), monto: valor, anulado: false, ...creado(),
      });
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

  // La cámara es del puesto, no del cliente: se queda cuando el cliente se mueve.
  async function guardarCamara(numero, camara) {
    const r = refPuesto(numero);
    await runTransaction(db, async tx => {
      await tx.get(r);
      tx.set(r, { numero, camara, ...cambiado() }, { merge: true });
    });
  }

  return {
    ocuparPuesto, editarContrato, moverContrato, terminarContrato,
    registrarPagos, anularPago, registrarGasto, anularGasto, guardarCamara,
  };
}
