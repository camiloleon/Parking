// Arma el resumen semanal con las mismas reglas que usa la app.
import {
  NOMBRE, TOTAL_PUESTOS, armarPuestos, camarasPorQuitar, cambioProgramado, cambiosDeTarifa, estadoDeuda, fechaCorta, fechaLocal, formatoFecha, formatoPesos,
  formatoPlaca, llavesPorDevolver, nombreMes, pagadoHasta, porVencer, precioActual, precioProgramado, resumenFinanciero, resumenMes, retiroPedido, saldoDe, sumarDias,
} from '../src/datos/dominio';

const suma = lista => lista.reduce((s, x) => s + x.monto, 0);
const diaDe = marca => (marca?.seconds ? fechaLocal(new Date(marca.seconds * 1000)) : '');

// Llaves sin devolver y cámaras que el cliente todavía ve y ya no debería.
function loQueFalta(contrato, camaras) {
  const llaves = llavesPorDevolver(contrato);
  const sobran = camarasPorQuitar(contrato, camaras).map(c => c.nombre);
  return [
    llaves > 0 && (llaves === 1 ? 'entregar 1 llave' : `entregar ${llaves} llaves`),
    sobran.length > 0 && `quitarle el acceso a la cámara ${sobran.join(', ')}`,
  ].filter(Boolean).join(' y ');
}

// Los 7 días que terminaron ayer. Un lunes, de lunes a domingo.
export function calcularResumen(datos, hoy = fechaLocal()) {
  const desde = sumarDias(hoy, -7);
  const hasta = sumarDias(hoy, -1);
  const enSemana = f => !!f && f >= desde && f <= hasta;
  const clientes = new Map(datos.clientes.map(c => [c.id, c]));
  const vivos = lista => lista.filter(x => !x.anulado);
  const deLaSemana = lista => vivos(lista).filter(x => enSemana(x.fecha)).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const conNombre = x => ({ ...x, cliente: clientes.get(x.clienteId)?.nombre || 'Sin nombre' });

  const pagos = deLaSemana(datos.pagos).map(conNombre);
  const gastos = deLaSemana(datos.gastos);
  const abonos = deLaSemana(datos.abonos);
  const todos = [
    ...datos.pagos.map(x => ({ ...conNombre(x), clase: 'Pago' })),
    ...datos.gastos.map(x => ({ ...x, clase: 'Gasto' })),
    ...datos.abonos.map(x => ({ ...x, clase: 'Cuota de deuda' })),
  ];
  const contratos = datos.contratos.map(c => ({ ...conNombre(c), saldo: saldoDe(c, hoy) }));
  const vencidos = contratos.filter(c => c.saldo.vencidas.length)
    .sort((a, b) => a.saldo.vencidas[0].vence.localeCompare(b.saldo.vencidas[0].vence));
  const proximos = contratos
    .flatMap(c => porVencer(c.saldo, hoy, 7).map(cuota => ({ ...c, cuota })))
    .sort((a, b) => a.cuota.vence.localeCompare(b.cuota.vence));

  return {
    hoy, desde, hasta, pagos, gastos, abonos, vencidos, proximos,
    entro: suma(pagos), gastado: suma(gastos), abonado: suma(abonos),
    ocupados: armarPuestos(datos, hoy).filter(p => p.contrato).length,
    finanzas: resumenFinanciero(datos, hoy),
    mes: { nombre: nombreMes(hasta.slice(0, 7)), ...resumenMes(datos, hasta.slice(0, 7)) },
    // Movimientos con fecha anterior que se anotaron tarde: no salieron en ningún resumen.
    tardios: vivos(todos).filter(x => x.fecha < desde && enSemana(diaDe(x.creadoEn))),
    anulados: todos.filter(x => x.anulado && enSemana(diaDe(x.anuladoEn))),
    entradas: contratos.filter(c => enSemana(c.fechaInicio)),
    salidas: contratos.filter(c => c.estado === 'terminado' && enSemana(c.fechaFin)),
    porDevolver: contratos.map(c => ({ ...c, falta: loQueFalta(c, datos.camaras) })).filter(c => c.falta),
    retiros: contratos.map(c => ({ ...c, retiro: retiroPedido(c, datos.retiros) })).filter(c => c.retiro)
      .sort((a, b) => a.retiro.fecha.localeCompare(b.retiro.fecha)),
    // Clientes que se registraron desde el enlace y esperan que los acepten.
    porAceptar: datos.registros.filter(x => x.estado === 'lleno'),
    cambioDePrecio: cambioProgramado(cambiosDeTarifa(datos), hoy),
    deudas: datos.deudas.map(d => ({ ...d, ...estadoDeuda(d, datos.abonos, hoy) })),
  };
}

const escapar = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// Correo en HTML con estilos en línea: es lo que respetan Gmail y los celulares.
// `enlaceCarpeta` va solo en el correo de quien recibe la copia completa.
export function correoHtml(r, { avisos = [], enlaceCarpeta = '' } = {}) {
  const corta = f => fechaCorta(f, r.hoy);
  const fila = (izquierda, detalle, valor, color = '#1d2433') => `<tr>
<td style="padding:8px 8px 8px 0;border-bottom:1px solid #e3e6ec">${escapar(izquierda)}${detalle ? `<br><span style="color:#5b6475;font-size:14px">${escapar(detalle)}</span>` : ''}</td>
<td style="padding:8px 0;border-bottom:1px solid #e3e6ec;text-align:right;white-space:nowrap;font-weight:bold;color:${color}">${escapar(valor)}</td></tr>`;
  const seccion = (titulo, filas, vacio) => (filas.length || vacio
    ? `<h2 style="font-size:18px;margin:28px 0 4px">${escapar(titulo)}</h2>${filas.length
      ? `<table style="width:100%;border-collapse:collapse;font-size:16px">${filas.join('')}</table>`
      : `<p style="margin:4px 0;color:#5b6475">${escapar(vacio)}</p>`}` : '');
  const quien = c => `${c.cliente}, ${formatoPlaca(c.vehiculoId)}`;
  const lugar = c => (c.estado === 'activo' ? `Puesto ${c.puesto}` : 'Ya salió');
  const movimiento = x => [`${x.clase}: ${x.cliente || x.descripcion || x.nombre}`, x.etiqueta];
  const queda = r.entro - r.gastado - r.abonado;
  const rojo = '#b3261e';

  return `<div style="font-family:Arial,sans-serif;color:#1d2433;max-width:600px;margin:0 auto;line-height:1.4">
<h1 style="font-size:22px;margin:0">${escapar(NOMBRE)}</h1>
<p style="margin:2px 0 16px;color:#5b6475">Semana del ${escapar(corta(r.desde))} al ${escapar(corta(r.hasta))}</p>
${avisos.map(a => `<p style="background:#fdecea;color:${rojo};padding:12px;font-weight:bold">${escapar(a)}</p>`).join('')}
<p style="font-size:18px;margin:0">Entraron <b>${formatoPesos(r.entro)}</b>. ${r.finanzas.vencido > 0
    ? `Hay <b style="color:${rojo}">${formatoPesos(r.finanzas.vencido)}</b> vencidos sin pagar.` : 'Nadie tiene pagos vencidos.'} ${r.ocupados} de ${TOTAL_PUESTOS} puestos están ocupados.</p>
${seccion('Por resolver en la app', [
    ...r.porAceptar.map(x => fila(`${x.datos.nombre}, ${formatoPlaca(x.datos.placa)}`, `Se registró para el puesto ${x.puesto}. Falta aceptarlo${x.pago ? ` y confirmar su pago (${x.pago})` : ''}`, '')),
    ...r.retiros.map(c => fila(quien(c), `Puesto ${c.puesto}. Pidió retirarse el ${corta(c.retiro.fecha)}`, '')),
  ])}
${r.cambioDePrecio ? seccion(`Precio base desde el ${corta(r.cambioDePrecio.desde)}`, [
    fila('Automóvil', '', `${formatoPesos(r.cambioDePrecio.auto.mes)} al mes`), fila('Camioneta', '', `${formatoPesos(r.cambioDePrecio.camioneta.mes)} al mes`),
  ]) : ''}
${seccion('Pagos vencidos', r.vencidos.map(c => fila(quien(c), `${lugar(c)}, venció el ${corta(c.saldo.vencidas[0].vence)}`, formatoPesos(c.saldo.totalVencido), rojo)))}
${seccion('Vencen en los próximos 7 días', r.proximos.map(c => fila(quien(c), `${lugar(c)}, vence el ${corta(c.cuota.vence)}`, formatoPesos(c.cuota.monto))), 'Ninguno.')}
${seccion('Pagos recibidos', r.pagos.map(p => fila(`${p.cliente}, ${formatoPlaca(p.vehiculoId)}`, `${p.etiqueta}, ${p.metodo}, ${corta(p.fecha)}`, formatoPesos(p.monto))), 'No se anotaron pagos esta semana.')}
${seccion('Gastos', r.gastos.map(g => fila(g.descripcion, corta(g.fecha), formatoPesos(g.monto))), 'No se anotaron gastos esta semana.')}
${seccion('Cuentas', [
    fila('Entró', '', formatoPesos(r.entro)), fila('Gastos', '', formatoPesos(r.gastado)),
    ...(r.deudas.length || r.abonado ? [fila('Pago de deuda', '', formatoPesos(r.abonado))] : []),
    fila(queda < 0 ? 'Faltó en la semana' : 'Quedó en la semana', '', formatoPesos(Math.abs(queda)), queda < 0 ? rojo : undefined),
    fila(`${r.mes.queda < 0 ? 'Faltó' : 'Quedó'} en ${r.mes.nombre.toLowerCase()}`, '', formatoPesos(Math.abs(r.mes.queda)), r.mes.queda < 0 ? rojo : undefined),
  ])}
${seccion('Deuda', r.deudas.map(d => fila(d.nombre, d.falta ? `${d.cubiertas} de ${d.cuotas} cuotas pagadas. Próxima: ${corta(d.proxima)}${d.atrasada ? ', atrasada' : ''}` : 'Pagada', d.falta ? `Faltan ${formatoPesos(d.falta)}` : '', d.atrasada ? rojo : undefined)))}
${seccion('Entraron', r.entradas.map(c => fila(quien(c), `Puesto ${c.puesto}, desde el ${corta(c.fechaInicio)}`, '')))}
${seccion('Salieron', r.salidas.map(c => fila(quien(c), `Puesto ${c.puesto}, el ${corta(c.fechaFin)}`, c.saldo.total ? `Debe ${formatoPesos(c.saldo.total)}` : '', rojo)))}
${seccion('Llaves y cámaras pendientes', r.porDevolver.map(c => fila(quien(c), `${lugar(c)}. Falta ${c.falta}`, '')))}
${seccion('Anotados tarde, con fecha de semanas anteriores', r.tardios.map(x => fila(movimiento(x)[0], [x.etiqueta, corta(x.fecha)].filter(Boolean).join(', '), formatoPesos(x.monto))))}
${seccion('Anulados esta semana', r.anulados.map(x => fila(movimiento(x)[0], `Motivo: ${x.motivoAnulacion}`, formatoPesos(x.monto))))}
<h2 style="font-size:18px;margin:28px 0 4px">Copia de seguridad</h2>
<p style="margin:4px 0">${enlaceCarpeta
    ? `La copia de hoy quedó guardada en <a href="${escapar(enlaceCarpeta)}">Google Drive</a>. Si la aplicación se cae, abre el archivo de Excel: tiene quién está en cada puesto, su teléfono y cuánto debe. Los archivos tienen datos personales, no los reenvíes.`
    : 'La copia de hoy quedó guardada en el Google Drive del administrador.'}</p>
</div>`;
}

// Hojas del Excel de emergencia: se entiende sin la aplicación.
export function hojasExcel(datos, hoy = fechaLocal()) {
  const clientes = new Map(datos.clientes.map(c => [c.id, c]));
  const vehiculos = new Map(datos.vehiculos.map(v => [v.id, v]));
  const persona = id => { const c = clientes.get(id) || {}; return [c.nombre || '', c.cedula || '', c.telefono || '']; };
  const estado = x => (x.anulado ? `Anulado: ${x.motivoAnulacion}` : '');
  const porFecha = lista => [...lista].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const contrato = c => {
    const v = vehiculos.get(c.vehiculoId) || {};
    const s = saldoDe(c, hoy);
    return [...persona(c.clienteId), formatoPlaca(c.vehiculoId), v.tipo || '', v.color || '', formatoFecha(c.fechaInicio),
      c.duracion === 'mes' ? 'Mensual' : 'Diario', precioActual(c, hoy), s.total, s.totalVencido, formatoFecha(s.pendientes[0]?.vence), formatoFecha(pagadoHasta(c, hoy))];
  };
  const subida = c => { const p = precioProgramado(c, hoy); return p ? `${formatoPesos(p.valor)} desde el ${formatoFecha(p.desde)}` : ''; };
  const TITULOS = ['Cliente', 'Cédula', 'Teléfono', 'Placa', 'Tipo', 'Vehículo', 'Desde', 'Cobro', 'Valor', 'Debe', 'Vencido', 'Vence el', 'Pagado hasta'];
  return [
    ['Puestos', [['Puesto', ...TITULOS, 'Precio que viene', 'Llaves entregadas', 'Cámaras que ve'],
      ...armarPuestos(datos, hoy).map(p => (p.contrato
        ? [p.numero, ...contrato(p.contrato), subida(p.contrato), p.contrato.entrega?.llaves || 0, datos.camaras.filter(c => p.contrato.camaras?.includes(c.id)).map(c => c.nombre).join(', ')]
        : [p.numero, 'Libre']))]],
    ['Ya salieron', [['Puesto', ...TITULOS, 'Salió el', 'Falta'],
      ...datos.contratos.filter(c => c.estado === 'terminado').sort((a, b) => b.fechaFin.localeCompare(a.fechaFin))
        .map(c => [c.puesto, ...contrato(c), formatoFecha(c.fechaFin), loQueFalta(c, datos.camaras)])]],
    ['Pagos', [['Fecha', 'Cliente', 'Cédula', 'Teléfono', 'Placa', 'Puesto', 'Cuota', 'Valor', 'Medio', 'Anulado'],
      ...porFecha(datos.pagos).map(p => [formatoFecha(p.fecha), ...persona(p.clienteId), formatoPlaca(p.vehiculoId), p.puesto, p.etiqueta, p.monto, p.metodo, estado(p)])]],
    ['Gastos', [['Fecha', 'Categoría', 'Descripción', 'Valor', 'Anulado'],
      ...porFecha(datos.gastos).map(g => [formatoFecha(g.fecha), g.categoria, g.descripcion, g.monto, estado(g)])]],
    ['Deudas', [['A quién', 'Valor de la cuota', 'Cuotas', 'Primera cuota', 'Pagado', 'Falta'],
      ...datos.deudas.map(d => { const e = estadoDeuda(d, datos.abonos, hoy); return [d.nombre, d.cuota, d.cuotas, formatoFecha(d.primeraFecha), e.pagado, e.falta]; })]],
    ['Pagos de deudas', [['Fecha', 'A quién', 'Valor', 'Medio', 'Anulado'],
      ...porFecha(datos.abonos).map(a => [formatoFecha(a.fecha), a.nombre, a.monto, a.metodo, estado(a)])]],
  ];
}
