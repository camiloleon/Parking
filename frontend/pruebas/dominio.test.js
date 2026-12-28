import { describe, expect, it } from 'vitest';
import {
  armarPuestos, cuotasDe, fechaLocal, normalizarPlaca, resumenFinanciero, saldoDe, sumarDias, sumarMeses,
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
  it('genera una por mes y marca vencida solo después del vencimiento', () => {
    const c = contrato();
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
    const c = contrato({ duracion: 'dia', fechaInicio: '2026-01-01', precios: [{ desde: '2026-01-01', valor: 10000 }] });
    expect(saldoDe(c, '2026-01-03')).toMatchObject({ total: 30000, totalVencido: 10000 });
  });
});

it('arma los 20 puestos y su estado', () => {
  const datos = {
    puestos: [{ id: '1', numero: 1, contratoId: 'c1' }], contratos: [contrato()],
    clientes: [{ id: 'x', nombre: 'Ana' }], vehiculos: [{ id: 'ABC123', placa: 'ABC123' }],
  };
  const p = armarPuestos(datos, '2026-03-01');
  expect(p).toHaveLength(20);
  expect(p[0]).toMatchObject({ estado: 'mora', cliente: { nombre: 'Ana' } });
  expect(p[1].estado).toBe('libre');
});

it('el resumen ignora anulados y cuenta la deuda de quienes ya se fueron', () => {
  const r = resumenFinanciero({
    contratos: [contrato({ fechaFin: '2026-02-28', estado: 'terminado' })],
    pagos: [{ monto: 50, fecha: '2026-03-02', anulado: false }, { monto: 99, fecha: '2026-03-02', anulado: true }],
    gastos: [{ monto: 20, fecha: '2026-03-01', anulado: false }, { monto: 5, fecha: '2026-03-01', anulado: true }],
  }, '2026-03-05');
  expect(r).toEqual({ recaudado: 50, gastado: 20, neto: 30, cobradoMes: 50, porCobrar: 70000, vencido: 70000 });
});
