// Reglas del negocio, sin Firebase ni React. Todo se calcula a partir de los
// contratos y los pagos; nada de esto se guarda dos veces.

export const NOMBRE = 'Parking San Joseph';
export const TOTAL_PUESTOS = 20;
export const DIAS_INVITACION = 7;

// Precios con los que arrancó el parqueadero. Los cambios posteriores se guardan
// en `ajustes/tarifas`, cada uno con la fecha desde la que rige.
export const TARIFAS = {
  auto:      { mes: 70000, dia: 10000 },
  camioneta: { mes: 80000, dia: 12000 },
};

const METODOS_PAGO = ['efectivo', 'transferencia', 'nequi', 'daviplata', 'otro'];
export const MEDIOS = METODOS_PAGO.map(m => [m, m[0].toUpperCase() + m.slice(1)]);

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

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

// "5 de ene", y con el año solo si está lejos de hoy.
export function fechaCorta(fecha, hoy = fechaLocal()) {
  if (!fecha) return '';
  const [a, m, d] = fecha.split('-').map(Number);
  return `${d} de ${MESES_CORTOS[m - 1]}${Math.abs(diasEntre(hoy, fecha)) < 180 ? '' : ` de ${a}`}`;
}

export function nombreMes(mes) {
  const [a, m] = mes.split('-').map(Number);
  return `${MESES[m - 1]} ${a}`;
}

// ─── Normalización ───────────────────────────────────────────────────────────
export const normalizarPlaca = p => (p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const normalizarCedula = c => (c || '').replace(/\D/g, '');

const sinTildes = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// ABC123 -> "ABC 123", como en la placa física.
export const formatoPlaca = p => (p || '').replace(/^([A-Z]{3})(\w+)$/, '$1 $2');

// WhatsApp exige el indicativo. Un celular colombiano tiene 10 dígitos y empieza por 3.
export function enlaceWhatsApp(telefono, texto) {
  const n = (telefono || '').replace(/\D/g, '');
  const completo = /^3\d{9}$/.test(n) ? `57${n}` : n;
  if (completo.length < 11) return null;
  return `https://wa.me/${completo}?text=${encodeURIComponent(texto)}`;
}

// ─── Cuotas ──────────────────────────────────────────────────────────────────
// Precio vigente en una fecha. `precios` va ordenado por fecha de inicio.
export function precioEn(precios, fecha) {
  const vigentes = precios.filter(p => p.desde <= fecha);
  return (vigentes.length ? vigentes[vigentes.length - 1] : precios[0]).valor;
}

// Precios de un contrato después de editarlo. Lo que ya se debía conserva su
// valor: el nuevo rige desde hoy, salvo que se pida corregirlo desde el inicio.
export function preciosAlEditar(contrato, { precio, fechaInicio, duracion, precioDesde, tipo }, hoy = fechaLocal(), cambios = []) {
  const nuevos = desde => preciosIniciales({ tipo, duracion, fechaInicio: desde, precio }, cambios);
  if (duracion !== contrato.duracion || precioDesde === 'inicio') return nuevos(fechaInicio);
  let { precios } = contrato;
  if (fechaInicio !== contrato.fechaInicio) {
    precios = [{ desde: fechaInicio, valor: precioEn(precios, fechaInicio) }, ...precios.filter(p => p.desde > fechaInicio)];
  }
  if (precio === precioActual({ fechaInicio, precios }, hoy)) return precios;
  const desde = fechaInicio > hoy ? fechaInicio : hoy;
  return [...precios.filter(p => p.desde < desde), ...nuevos(desde)];
}

const elMayor = (a, b) => (a > b ? a : b);

export const precioActual = ({ precios, fechaInicio }, hoy = fechaLocal()) => precioEn(precios, elMayor(hoy, fechaInicio));

// El precio que ya tiene fecha pero todavía no rige, o null.
export function precioProgramado({ precios, fechaInicio }, hoy = fechaLocal()) {
  return precios.find(p => p.desde > elMayor(hoy, fechaInicio)) || null;
}

// ─── Cambio general de precios ───────────────────────────────────────────────
export const cambiosDeTarifa = datos => datos.ajustes.find(a => a.id === 'tarifas')?.cambios || [];

export const tarifaEn = (cambios, fecha) => cambios.filter(c => c.desde <= fecha).at(-1) || TARIFAS;

export const cambioProgramado = (cambios, hoy = fechaLocal()) => cambios.find(c => c.desde > hoy) || null;

// Se puede fijar desde el primer día del mes en curso, por si se decidió tarde.
export const primeraVigencia = (hoy = fechaLocal()) => `${hoy.slice(0, 7)}-01`;
export const ultimaVigencia = (hoy = fechaLocal()) => sumarMeses(hoy, 12);

// Precios de un contrato nuevo. Si paga el precio base, también le aplican los
// cambios del precio base posteriores a su inicio; un precio particular queda fijo.
export function preciosIniciales({ tipo, duracion, fechaInicio, precio }, cambios) {
  const precios = [{ desde: fechaInicio, valor: precio }];
  if (precio !== tarifaEn(cambios, fechaInicio)[tipo][duracion]) return precios;
  for (const c of cambios) {
    const valor = c[tipo][duracion];
    if (c.desde > fechaInicio && valor !== precios.at(-1).valor) precios.push({ desde: c.desde, valor });
  }
  return precios;
}

// Quita de un contrato el cambio general que aún no empieza.
export const sinProgramado = (precios, programado) => (programado ? precios.filter((p, i) => i === 0 || p.desde < programado.desde) : precios);

// Pone un precio a un contrato desde una fecha. Si el contrato empieza después,
// el precio rige desde su inicio, y el pactado se conserva por si se cancela.
export function preciosConCambio({ precios, fechaInicio }, valor, desde) {
  const rige = elMayor(desde, fechaInicio);
  if (precios.at(-1).desde <= rige && precios.at(-1).valor === valor) return precios;
  return [...precios.filter(p => p.desde <= rige), { desde: rige, valor }];
}

const sumarPeriodos = ({ fechaInicio, duracion }, n) => (duracion === 'mes' ? sumarMeses : sumarDias)(fechaInicio, n);

// Inicio de la primera cuota que ya se cobra con el precio de esa fecha. Las que
// se pagaron por adelantado conservan el valor que se cobró.
export function primeraCuotaDesde(contrato, desde) {
  for (let n = 1; ; n++) {
    const inicio = sumarPeriodos(contrato, n - 1);
    if (inicio >= desde && !contrato.cuotasPagadas?.[n]) return inicio;
  }
}

// Quiénes cambian y a cuánto. Quien paga el precio base pasa al nuevo; quien
// tiene un precio particular lo conserva. `elegidos` decide un carro en concreto.
export function planDePrecios(datos, tarifa, desde, elegidos = {}, hoy = fechaLocal()) {
  const cambios = cambiosDeTarifa(datos);
  const programado = cambioProgramado(cambios, hoy);
  const normal = tarifaEn(cambios, hoy);
  const clientes = new Map(datos.clientes.map(c => [c.id, c]));
  const vehiculos = new Map(datos.vehiculos.map(v => [v.id, v]));
  return datos.contratos.filter(c => c.estado === 'activo').sort((a, b) => a.puesto - b.puesto).map(contrato => {
    const tipo = vehiculos.get(contrato.vehiculoId)?.tipo || 'auto';
    const base = { ...contrato, precios: sinProgramado(contrato.precios, programado) };
    const actual = precioActual(base, hoy);
    const particular = actual !== normal[tipo][contrato.duracion];
    // Al corregir un cambio programado se conserva lo ya decidido para cada carro.
    const previsto = precioActual(contrato, programado?.desde || hoy);
    const decidido = particular || (programado && previsto !== programado[tipo][contrato.duracion]);
    const nuevo = elegidos[contrato.id] ?? (decidido ? previsto : tarifa[tipo][contrato.duracion]);
    return { contrato, cliente: clientes.get(contrato.clienteId), actual, nuevo, particular, base: tarifa[tipo][contrato.duracion], primera: primeraCuotaDesde(contrato, desde) };
  });
}

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio',
  'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

// La cuota n cubre de `inicio` a `fin`. Se paga por adelantado: vence el día en que
// empieza, salvo que un socio le haya permitido al cliente pagar al terminar.
function cuotaDe(contrato, n, hoy) {
  const inicio = sumarPeriodos(contrato, n - 1);
  const fin = sumarPeriodos(contrato, n);
  const vence = contrato.pagaAlFinal ? fin : inicio;
  const pagoId = contrato.cuotasPagadas?.[n] || null;
  const [a, m] = inicio.split('-').map(Number);
  return {
    n, inicio, fin, vence, pagoId,
    monto: precioEn(contrato.precios, inicio),
    etiqueta: contrato.duracion === 'mes' ? `${MESES[m - 1]} ${a}` : formatoFecha(inicio),
    vencida: !pagoId && vence < hoy,
  };
}

// Cuotas causadas hasta hoy (o hasta el fin del contrato), y las que se pagaron
// por adelantado.
export function cuotasDe(contrato, hoy = fechaLocal()) {
  const { fechaFin, cuotasPagadas = {} } = contrato;
  const maxPagada = Math.max(0, ...Object.keys(cuotasPagadas).map(Number));
  const cuotas = [];
  for (let n = 1; ; n++) {
    const cuota = cuotaDe(contrato, n, hoy);
    const causada = cuota.inicio <= hoy && (n === 1 || !fechaFin || cuota.inicio < fechaFin);
    if (!causada && n > maxPagada) break;
    if (causada || cuota.pagoId) cuotas.push(cuota);
  }
  return cuotas;
}

// ─── Pago por adelantado ─────────────────────────────────────────────────────
export const MAX_ADELANTO = { mes: 12, dia: 31 };

// Las siguientes cuotas que todavía no se cobran, para pagarlas antes de tiempo.
export function proximasCuotas(contrato, cuantas, hoy = fechaLocal()) {
  const cuotas = [];
  if (contrato.estado === 'terminado') return cuotas;
  for (let n = 1; cuotas.length < cuantas; n++) {
    const cuota = cuotaDe(contrato, n, hoy);
    if (cuota.inicio > hoy && !cuota.pagoId) cuotas.push(cuota);
  }
  return cuotas;
}

// Fin de lo que está pagado sin interrupciones, o null si no ha pagado nada.
export function pagadoHasta(contrato, hoy = fechaLocal()) {
  let n = 0;
  while (contrato.cuotasPagadas?.[n + 1]) n++;
  return n ? cuotaDe(contrato, n, hoy).fin : null;
}

// Lo que pagó por períodos que no va a usar si sale en esa fecha.
export function adelantoSinUsar(contrato, pagos, fechaFin) {
  const montos = new Map(pagos.map(p => [p.id, p.monto]));
  return Object.entries(contrato.cuotasPagadas || {})
    .filter(([n]) => n > 1 && sumarPeriodos(contrato, n - 1) >= fechaFin)
    .reduce((s, [, pagoId]) => s + (montos.get(pagoId) || 0), 0);
}

export function saldoDe(contrato, hoy = fechaLocal()) {
  const pendientes = cuotasDe(contrato, hoy).filter(c => !c.pagoId);
  const vencidas = pendientes.filter(c => c.vencida);
  const suma = lista => lista.reduce((s, c) => s + c.monto, 0);
  // La que está por empezar, para avisarla a tiempo. Todavía no es deuda.
  const proxima = contrato.pagaAlFinal || contrato.fechaFin ? null : proximasCuotas(contrato, 1, hoy)[0] || null;
  return { pendientes, vencidas, proxima, total: suma(pendientes), totalVencido: suma(vencidas) };
}

// Qué pasa con una fecha de inicio lejana, que casi siempre es un error al
// escribirla. Devuelve null si la fecha no llama la atención.
export function avisoDeInicio({ fechaInicio, duracion, precio }, hoy = fechaLocal()) {
  if (!fechaInicio || !inicioPosible(fechaInicio, hoy)) return null;
  const dias = diasEntre(fechaInicio, hoy);
  if (dias < -60) return `Empieza dentro de ${-dias} días. Hasta entonces no se le cobra nada.`;
  if (dias <= 60) return null;
  const { pendientes, total } = saldoDe({ fechaInicio, duracion, precios: [{ desde: fechaInicio, valor: Number(precio) || 0 }] }, hoy);
  return `Con esa fecha quedan ${pendientes.length} cuotas por cobrar, ${formatoPesos(total)} en total.`;
}

export const inicioPosible = (fecha, hoy = fechaLocal()) => fecha >= sumarMeses(hoy, -120) && fecha <= sumarMeses(hoy, 12);

// Los gastos y los pagos se anotan con fecha de hoy o del último año.
export const primeraFechaAnotable = (hoy = fechaLocal()) => sumarDias(sumarMeses(hoy, -12), 1);

// Lo que un cliente quedó debiendo de contratos que ya terminaron. Sin cédula,
// el mismo nombre con la misma placa se toma como la misma persona.
export function deudaAnterior(datos, { clienteId, vehiculoId, nombre }, hoy = fechaLocal()) {
  const nombres = new Map(datos.clientes.map(c => [c.id, sinTildes(c.nombre)]));
  return datos.contratos
    .filter(c => c.estado === 'terminado' && (c.clienteId === clienteId
      || (c.vehiculoId === vehiculoId && !!nombre && nombres.get(c.clienteId) === sinTildes(nombre))))
    .reduce((s, c) => s + saldoDe(c, hoy).total, 0);
}

// Pide solo lo vencido. Si no hay nada vencido, recuerda la próxima cuota.
export function mensajeDeCobro({ cliente, contrato, saldo }, datosDePago = '', hoy = fechaLocal()) {
  const saludo = `Hola ${cliente?.nombre || ''}, te escribo de ${NOMBRE}.`;
  const [proxima] = saldo.total ? saldo.pendientes : porVencer(saldo, hoy);
  if (!proxima) return saludo;
  const lugar = `del puesto ${contrato.puesto}, placa ${formatoPlaca(contrato.vehiculoId)}`;
  const texto = saldo.vencidas.length
    ? `Tienes pendiente ${formatoPesos(saldo.totalVencido)} ${lugar}: ${saldo.vencidas.map(c => `${c.etiqueta.toLowerCase()} (venció el ${fechaCorta(c.vence, hoy)})`).join(', ')}.`
    : `Te recuerdo que la cuota de ${proxima.etiqueta.toLowerCase()} ${lugar}, por ${formatoPesos(proxima.monto)}, vence el ${fechaCorta(proxima.vence, hoy)}.`;
  return [saludo, texto, datosDePago && `Puedes pagar así: ${datosDePago.replace(/\.$/, '')}.`, 'Gracias.'].filter(Boolean).join(' ');
}

// Cuota sin pagar que vence entre hoy y los próximos días.
export function porVencer(saldo, hoy = fechaLocal(), dias = 5) {
  return [...saldo.pendientes, saldo.proxima].filter(c => c && !c.vencida && diasEntre(hoy, c.vence) <= dias);
}

// Llaves que un cliente que ya salió todavía no ha devuelto.
export function llavesPorDevolver({ estado, entrega, devolucion }) {
  if (estado !== 'terminado') return 0;
  return Math.max(0, (entrega?.llaves || 0) - (devolucion?.llaves || 0));
}

// ─── Retiros ─────────────────────────────────────────────────────────────────
// El pedido vale mientras el contrato siga activo: registrar la salida lo cierra.
export function retiroPedido(contrato, retiros) {
  if (contrato.estado !== 'activo') return null;
  return retiros.find(r => r.id === contrato.id && r.estado === 'pedido') || null;
}

// Lo que deberá el cliente el día en que se vaya, si no paga nada más.
export const saldoAlSalir = (contrato, fecha, hoy = fechaLocal()) => saldoDe({ ...contrato, fechaFin: fecha }, fecha > hoy ? fecha : hoy);

export const ultimaFechaDeRetiro = (hoy = fechaLocal()) => sumarMeses(hoy, 3);

export function mensajeDeRetiro({ nombre, contrato, fecha }, hoy = fechaLocal()) {
  const llaves = contrato.entrega?.llaves || 0;
  return `Hola, soy ${nombre}. Voy a entregar el puesto ${contrato.puesto}, placa ${formatoPlaca(contrato.vehiculoId)}, el ${fechaCorta(fecha, hoy)}.${llaves ? ` ¿A quién le entrego ${llaves === 1 ? 'la llave' : `las ${llaves} llaves`}?` : ''}`;
}

// Sin número, WhatsApp deja elegir a quién enviarlo.
export const compartirPorWhatsApp = texto => `https://wa.me/?text=${encodeURIComponent(texto)}`;

export const mensajeDeRegistro = (puesto, enlace) => `Hola, te escribo de ${NOMBRE}. Para tomar el puesto ${puesto}, regístrate en este enlace con tu cuenta de Google: ${enlace} Ahí ves el valor y cómo pagar. Vence en ${DIAS_INVITACION} días.`;

// El registro de un puesto que todavía espera al cliente o al administrador.
export const registroDelPuesto = (registros, numero, ahora = Date.now()) => registros.find(r => r.puesto === numero
  && (r.estado === 'lleno' || (r.estado === 'abierto' && r.venceEn > ahora))) || null;

export const mensajeDeInvitacion = (nombre, enlace) => `Hola ${nombre || ''}, desde este enlace puedes ver tu puesto y tu estado de cuenta en ${NOMBRE}. Entra con tu cuenta de Google: ${enlace} Sirve una sola vez y vence en ${DIAS_INVITACION} días.`;

// Una cámara ve varios puestos, y el contrato guarda cuáles se le compartieron
// al cliente. Sobran todas si ya salió, o las que no ven su puesto actual.
export function camarasPorQuitar(contrato, camaras) {
  return camaras.filter(c => contrato.camaras?.includes(c.id)
    && (contrato.estado === 'terminado' || !c.puestos.includes(contrato.puesto)));
}

// [1, 2, 3, 5] -> "1 a 3 y 5"
export function rangoPuestos(puestos) {
  const tramos = [];
  for (const n of [...puestos].sort((a, b) => a - b)) {
    const ultimo = tramos.at(-1);
    if (ultimo && n === ultimo[1] + 1) ultimo[1] = n;
    else tramos.push([n, n]);
  }
  const textos = tramos.flatMap(([a, b]) => (a === b ? [a] : b === a + 1 ? [a, b] : [`${a} a ${b}`]));
  return textos.length < 2 ? textos.join('') : `${textos.slice(0, -1).join(', ')} y ${textos.at(-1)}`;
}

export const textoPuestos = puestos => (puestos.length === 1 ? `el puesto ${puestos[0]}` : `los puestos ${rangoPuestos(puestos)}`);

// ─── Deudas del parqueadero ──────────────────────────────────────────────────
// Cuota fija mensual. `pagadasAntes` son las cuotas pagadas antes de usar la app.
export function estadoDeuda(deuda, abonos, hoy = fechaLocal()) {
  const total = deuda.cuota * deuda.cuotas;
  const abonado = abonos
    .filter(a => a.deudaId === deuda.id && !a.anulado)
    .reduce((s, a) => s + a.monto, 0);
  const pagado = deuda.cuota * deuda.pagadasAntes + abonado;
  const falta = Math.max(0, total - pagado);
  const cubiertas = Math.min(deuda.cuotas, Math.floor(pagado / deuda.cuota));
  const proxima = falta > 0 ? sumarMeses(deuda.primeraFecha, Math.min(cubiertas, deuda.cuotas - 1)) : null;
  return {
    total, pagado, falta, cubiertas, proxima,
    ultima: sumarMeses(deuda.primeraFecha, deuda.cuotas - 1),
    // Lo que falta para completar la cuota en curso.
    valorProxima: Math.min(falta, deuda.cuota * (cubiertas + 1) - pagado),
    atrasada: !!proxima && proxima < hoy,
  };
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
    const base = { numero, camaras: datos.camaras.filter(c => c.puestos.includes(numero)) };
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

// Lo que entró y salió en un mes (AAAA-MM), con los movimientos que lo explican.
export function resumenMes(datos, mes) {
  const delMes = lista => lista.filter(x => x.fecha.startsWith(mes));
  const suma = lista => lista.filter(x => !x.anulado).reduce((s, x) => s + x.monto, 0);
  const pagos = delMes(datos.pagos);
  const gastos = delMes(datos.gastos);
  const abonos = delMes(datos.abonos);
  const [entro, gastado, abonado] = [pagos, gastos, abonos].map(suma);
  const movimientos = [
    ...pagos.map(x => ({ ...x, clase: 'pago' })),
    ...gastos.map(x => ({ ...x, clase: 'gasto' })),
    ...abonos.map(x => ({ ...x, clase: 'abono' })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha));
  return { entro, gastado, abonado, queda: entro - gastado - abonado, movimientos };
}

// Busca por placa, nombre, puesto, teléfono o cédula. Primero quienes están
// ahora y después quienes ya salieron.
export function buscar(datos, texto) {
  const t = sinTildes(texto);
  if (!t) return [];
  const compacto = t.replace(/[^a-z0-9]/g, '');
  const digitos = /^[\d\s.+-]+$/.test(t) ? compacto : '';
  const clientes = new Map(datos.clientes.map(c => [c.id, c]));
  const vehiculos = new Map(datos.vehiculos.map(v => [v.id, v]));
  const numero = Number(t.replace(/^puesto\s*/, ''));
  return datos.contratos
    .map(contrato => ({ contrato, cliente: clientes.get(contrato.clienteId), vehiculo: vehiculos.get(contrato.vehiculoId) }))
    .filter(({ contrato, cliente }) => (
      (contrato.estado === 'activo' && contrato.puesto === numero)
      || (compacto && contrato.vehiculoId.toLowerCase().includes(compacto))
      || sinTildes(cliente?.nombre).includes(t)
      // Con menos de 4 dígitos casi cualquier teléfono coincide.
      || (digitos.length >= 4 && [cliente?.telefono, cliente?.cedula].some(x => (x || '').replace(/\D/g, '').includes(digitos)))
    ))
    .sort((a, b) => (a.contrato.estado === b.contrato.estado
      ? (b.contrato.fechaFin || '').localeCompare(a.contrato.fechaFin || '') || a.contrato.puesto - b.contrato.puesto
      : a.contrato.estado === 'activo' ? -1 : 1));
}
