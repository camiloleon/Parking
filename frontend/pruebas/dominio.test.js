import { describe, expect, it } from 'vitest';
import {
  armarPuestos, avisoDeInicio, buscar, camarasPorQuitar, cuotasDe, deudaAnterior, enlaceWhatsApp, estadoDeuda, fechaLocal, formatoPlaca, normalizarPlaca,
  llavesPorDevolver, mensajeDeCobro, porVencer, preciosAlEditar, rangoPuestos, resumenFinanciero, resumenMes, textoPuestos, saldoDe, sumarDias, sumarMeses, mensajeDeRetiro, retiroPedido, saldoAlSalir,
  planDePrecios, precioActual, precioProgramado, preciosConCambio, preciosIniciales, primeraCuotaDesde, sinProgramado, tarifaEn,
  adelantoSinUsar, pagadoHasta, proximasCuotas,
} from '../src/datos/dominio';

const contrato = (extra = {}) => ({
  id: 'c1', clienteId: 'x', vehiculoId: 'ABC123', puesto: 1, estado: 'activo', duracion: 'mes',
  fechaInicio: '2026-01-31', fechaFin: null, precios: [{ desde: '2026-01-31', valor: 70000 }],
  cuotasPagadas: {}, movimientos: [], ...extra,
});

describe('fechas', () => {
  it('no desborda al final del mes', () => {
    expect(sumarMeses('2026-01-31', 1)).toBe('2026-02-28');
    expect(sumarMeses('2026-01-31', 2)).toBe('2026-03-31');
    expect(sumarMeses('2026-12-15', 1)).toBe('2027-01-15');
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('usa el día local, no el de UTC', () => {
    expect(fechaLocal(new Date(2026, 4, 3, 23, 30))).toBe('2026-05-03');
  });
});

it('normaliza la placa', () => expect(normalizarPlaca(' abc-123 ')).toBe('ABC123'));

describe('cuotas', () => {
  it('se paga por adelantado: vence el día en que empieza el mes', () => {
    const c = contrato();
    expect(cuotasDe(c, '2026-02-28').map(q => [q.vence, q.fin, q.vencida])).toEqual([['2026-01-31', '2026-02-28', true], ['2026-02-28', '2026-03-31', false]]);
    expect(cuotasDe(c, '2026-03-01').map(q => q.vencida)).toEqual([true, true]);
  });
  it('a quien se le permitió pagar al terminar, le vence cuando acaba el mes', () => {
    const c = contrato({ pagaAlFinal: true });
    expect(cuotasDe(c, '2026-02-28').map(q => q.vencida)).toEqual([false, false]);
    expect(cuotasDe(c, '2026-03-01').map(q => q.vencida)).toEqual([true, false]);
  });
  it('un cambio de precio no altera las cuotas anteriores', () => {
    const c = contrato({ precios: [{ desde: '2026-01-31', valor: 70000 }, { desde: '2026-03-10', valor: 90000 }] });
    expect(cuotasDe(c, '2026-04-30').map(q => q.monto)).toEqual([70000, 70000, 90000, 90000]);
  });
  it('deja de cobrar al terminar, y conserva la deuda', () => {
    const c = contrato({ fechaFin: '2026-02-28', estado: 'terminado' });
    expect(saldoDe(c, '2026-12-01').total).toBe(70000);
  });
  it('los contratos por día cobran cada día', () => {
    const c = contrato({ pagaAlFinal: true, duracion: 'dia', fechaInicio: '2026-01-01', precios: [{ desde: '2026-01-01', valor: 10000 }] });
    expect(saldoDe(c, '2026-01-03')).toMatchObject({ total: 30000, totalVencido: 10000 });
  });
});

it('arma los 20 puestos y su estado', () => {
  const datos = {
    puestos: [{ id: '1', numero: 1, contratoId: 'c1' }], contratos: [contrato()],
    clientes: [{ id: 'x', nombre: 'Ana' }], vehiculos: [{ id: 'ABC123', placa: 'ABC123' }], camaras: [{ id: 'k', puestos: [1, 2] }],
  };
  const p = armarPuestos(datos, '2026-03-01');
  expect(p).toHaveLength(20);
  expect(p[0]).toMatchObject({ estado: 'mora', cliente: { nombre: 'Ana' } });
  expect(p[1]).toMatchObject({ estado: 'libre', camaras: [{ id: 'k' }] });
  expect(p[2].camaras).toEqual([]);
});

it('el resumen ignora anulados y cuenta la deuda de quienes ya se fueron', () => {
  const r = resumenFinanciero({
    contratos: [contrato({ fechaFin: '2026-02-28', estado: 'terminado' })],
    pagos: [{ monto: 50, fecha: '2026-03-02', anulado: false }, { monto: 99, fecha: '2026-03-02', anulado: true }],
    gastos: [{ monto: 20, fecha: '2026-03-01', anulado: false }, { monto: 5, fecha: '2026-03-01', anulado: true }],
  }, '2026-03-05');
  expect(r).toEqual({ recaudado: 50, gastado: 20, neto: 30, cobradoMes: 50, porCobrar: 70000, vencido: 70000 });
});

it('avisa solo las cuotas que vencen en los próximos días', () => {
  const f = contrato({ pagaAlFinal: true });
  const s = saldoDe(f, '2026-02-25');
  expect(porVencer(s, '2026-02-25').map(c => c.vence)).toEqual(['2026-02-28']);
  expect(porVencer(saldoDe(f, '2026-02-10'), '2026-02-10')).toEqual([]);
  // Por adelantado, la cuota que viene se avisa antes de que empiece, sin contarla como deuda.
  const a = saldoDe(contrato({ cuotasPagadas: { 1: 'p' } }), '2026-02-25');
  expect(a.total).toBe(0);
  expect(porVencer(a, '2026-02-25').map(c => c.vence)).toEqual(['2026-02-28']);
  expect(porVencer(saldoDe(contrato({ cuotasPagadas: { 1: 'p', 2: 'q' } }), '2026-02-25'), '2026-02-25')).toEqual([]);
  expect(porVencer(saldoDe(contrato({ estado: 'terminado', fechaFin: '2026-02-20', cuotasPagadas: { 1: 'p' } }), '2026-02-25'), '2026-02-25')).toEqual([]);
});

it('cuenta las llaves sin devolver solo después de la salida', () => {
  const entrega = { llaves: 2 };
  expect(llavesPorDevolver(contrato({ entrega }))).toBe(0);
  expect(llavesPorDevolver(contrato({ entrega, estado: 'terminado', devolucion: { llaves: 1 } }))).toBe(1);
  expect(llavesPorDevolver(contrato({ estado: 'terminado' }))).toBe(0);
});

it('una cámara que ve varios puestos solo sobra si no ve el puesto actual o el cliente salió', () => {
  const camaras = [{ id: 'a', puestos: [1, 2, 3] }, { id: 'b', puestos: [4] }];
  const ids = extra => camarasPorQuitar(contrato({ camaras: ['a'], ...extra }), camaras).map(c => c.id);
  expect(ids({ puesto: 1 })).toEqual([]);
  expect(ids({ puesto: 3 })).toEqual([]);
  expect(ids({ puesto: 4 })).toEqual(['a']);
  expect(ids({ puesto: 1, estado: 'terminado' })).toEqual(['a']);
  expect(ids({ puesto: 4, camaras: undefined })).toEqual([]);
});

it('resume los puestos en tramos', () => {
  expect(rangoPuestos([5, 1, 2, 3])).toBe('1 a 3 y 5');
  expect(rangoPuestos([1, 2])).toBe('1 y 2');
  expect(rangoPuestos([1, 3, 10, 11, 12])).toBe('1, 3 y 10 a 12');
  expect(textoPuestos([7])).toBe('el puesto 7');
});

describe('deuda', () => {
  const deuda = { id: 'd', cuota: 100, cuotas: 10, pagadasAntes: 2, primeraFecha: '2026-01-15' };
  const abono = extra => ({ deudaId: 'd', monto: 100, anulado: false, ...extra });
  it('suma lo pagado antes y los abonos vigentes', () => {
    const e = estadoDeuda(deuda, [abono(), abono({ anulado: true }), abono({ deudaId: 'otra' })], '2026-04-10');
    expect(e).toMatchObject({ total: 1000, pagado: 300, falta: 700, cubiertas: 3, proxima: '2026-04-15', valorProxima: 100, ultima: '2026-10-15', atrasada: false });
  });
  it('un abono parcial deja pendiente el resto de la cuota', () => {
    expect(estadoDeuda(deuda, [abono({ monto: 40 })], '2026-03-20')).toMatchObject({ cubiertas: 2, valorProxima: 60, atrasada: true });
  });
  it('pagada por completo no tiene próxima cuota', () => {
    expect(estadoDeuda(deuda, [abono({ monto: 800 })], '2027-01-01')).toMatchObject({ falta: 0, proxima: null, valorProxima: 0, atrasada: false });
  });
});

it('el resumen del mes descuenta gastos y abonos', () => {
  const x = (fecha, monto, anulado = false) => ({ fecha, monto, anulado });
  const r = resumenMes({ pagos: [x('2026-03-02', 100), x('2026-02-28', 7)], gastos: [x('2026-03-05', 30), x('2026-03-06', 9, true)], abonos: [x('2026-03-01', 50)] }, '2026-03');
  expect(r).toMatchObject({ entro: 100, gastado: 30, abonado: 50, queda: 20 });
  expect(r.movimientos.map(m => m.clase)).toEqual(['gasto', 'gasto', 'pago', 'abono']);
});

describe('buscar', () => {
  const datos = {
    clientes: [{ id: 'x', nombre: 'Ana Muñoz', telefono: '300 123 4567', cedula: '1020333' }, { id: 'y', nombre: 'Luis' }],
    vehiculos: [],
    contratos: [contrato({ id: 'viejo', estado: 'terminado', fechaFin: '2026-02-01', puesto: 4 }),
      contrato({ id: 'c1' }), contrato({ id: 'c2', clienteId: 'y', vehiculoId: 'XYZ987', puesto: 12 })],
  };
  const ids = t => buscar(datos, t).map(r => r.contrato.id);
  it('por nombre sin tildes, placa, teléfono y puesto', () => {
    expect(ids('munoz')).toEqual(['c1', 'viejo']);
    expect(ids('xyz-98')).toEqual(['c2']);
    expect(ids('3001234')).toEqual(['c1', 'viejo']);
    expect(ids('12')).toEqual(['c1', 'c2', 'viejo']);
    expect(ids('puesto 12')).toEqual(['c2']);
    expect(ids('4')).toEqual([]);
    expect(ids('  ')).toEqual([]);
  });
});

it('da formato a la placa y al enlace de WhatsApp', () => {
  expect(formatoPlaca('ABC123')).toBe('ABC 123');
  expect(enlaceWhatsApp('300 123 4567', 'Hola, ¿qué tal?')).toBe('https://wa.me/573001234567?text=Hola%2C%20%C2%BFqu%C3%A9%20tal%3F');
  expect(enlaceWhatsApp('300', 'x')).toBeNull();
});

it('irse el día del corte no cobra el mes que no usó', () => {
  const c = contrato({ fechaInicio: '2026-01-10', precios: [{ desde: '2026-01-10', valor: 70000 }] });
  expect(saldoDe({ ...c, fechaFin: '2026-02-10' }, '2026-02-10').total).toBe(70000);
});

describe('recordatorio de cobro', () => {
  const c = contrato({ fechaInicio: '2026-01-10', precios: [{ desde: '2026-01-10', valor: 70000 }], cuotasPagadas: { 1: 'p' }, pagaAlFinal: true });
  const texto = (hoy, pago) => mensajeDeCobro({ cliente: { nombre: 'Ana' }, contrato: c, saldo: saldoDe(c, hoy) }, pago, hoy);
  it('pide solo lo vencido y dice dónde pagar', () => {
    expect(texto('2026-03-12', 'Nequi 300.')).toBe('Hola Ana, te escribo de Parking San Joseph. Tienes pendiente $70.000 del puesto 1, placa ABC 123: febrero 2026 (venció el 10 de mar). Puedes pagar así: Nequi 300. Gracias.');
  });
  it('si nada ha vencido, solo recuerda la fecha', () => {
    expect(texto('2026-02-11')).toContain('Te recuerdo que la cuota de febrero 2026 del puesto 1, placa ABC 123, por $70.000, vence el 10 de mar.');
  });
  it('a quien paga por adelantado le recuerda la cuota que está por empezar', () => {
    const x = { ...c, pagaAlFinal: false };
    const recordar = hoy => mensajeDeCobro({ cliente: { nombre: 'Ana' }, contrato: x, saldo: saldoDe(x, hoy) }, '', hoy);
    expect(recordar('2026-02-08')).toContain('Te recuerdo que la cuota de febrero 2026 del puesto 1, placa ABC 123, por $70.000, vence el 10 de feb.');
    expect(recordar('2026-02-01')).toBe('Hola Ana, te escribo de Parking San Joseph.');
  });
});

it('cambiar la fecha de inicio conserva los precios que siguen vigentes', () => {
  const c = { fechaInicio: '2026-01-10', duracion: 'mes', precios: [{ desde: '2026-01-10', valor: 70000 }, { desde: '2026-03-01', valor: 80000 }] };
  const f = { fechaInicio: '2026-01-15', tipo: 'auto', duracion: 'mes', precio: 80000 };
  expect(preciosAlEditar(c, f, '2026-03-10')).toEqual([{ desde: '2026-01-15', valor: 70000 }, { desde: '2026-03-01', valor: 80000 }]);
  expect(preciosAlEditar(c, { ...f, duracion: 'dia', precio: 10000 }, '2026-03-10')).toEqual([{ desde: '2026-01-15', valor: 10000 }]);
});

it('avisa de un inicio lejano', () => {
  const f = { duracion: 'mes', precio: 70000 };
  expect(avisoDeInicio({ ...f, fechaInicio: '2026-02-20' }, '2026-03-15')).toBeNull();
  expect(avisoDeInicio({ ...f, fechaInicio: '2025-03-15' }, '2026-03-14')).toBe('Con esa fecha quedan 12 cuotas por cobrar, $840.000 en total.');
  expect(avisoDeInicio({ ...f, fechaInicio: '2026-12-15' }, '2026-03-15')).toContain('Empieza dentro de 275 días');
  expect(avisoDeInicio({ ...f, fechaInicio: '0002-01-01' }, '2026-03-15')).toBeNull();
});

it('la deuda de un contrato terminado sigue a la persona, no a quien compre el carro', () => {
  const viejo = contrato({ estado: 'terminado', fechaFin: '2026-02-28' });
  const datos = { clientes: [{ id: 'x', nombre: 'Ana Ruiz' }], contratos: [viejo] };
  expect(deudaAnterior(datos, { clienteId: 'x' }, '2026-05-01')).toBe(70000);
  expect(deudaAnterior(datos, { clienteId: 'y', vehiculoId: 'ABC123', nombre: 'ana ruíz' }, '2026-05-01')).toBe(70000);
  expect(deudaAnterior(datos, { clienteId: 'y', vehiculoId: 'ABC123', nombre: 'Luis' }, '2026-05-01')).toBe(0);
});

describe('retiro pedido por el cliente', () => {
  const contrato = { id: 'c1', estado: 'activo', puesto: 4, vehiculoId: 'ABC123', fechaInicio: '2026-01-10', fechaFin: null, duracion: 'mes', precios: [{ desde: '2026-01-10', valor: 70000 }], cuotasPagadas: { 1: 'p1', 2: 'p2' }, entrega: { llaves: 1 } };

  it('lo que deberá incluye las cuotas que empiecen antes del día de salida', () => {
    expect(saldoAlSalir(contrato, '2026-03-20', '2026-03-15').total).toBe(70000);
    expect(saldoAlSalir(contrato, '2026-04-10', '2026-03-15').total).toBe(70000);
    expect(saldoAlSalir(contrato, '2026-04-11', '2026-03-15').total).toBe(140000);
  });

  it('deja de estar pendiente si se cancela o si el contrato termina', () => {
    const pedido = { id: 'c1', estado: 'pedido', fecha: '2026-03-20' };
    expect(retiroPedido(contrato, [pedido])).toBe(pedido);
    expect(retiroPedido(contrato, [{ ...pedido, estado: 'cancelado' }])).toBe(null);
    expect(retiroPedido({ ...contrato, estado: 'terminado' }, [pedido])).toBe(null);
  });

  it('el aviso por WhatsApp pregunta por la llave', () => {
    expect(mensajeDeRetiro({ nombre: 'Ana', contrato, fecha: '2026-03-20' }, '2026-03-15')).toBe('Hola, soy Ana. Voy a entregar el puesto 4, placa ABC 123, el 20 de mar. ¿A quién le entrego la llave?');
  });
});

describe('cambio general de precios', () => {
  const T = (auto, camioneta, desde) => ({ desde, auto: { mes: auto, dia: 10000 }, camioneta: { mes: camioneta, dia: 12000 } });
  const enero = T(80000, 95000, '2027-01-01');
  const viejo = { fechaInicio: '2026-11-12', duracion: 'mes', precios: [{ desde: '2026-11-12', valor: 70000 }] };
  const futuro = { fechaInicio: '2027-01-05', duracion: 'mes', precios: [{ desde: '2027-01-05', valor: 70000 }] };

  it('la cuota en curso conserva su precio y la siguiente ya sube', () => {
    const c = { ...viejo, precios: preciosConCambio(viejo, 80000, '2027-01-01') };
    expect(cuotasDe(c, '2027-01-20').map(q => q.monto)).toEqual([70000, 70000, 80000]);
    expect(primeraCuotaDesde(c, '2027-01-01')).toBe('2027-01-12');
    expect([precioActual(c, '2026-12-31'), precioActual(c, '2027-01-01')]).toEqual([70000, 80000]);
    expect(precioProgramado(c, '2026-12-31')).toEqual({ desde: '2027-01-01', valor: 80000 });
    expect(sinProgramado(c.precios, enero)).toEqual(viejo.precios);
  });

  it('un contrato que empieza después del cambio paga el nuevo desde su inicio, y se puede cancelar', () => {
    const c = { ...futuro, precios: preciosConCambio(futuro, 80000, '2027-01-01') };
    expect(cuotasDe(c, '2027-01-05')[0].monto).toBe(80000);
    expect(precioActual(c, '2026-12-31')).toBe(80000);
    expect(sinProgramado(c.precios, enero)).toEqual(futuro.precios);
  });

  it('un cliente nuevo paga la tarifa de su fecha y le aplica el cambio que viene', () => {
    const f = { tipo: 'auto', duracion: 'mes', fechaInicio: '2026-12-20', precio: 70000 };
    expect(tarifaEn([enero], '2026-12-31').auto.mes).toBe(70000);
    expect(tarifaEn([enero], '2027-01-01').auto.mes).toBe(80000);
    expect(preciosIniciales(f, [enero])).toEqual([{ desde: '2026-12-20', valor: 70000 }, { desde: '2027-01-01', valor: 80000 }]);
    expect(preciosIniciales({ ...f, precio: 60000 }, [enero])).toHaveLength(1);
    expect(preciosIniciales({ ...f, fechaInicio: '2027-01-02', precio: 80000 }, [enero])).toHaveLength(1);
  });

  it('editar otros datos conserva el cambio programado; un precio particular queda fijo', () => {
    const c = { ...viejo, precios: preciosConCambio(viejo, 80000, '2027-01-01') };
    const f = { fechaInicio: c.fechaInicio, tipo: 'auto', duracion: 'mes', precio: 70000 };
    expect(preciosAlEditar(c, f, '2026-12-20', [enero])).toEqual(c.precios);
    expect(preciosAlEditar(c, { ...f, precio: 65000 }, '2026-12-20', [enero])).toEqual([viejo.precios[0], { desde: '2026-12-20', valor: 65000 }]);
    const particular = { ...viejo, precios: [{ desde: viejo.fechaInicio, valor: 60000 }] };
    expect(preciosAlEditar(particular, f, '2026-12-20', [enero]).slice(1)).toEqual([{ desde: '2026-12-20', valor: 70000 }, { desde: '2027-01-01', valor: 80000 }]);
  });

  it('el plan sube la tarifa normal y respeta los precios particulares', () => {
    const activo = (id, puesto, vehiculoId, valor) => ({ ...viejo, id, puesto, vehiculoId, clienteId: id, estado: 'activo', precios: [{ desde: viejo.fechaInicio, valor }] });
    const datos = {
      ajustes: [], clientes: [], vehiculos: [{ id: 'A', tipo: 'auto' }, { id: 'B', tipo: 'camioneta' }, { id: 'C', tipo: 'auto' }],
      contratos: [activo('c', 3, 'C', 60000), activo('a', 1, 'A', 70000), activo('b', 2, 'B', 80000), { ...activo('d', 4, 'A', 70000), estado: 'terminado' }],
    };
    const plan = elegidos => planDePrecios(datos, enero, '2027-01-01', elegidos, '2026-12-31').map(p => [p.contrato.id, p.nuevo, p.particular]);
    expect(plan()).toEqual([['a', 80000, false], ['b', 95000, false], ['c', 60000, true]]);
    expect(plan({ c: 65000 })[2][1]).toBe(65000);
    // Dejar un carro en 70.000 se recuerda al corregir el cambio programado.
    datos.ajustes = [{ id: 'tarifas', cambios: [enero] }];
    datos.contratos[2].precios = preciosConCambio(datos.contratos[2], 95000, enero.desde);
    expect(plan()).toEqual([['a', 70000, false], ['b', 95000, false], ['c', 60000, true]]);
  });
});

describe('pago por adelantado', () => {
  const HOY = '2026-03-15';
  const c = (extra = {}) => contrato({ fechaInicio: '2026-01-10', precios: [{ desde: '2026-01-10', valor: 70000 }, { desde: '2026-05-01', valor: 80000 }], ...extra });

  it('ofrece las cuotas que siguen, con el precio que regirá en cada una', () => {
    expect(proximasCuotas(c(), 3, HOY).map(q => [q.n, q.etiqueta, q.monto])).toEqual([[4, 'Abril 2026', 70000], [5, 'Mayo 2026', 80000], [6, 'Junio 2026', 80000]]);
  });
  it('se salta las que ya están pagadas y llena primero los huecos', () => {
    expect(proximasCuotas(c({ cuotasPagadas: { 4: 'p', 6: 'q' } }), 2, HOY).map(q => q.n)).toEqual([5, 7]);
  });
  it('un contrato que todavía no empieza se puede pagar desde su primera cuota', () => {
    expect(proximasCuotas(c({ fechaInicio: '2026-04-10' }), 1, HOY)[0]).toMatchObject({ n: 1, inicio: '2026-04-10' });
  });
  it('no ofrece nada a quien ya salió', () => {
    expect(proximasCuotas(c({ estado: 'terminado', fechaFin: '2026-03-01' }), 2, HOY)).toEqual([]);
  });
  it('dice hasta cuándo está pagado sin contar lo que está después de un hueco', () => {
    expect(pagadoHasta(c({ cuotasPagadas: { 1: 'a', 2: 'b', 3: 'c', 4: 'd' } }), HOY)).toBe('2026-05-10');
    expect(pagadoHasta(c({ cuotasPagadas: { 1: 'a', 2: 'b', 3: 'c', 5: 'd' } }), HOY)).toBe('2026-04-10');
    expect(pagadoHasta(c({ fechaInicio: '2026-04-10' }), HOY)).toBeNull();
  });
  it('al salir, dice qué pagó y no alcanza a usar', () => {
    const pagos = [['c', 70000], ['d', 65000]].map(([id, monto]) => ({ id, monto }));
    const x = c({ cuotasPagadas: { 1: 'a', 2: 'b', 3: 'c', 4: 'd' } });
    expect(adelantoSinUsar(x, pagos, HOY)).toBe(65000);
    expect(adelantoSinUsar(x, pagos, '2026-04-11')).toBe(0);
  });
  it('un precio nuevo empieza en la primera cuota que no esté pagada', () => {
    expect(primeraCuotaDesde(c({ cuotasPagadas: { 4: 'p' } }), '2026-04-01')).toBe('2026-05-10');
    expect(primeraCuotaDesde({ fechaInicio: '2026-04-01', duracion: 'dia', cuotasPagadas: { 3: 'p' } }, '2026-04-03')).toBe('2026-04-04');
  });
});
