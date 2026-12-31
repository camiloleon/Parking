// Personas, placas y valores inventados. Las fechas se calculan desde hoy.
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { cuotasDe, fechaLocal, sumarDias, sumarMeses } from '../datos/dominio';
import { RAIZ, crearRepositorio } from '../datos/repositorio';
import { crearRepositorioCliente } from '../datos/repositorioCliente';
import { CLIENTE } from './firebase';

// puesto, nombre, celular, placa, color, tipo, meses atrás, día de corte respecto a hoy, cuotas sin pagar
const CLIENTES = [
  [1, 'Marta Quiroga', '3000000001', 'KLM204', 'blanco, Renault Logan', 'auto', 5, -12, 0],
  [2, 'Jairo Peña', '3000000002', 'RTB518', 'gris, Chevrolet Onix', 'auto', 4, -4, 2],
  [3, 'Lucía Ardila', '3000000003', 'HFD733', 'rojo, Mazda 3', 'auto', 6, 3, 1],
  [5, 'Óscar Beltrán', '3000000005', 'WQX091', 'negro, Toyota Fortuner', 'camioneta', 3, -9, 0],
  [6, 'Diana Rozo', '3000000006', 'JPN462', 'azul, Kia Picanto', 'auto', 7, 9, 0],
  [8, 'Hernán Cely', '3000000008', 'DVS857', 'plateado, Nissan Versa', 'auto', 5, -15, 1],
  [9, 'Paola Garzón', '3000000009', 'GTR320', 'blanco, Ford Escape', 'camioneta', 2, 12, 0],
  [11, 'Iván Moncada', '3000000011', 'MZC645', 'verde, Renault Duster', 'camioneta', 4, -2, 2],
  [12, 'Sandra Vega', '3000000012', 'BNK178', 'amarillo, Volkswagen Escarabajo', 'auto', 8, -7, 0],
  [13, 'Felipe Suárez', '3000000013', 'LYU906', 'negro, Hyundai Accent', 'auto', 3, 5, 1],
  [15, 'Gloria Nieto', '3000000015', 'CXE251', 'rojo, Suzuki Swift', 'auto', 6, -11, 0],
  [16, 'Andrés Pardo', '3000000016', 'SFA789', 'blanco, Mazda CX-5', 'camioneta', 5, 8, 0],
  [18, 'Rocío Lemus', '3000000018', 'NHG534', 'vinotinto, Chevrolet Spark', 'auto', 4, -14, 0],
  [20, 'Tomás Rincón', '3000000020', 'PWJ467', 'azul, Honda Civic', 'auto', 2, -6, 1],
];

// Dibujo con aspecto de QR, sin contenido real.
function qrDeMuestra() {
  const celdas = Array.from({ length: 441 }, (_, i) => [i % 21, Math.floor(i / 21)])
    .filter(([x, y]) => !((x < 8 || x > 12) && y < 8) && !(x < 8 && y > 12) && (x * 7 + y * 13 + x * y) % 5 < 2)
    .map(([x, y]) => `<path d="M${x} ${y}h1v1h-1z"/>`).join('');
  const ojo = (x, y) => `<path fill-rule="evenodd" d="M${x} ${y}h7v7h-7zm1 1v5h5v-5zm1 1h3v3h-3z"/>`;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 23 23">${celdas}${ojo(0, 0)}${ojo(14, 0)}${ojo(0, 14)}</svg>`)}`;
}

const contratoDe = async id => (await getDoc(doc(db, `${RAIZ}/contratos/${id}`))).data();

export async function sembrar() {
  const repo = crearRepositorio(db, 'demo');
  const hoy = fechaLocal();
  const pagar = async (id, contrato, sinPagar) => {
    const cuotas = cuotasDe(contrato, hoy);
    for (const c of cuotas.slice(0, Math.max(0, cuotas.length - sinPagar))) {
      const fecha = c.vence < hoy ? c.vence : hoy;
      await repo.registrarPagos(id, [c.n], { fecha, metodo: c.n % 2 ? 'nequi' : 'efectivo' }, hoy);
    }
  };
  const camaras = [];
  for (const [nombre, puestos] of [['Entrada', [1, 2, 3, 4, 5]], ['Fondo izquierdo', [6, 7, 8, 9, 10]], ['Portón', [11, 12, 13, 14, 15]], ['Fondo derecho', [16, 17, 18, 19]]]) {
    camaras.push([await repo.guardarCamara(null, { nombre, puestos, qr: qrDeMuestra() }), nombre, puestos]);
  }
  for (const [puesto, nombre, telefono, placa, color, tipo, meses, corte, sinPagar] of CLIENTES) {
    const fechaInicio = sumarMeses(sumarDias(hoy, corte), -meses);
    const precio = puesto === 12 ? 60000 : tipo === 'auto' ? 70000 : 80000; // El 12 tiene un precio particular.
    const id = await repo.ocuparPuesto(puesto, { nombre, telefono, placa, color, tipo, duracion: 'mes', precio, fechaInicio, llaves: 1, pagaAlFinal: puesto === 13, aprobadoPor: 'un socio', camaras: puesto % 3 ? camaras.filter(c => c[2].includes(puesto)).map(c => c[0]) : [] });
    if (puesto === 8) await crearRepositorioCliente(db, { uid: CLIENTE.uid, correo: CLIENTE.email }).aceptarInvitacion(await repo.invitarCliente((await contratoDe(id)).clienteId));
    await pagar(id, { fechaInicio, duracion: 'mes', precios: [{ desde: fechaInicio, valor: precio }] }, sinPagar);
  }
  // Un cliente que salió sin devolver la llave.
  const inicio = sumarMeses(hoy, -3);
  const salio = await repo.ocuparPuesto(4, { nombre: 'Nelson Ortiz', telefono: '3000000004', placa: 'TGB612', color: 'gris', tipo: 'auto', duracion: 'mes', precio: 70000, fechaInicio: inicio, llaves: 1, camaras: [camaras[0][0]] });
  await pagar(salio, { fechaInicio: inicio, fechaFin: sumarDias(hoy, -3), duracion: 'mes', precios: [{ desde: inicio, valor: 70000 }] }, 1);
  await repo.terminarContrato(salio, sumarDias(hoy, -3), { llaves: 0, camarasQuitadas: [camaras[0][0]] });

  const mes = hoy.slice(0, 7);
  await repo.registrarGasto({ fecha: `${mes}-01`, categoria: 'servicio', descripcion: 'Recibo de la luz', monto: 86000 }, 'gasto-1');
  await repo.registrarGasto({ fecha: hoy, categoria: 'mantenimiento', descripcion: 'Pintura para las líneas', monto: 45000 }, 'gasto-2');
  await repo.guardarAjuste('cobro', 'Nequi 300 000 0000');
  await repo.guardarAjuste('contacto', '300 000 0000');
  await repo.abrirRegistro(7, { auto: 70000, camioneta: 80000, fechaInicio: hoy, comoPagar: 'Nequi 300 000 0000', contacto: '300 000 0000' }, hoy);
  await repo.guardarDeuda(null, { nombre: 'el banco', cuota: 300000, cuotas: 20, primeraFecha: sumarMeses(`${mes}-05`, -7), pagadasAntes: 8 });
}
