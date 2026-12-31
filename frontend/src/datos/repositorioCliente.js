// Lo único que un cliente puede escribir: aceptar su invitación y pedir el
// retiro. firestore.rules exige lo mismo.
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { fechaLocal, ultimaFechaDeRetiro } from './dominio';
import { RAIZ, cambiarRetiro, exigir } from './repositorio';

export function crearRepositorioCliente(db, { uid, correo }) {
  const ref = (nombre, id) => doc(db, `${RAIZ}/${nombre}/${id}`);

  async function aceptarInvitacion(codigo) {
    exigir(/^[0-9a-f]{32}$/.test(codigo), 'El enlace está incompleto. Ábrelo de nuevo desde el mensaje.');
    await runTransaction(db, async tx => {
      const invitacion = (await tx.get(ref('invitaciones', codigo))).data();
      const acceso = (await tx.get(ref('accesos', correo))).data();
      // Abrir otra vez un enlace que ya se aceptó con esta cuenta.
      if (acceso?.activo && acceso.invitacion === codigo) return;
      exigir(invitacion?.estado === 'abierta' && Date.now() < invitacion.venceEn,
        'Esta invitación ya se usó o venció. Pide una nueva al administrador.');
      exigir(!acceso?.activo || acceso.clienteId === invitacion.clienteId,
        'Esta cuenta de Google ya está unida a otro cliente. Entra con otra o avísale al administrador.');
      tx.update(ref('invitaciones', codigo), { estado: 'usada', usadaPor: correo });
      tx.set(ref('accesos', correo), {
        clienteId: invitacion.clienteId, activo: true, invitacion: codigo,
        actualizadoEn: serverTimestamp(), actualizadoPor: uid,
      });
    });
  }

  async function pedirRetiro(contratoId, fecha, hoy = fechaLocal()) {
    exigir(/^\d{4}-\d{2}-\d{2}$/.test(fecha || ''), 'Elige el día en que te vas.');
    exigir(fecha >= hoy, 'El día de salida no puede ser anterior a hoy.');
    exigir(fecha <= ultimaFechaDeRetiro(hoy), 'Elige un día dentro de los próximos tres meses.');
    await cambiarRetiro(db, uid, contratoId, { fecha, estado: 'pedido' });
  }

  const cancelarRetiro = (contratoId, fecha) => cambiarRetiro(db, uid, contratoId, { fecha, estado: 'cancelado' });

  return { aceptarInvitacion, pedirRetiro, cancelarRetiro };
}
