import { describe, expect, it } from 'vitest';
import { calcularResumen, correoHtml, hojasExcel } from '../respaldo/resumen';

const LUNES = '2026-03-16';
const marca = dia => ({ type: 'firestore/timestamp/1.0', seconds: Date.parse(`${dia}T17:00:00Z`) / 1000, nanoseconds: 0 });
const contrato = (id, extra) => ({
  id, clienteId: 'ana', vehiculoId: 'ABC123', puesto: 1, estado: 'activo', duracion: 'mes', fechaInicio: '2026-01-10', fechaFin: null,
  precios: [{ desde: '2026-01-10', valor: 70000 }], cuotasPagadas: {}, movimientos: [], entrega: { llaves: 1 }, camaras: ['k1'], ...extra,
});
const pago = (id, extra) => ({ id, clienteId: 'ana', vehiculoId: 'ABC123', puesto: 1, etiqueta: 'Enero 2026', monto: 70000, fecha: '2026-03-10', metodo: 'nequi', anulado: false, creadoEn: marca('2026-03-10'), ...extra });
const datos = (extra = {}) => ({
  puestos: [{ id: '1', numero: 1, contratoId: 'c1' }], clientes: [{ id: 'ana', nombre: 'Ana <Ruiz>', telefono: '300' }],
  vehiculos: [{ id: 'ABC123', tipo: 'auto', color: 'rojo' }], contratos: [contrato('c1', { cuotasPagadas: { 1: 'p1' } })],
  pagos: [], gastos: [], deudas: [], abonos: [], camaras: [{ id: 'k1', nombre: 'Entrada', puestos: [1, 2] }],
  ajustes: [], accesos: [], invitaciones: [], retiros: [], registros: [], ...extra,
});

describe('resumen semanal', () => {
  it('cubre de lunes a domingo y no cuenta lo anulado', () => {
    const r = calcularResumen(datos({ pagos: [
      pago('domingo-anterior', { fecha: '2026-03-08', creadoEn: marca('2026-03-08') }),
      pago('lunes', { fecha: '2026-03-09' }), pago('domingo', { fecha: '2026-03-15' }), pago('hoy', { fecha: LUNES }),
      pago('anulado', { anulado: true, motivoAnulacion: 'Error', anuladoEn: marca('2026-03-12') }),
    ] }), LUNES);
    expect([r.desde, r.hasta]).toEqual(['2026-03-09', '2026-03-15']);
    expect(r.pagos.map(p => p.id)).toEqual(['lunes', 'domingo']);
    expect(r.entro).toBe(140000);
    expect(r.anulados.map(p => p.id)).toEqual(['anulado']);
  });

  it('separa lo vencido de lo que vence en 7 días', () => {
    const r = calcularResumen(datos({ contratos: [
      contrato('debe', { cuotasPagadas: { 1: 'p', 2: 'q' } }),
      contrato('pronto', { fechaInicio: '2026-01-20', cuotasPagadas: { 1: 'p', 2: 'q' } }),
      contrato('lejos', { fechaInicio: '2026-01-28', cuotasPagadas: { 1: 'p', 2: 'q' } }),
      // A estos se les permitió pagar al terminar el mes.
      contrato('debe-final', { pagaAlFinal: true, cuotasPagadas: { 1: 'p' } }),
      contrato('pronto-final', { pagaAlFinal: true, fechaInicio: '2026-02-21' }),
      contrato('lejos-final', { pagaAlFinal: true, fechaInicio: '2026-03-10' }),
    ] }), LUNES);
    expect(r.vencidos.map(c => [c.id, c.saldo.totalVencido])).toEqual([['debe', 70000], ['debe-final', 70000]]);
    expect(r.proximos.map(c => [c.id, c.cuota.vence])).toEqual([['pronto', '2026-03-20'], ['pronto-final', '2026-03-21']]);
  });

  it('cuenta en la semana lo que se pagó por adelantado, sin dejarlo como deuda', () => {
    const d = datos({
      contratos: [contrato('c1', { cuotasPagadas: { 1: 'a', 2: 'b', 3: 'c', 4: 'd' } })],
      pagos: ['a', 'b', 'c', 'd'].map(id => pago(id)),
    });
    const r = calcularResumen(d, LUNES);
    expect(r.entro).toBe(280000);
    expect([r.vencidos, r.proximos]).toEqual([[], []]);
    expect(hojasExcel(d, LUNES)[0][1][1]).toContain('10/05/2026');
  });

  it('muestra lo que se anotó tarde, para que ningún pago quede sin reportar', () => {
    const r = calcularResumen(datos({ pagos: [pago('tarde', { fecha: '2026-03-01' })] }), LUNES);
    expect(r.entro).toBe(0);
    expect(r.tardios.map(p => p.id)).toEqual(['tarde']);
  });

  it('reporta salidas, llaves sin devolver y cámaras por quitar', () => {
    const r = calcularResumen(datos({ puestos: [], contratos: [
      contrato('c1', { estado: 'terminado', fechaFin: '2026-03-11', devolucion: { llaves: 0 } }),
      contrato('se-movio', { puesto: 9 }), contrato('en-su-puesto', { puesto: 2 }),
    ] }), LUNES);
    expect(r.salidas).toHaveLength(1);
    expect(r.porDevolver.map(c => [c.id, c.falta])).toEqual([
      ['c1', 'entregar 1 llave y quitarle el acceso a la cámara Entrada'],
      ['se-movio', 'quitarle el acceso a la cámara Entrada'],
    ]);
  });

  it('el correo no interpreta como HTML lo que se escribió en la app', () => {
    const html = correoHtml(calcularResumen(datos(), LUNES), { enlaceCarpeta: 'x' });
    expect(html).toContain('Ana &#60;Ruiz&#62;');
    expect(html).not.toContain('<Ruiz>');
  });

  it('muestra retiros pedidos, registros por aceptar y el precio que viene', () => {
    const tarifa = { desde: '2026-04-01', auto: { mes: 75000, dia: 1 }, camioneta: { mes: 85000, dia: 1 } };
    const d = datos({
      contratos: [contrato('c1', { precios: [{ desde: '2026-01-10', valor: 70000 }, { desde: '2026-04-01', valor: 75000 }] }), contrato('c2')],
      retiros: [{ id: 'c1', estado: 'pedido', fecha: '2026-03-20' }, { id: 'c2', estado: 'cancelado', fecha: '2026-03-20' }],
      registros: [{ id: 'r1', estado: 'lleno', puesto: 7, pago: 'nequi', datos: { nombre: 'Luz', placa: 'XYZ987' } }, { id: 'r2', estado: 'abierto', puesto: 8 }],
      ajustes: [{ id: 'tarifas', cambios: [tarifa] }],
    });
    const html = correoHtml(calcularResumen(d, LUNES), { enlaceCarpeta: 'x' });
    expect(html).toContain('Puesto 1. Pidió retirarse el 20 de mar');
    expect(html.match(/Pidió retirarse/g)).toHaveLength(1);
    expect(html).toContain('Se registró para el puesto 7. Falta aceptarlo y confirmar su pago (nequi)');
    expect(html).toContain('$75.000 al mes');
    const fila = hojasExcel(d, LUNES)[0][1][1];
    expect(fila).toContain(70000);
    expect(fila).toContain('$75.000 desde el 01/04/2026');
  });

  it('funciona con la base vacía', () => {
    const vacia = Object.fromEntries(Object.keys(datos()).map(k => [k, []]));
    expect(correoHtml(calcularResumen(vacia, LUNES), { enlaceCarpeta: 'x' })).toContain('0 de 20 puestos');
    expect(hojasExcel(vacia, LUNES)[0][1]).toHaveLength(21);
  });
});
