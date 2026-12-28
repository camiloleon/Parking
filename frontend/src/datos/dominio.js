// Reglas del negocio, sin Firebase ni React. Todo se calcula a partir de los
// contratos y los pagos; nada de esto se guarda dos veces.

export const TOTAL_PUESTOS = 20;

export const TARIFAS = {
  auto:      { mes: 70000, dia: 10000 },
  camioneta: { mes: 80000, dia: 12000 },
};

export const METODOS_PAGO = ['efectivo', 'transferencia', 'nequi', 'daviplata', 'otro'];

// ─── Fechas (texto AAAA-MM-DD, en la hora local del dispositivo) ─────────────
const dos = n => String(n).padStart(2, '0');

export function fechaLocal(d = new Date()) {
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

// Suma meses sin desbordar: 31 de enero + 1 mes = 28 (o 29) de febrero.
export function sumarMeses(fecha, meses) {
  const [a, m, d] = fecha.split('-').map(Number);
  const total = a * 12 + (m - 1) + meses;
  const anio = Math.floor(total / 12);
  const mes = total % 12;
  const ultimoDia = new Date(anio, mes + 1, 0).getDate();
  return `${anio}-${dos(mes + 1)}-${dos(Math.min(d, ultimoDia))}`;
}

export function sumarDias(fecha, dias) {
  const [a, m, d] = fecha.split('-').map(Number);
  return fechaLocal(new Date(a, m - 1, d + dias));
}

export function diasEntre(desde, hasta) {
  const utc = f => { const [a, m, d] = f.split('-').map(Number); return Date.UTC(a, m - 1, d); };
  return Math.round((utc(hasta) - utc(desde)) / 86400000);
}

export const formatoPesos = n => '$' + Number(n || 0).toLocaleString('es-CO');

export function formatoFecha(fecha) {
  if (!fecha) return '';
  const [a, m, d] = fecha.split('-');
  return `${d}/${m}/${a}`;
}

// ─── Normalización ───────────────────────────────────────────────────────────
export const normalizarPlaca = p => (p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const normalizarCedula = c => (c || '').replace(/\D/g, '');

// ─── Cuotas ──────────────────────────────────────────────────────────────────
// Precio vigente en una fecha. `precios` va ordenado por fecha de inicio.
export function precioEn(precios, fecha) {
  const vigentes = precios.filter(p => p.desde <= fecha);
  return (vigentes.length ? vigentes[vigentes.length - 1] : precios[0]).valor;
}

export const precioActual = contrato => contrato.precios[contrato.precios.length - 1].valor;

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio',
  'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

// Cuotas causadas hasta hoy (o hasta el fin del contrato). La cuota n cubre un
// período desde `inicio` y vence cuando ese período termina.
export function cuotasDe(contrato, hoy = fechaLocal()) {
  const { fechaInicio, fechaFin, duracion, precios, cuotasPagadas = {} } = contrato;
  const sumar = duracion === 'mes' ? sumarMeses : sumarDias;
  const maxPagada = Math.max(0, ...Object.keys(cuotasPagadas).map(Number));
  const cuotas = [];
  for (let n = 1; ; n++) {
    const inicio = sumar(fechaInicio, n - 1);
    const causada = inicio <= hoy && (n === 1 || !fechaFin || inicio < fechaFin);
    if (!causada && n > maxPagada) break;
    const pagoId = cuotasPagadas[n] || null;
    if (!causada && !pagoId) continue;
    const vence = sumar(fechaInicio, n);
    const [a, m] = inicio.split('-').map(Number);
    cuotas.push({
      n, inicio, vence, pagoId,
      monto: precioEn(precios, inicio),
      etiqueta: duracion === 'mes' ? `${MESES[m - 1]} ${a}` : formatoFecha(inicio),
      vencida: !pagoId && vence < hoy,
    });
  }
  return cuotas;
}

export function saldoDe(contrato, hoy = fechaLocal()) {
  const pendientes = cuotasDe(contrato, hoy).filter(c => !c.pagoId);
  const vencidas = pendientes.filter(c => c.vencida);
  const suma = lista => lista.reduce((s, c) => s + c.monto, 0);
  return { pendientes, vencidas, total: suma(pendientes), totalVencido: suma(vencidas) };
}

// ─── Vistas ──────────────────────────────────────────────────────────────────
// Une las colecciones en los 20 puestos que muestra el panel.
export function armarPuestos(datos, hoy = fechaLocal()) {
  const porId = lista => new Map(lista.map(x => [x.id, x]));
  const puestos = porId(datos.puestos);
  const contratos = porId(datos.contratos);
  const clientes = porId(datos.clientes);
  const vehiculos = porId(datos.vehiculos);
  return Array.from({ length: TOTAL_PUESTOS }, (_, i) => {
    const numero = i + 1;
    const puesto = puestos.get(String(numero));
    const contrato = puesto?.contratoId ? contratos.get(puesto.contratoId) : null;
    const base = { numero, camara: puesto?.camara || '' };
    if (!contrato) return { ...base, estado: 'libre', contrato: null };
    const saldo = saldoDe(contrato, hoy);
    return {
      ...base, contrato, saldo,
      cliente: clientes.get(contrato.clienteId),
      vehiculo: vehiculos.get(contrato.vehiculoId),
      estado: saldo.vencidas.length ? 'mora' : 'ocupado',
    };
  });
}

export function resumenFinanciero(datos, hoy = fechaLocal()) {
  const mes = hoy.slice(0, 7);
  const suma = lista => lista.reduce((s, x) => s + x.monto, 0);
  const pagos = datos.pagos.filter(p => !p.anulado);
  const gastos = datos.gastos.filter(g => !g.anulado);
  // Incluye contratos terminados: irse no borra la deuda.
  const saldos = datos.contratos.map(c => saldoDe(c, hoy));
  const recaudado = suma(pagos);
  const gastado = suma(gastos);
  return {
    recaudado, gastado,
    neto: recaudado - gastado,
    cobradoMes: suma(pagos.filter(p => p.fecha.startsWith(mes))),
    porCobrar: saldos.reduce((s, x) => s + x.total, 0),
    vencido: saldos.reduce((s, x) => s + x.totalVencido, 0),
  };
}
