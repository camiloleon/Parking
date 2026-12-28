import { useState } from 'react';
import Modal from './Modal';
import { useGuardar } from './useGuardar';
import { useDatos } from '../datos/contexto';
import {
  TARIFAS, fechaLocal, formatoFecha, formatoPesos, normalizarCedula, normalizarPlaca, precioActual,
} from '../datos/dominio';
import { botonPrincipal, botonSecundario, campo, etiqueta } from './estilos';

const VACIO = {
  nombre: '', cedula: '', telefono: '', placa: '', color: '', tipo: 'auto', duracion: 'mes', precio: TARIFAS.auto.mes,
};

function formularioDe(p) {
  if (!p.contrato) return { ...VACIO, fechaInicio: fechaLocal() };
  return {
    nombre: p.cliente?.nombre || '', cedula: p.cliente?.cedula || '', telefono: p.cliente?.telefono || '',
    placa: p.contrato.vehiculoId, color: p.vehiculo?.color || '', tipo: p.vehiculo?.tipo || 'auto',
    duracion: p.contrato.duracion, precio: precioActual(p.contrato), fechaInicio: p.contrato.fechaInicio,
  };
}

// Reduce la foto del QR para que quepa en la base de datos.
async function leerImagen(archivo) {
  const mapa = await createImageBitmap(archivo);
  const escala = Math.min(1, 600 / Math.max(mapa.width, mapa.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(mapa.width * escala);
  lienzo.height = Math.round(mapa.height * escala);
  const ctx = lienzo.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(mapa, 0, 0, lienzo.width, lienzo.height);
  return lienzo.toDataURL('image/jpeg', 0.9);
}

function Opciones({ titulo, valor, opciones, onCambiar, disabled }) {
  return (
    <div>
      <p className={etiqueta}>{titulo}</p>
      <div className="grid grid-cols-2 gap-2">
        {opciones.map(([v, texto]) => (
          <button key={v} type="button" disabled={disabled} aria-pressed={valor === v} onClick={() => onCambiar(v)}
            className={`py-2 rounded-lg text-xs font-semibold border disabled:opacity-50 ${
              valor === v ? 'bg-green-500/20 border-green-400 text-green-300' : 'border-gray-700 text-gray-400'}`}>
            {texto}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ModalPuesto({ puesto, puestos, onCerrar }) {
  const { datos, repo } = useDatos();
  const { contrato } = puesto;
  const [f, setF] = useState(() => formularioDe(puesto));
  const [destino, setDestino] = useState('');
  const [salida, setSalida] = useState(null);
  const { guardando, error, guardar } = useGuardar();
  const tienePagos = !!contrato && Object.keys(contrato.cuotasPagadas).length > 0;
  const poner = campoNombre => e => setF(x => ({ ...x, [campoNombre]: e.target.value }));
  const conTarifa = cambio => setF(x => {
    const y = { ...x, ...cambio };
    return { ...y, precio: TARIFAS[y.tipo][y.duracion] };
  });

  // Al escribir una cédula o placa conocida, completa lo que falte.
  function completarCliente() {
    const c = normalizarCedula(f.cedula) && datos.clientes.find(x => x.cedula === normalizarCedula(f.cedula));
    if (c && !contrato) setF(x => ({ ...x, nombre: x.nombre || c.nombre, telefono: x.telefono || c.telefono }));
  }
  function completarVehiculo() {
    const v = datos.vehiculos.find(x => x.id === normalizarPlaca(f.placa));
    if (v && !contrato) setF(x => ({ ...x, tipo: v.tipo, color: x.color || v.color, precio: TARIFAS[v.tipo][x.duracion] }));
  }

  function enviar(e) {
    e.preventDefault();
    guardar(() => (contrato ? repo.editarContrato(contrato.id, f) : repo.ocuparPuesto(puesto.numero, f)), onCerrar);
  }

  async function subirQR(e) {
    const archivo = e.target.files[0];
    if (archivo) guardar(async () => repo.guardarCamara(puesto.numero, await leerImagen(archivo)));
  }

  if (salida !== null) {
    return (
      <Modal titulo={`Liberar el puesto ${puesto.numero}`}>
        <p className="text-sm text-gray-400">
          El contrato de {puesto.cliente?.nombre} termina y el puesto queda libre. Sus datos y sus pagos se conservan.
          {puesto.saldo.total > 0 && ` Tiene ${formatoPesos(puesto.saldo.total)} sin pagar, que seguirán en Finanzas.`}
        </p>
        <label><span className={etiqueta}>Fecha de salida</span>
          <input type="date" className={campo} value={salida} min={contrato.fechaInicio} onChange={e => setSalida(e.target.value)} /></label>
        {error && <p role="alert" className="text-red-400 text-sm">{error}</p>}
        <div className="flex gap-3">
          <button onClick={() => setSalida(null)} className={`${botonSecundario} flex-1`}>Volver</button>
          <button disabled={guardando} onClick={() => guardar(() => repo.terminarContrato(contrato.id, salida), onCerrar)}
            className={`${botonPrincipal} flex-1`}>Liberar puesto</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal titulo={`Puesto ${puesto.numero}`}>
      <form className="flex flex-col gap-4" onSubmit={enviar}>
        <label><span className={etiqueta}>Cédula</span>
          <input inputMode="numeric" className={campo} value={f.cedula} onChange={poner('cedula')} onBlur={completarCliente} /></label>
        <label><span className={etiqueta}>Nombre del cliente</span>
          <input className={campo} value={f.nombre} onChange={poner('nombre')} /></label>
        <label><span className={etiqueta}>Teléfono</span>
          <input type="tel" className={campo} value={f.telefono} onChange={poner('telefono')} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label><span className={etiqueta}>Placa</span>
            <input className={`${campo} uppercase`} value={f.placa} onChange={poner('placa')} onBlur={completarVehiculo} /></label>
          <label><span className={etiqueta}>Color o marca</span>
            <input className={campo} value={f.color} onChange={poner('color')} /></label>
        </div>
        <Opciones titulo="Tipo de vehículo" valor={f.tipo} opciones={[['auto', 'Automóvil'], ['camioneta', 'Camioneta']]}
          onCambiar={tipo => conTarifa({ tipo })} />
        <Opciones titulo="Modalidad" valor={f.duracion} opciones={[['mes', 'Por mes'], ['dia', 'Por día']]}
          disabled={tienePagos} onCambiar={duracion => conTarifa({ duracion })} />
        <div className="grid grid-cols-2 gap-3">
          <label><span className={etiqueta}>Precio</span>
            <input type="number" min="1" className={campo} value={f.precio} onChange={poner('precio')} /></label>
          <label><span className={etiqueta}>Inicio del contrato</span>
            <input type="date" disabled={tienePagos} className={campo} value={f.fechaInicio} onChange={poner('fechaInicio')} /></label>
        </div>
        {tienePagos && (
          <p className="text-xs text-gray-400">
            Ya hay pagos registrados: la modalidad y la fecha de inicio quedan fijas. Un precio nuevo rige para las cuotas que empiecen desde hoy ({formatoFecha(fechaLocal())}).
          </p>
        )}
        {error && <p role="alert" className="text-red-400 text-sm">{error}</p>}
        <div className="flex gap-3">
          <button type="button" onClick={onCerrar} className={`${botonSecundario} flex-1`}>Cancelar</button>
          <button disabled={guardando} className={`${botonPrincipal} flex-1`}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>

      <div className="border-t border-gray-800 pt-4 flex flex-col gap-4">
        <div>
          <p className={etiqueta}>QR de la cámara de este puesto</p>
          <div className="flex items-center gap-3">
            {puesto.camara && <img src={puesto.camara} alt="QR de la cámara" className="w-20 h-20 object-contain rounded-lg bg-white p-1" />}
            <label className={`${botonSecundario} cursor-pointer`}>
              {puesto.camara ? 'Cambiar QR' : 'Subir QR'}
              <input type="file" accept="image/*" className="hidden" disabled={guardando} onChange={subirQR} />
            </label>
          </div>
        </div>
        {contrato && (
          <>
            <div>
              <label htmlFor="destino" className={etiqueta}>Mover a otro puesto</label>
              <div className="flex gap-2">
                <select id="destino" className={campo} value={destino} onChange={e => setDestino(e.target.value)}>
                  <option value="">Elegir puesto…</option>
                  {puestos.filter(p => p.numero !== puesto.numero).map(p => (
                    <option key={p.numero} value={p.numero}>
                      {p.numero}: {p.contrato ? `intercambiar con ${p.cliente?.nombre}` : 'libre'}
                    </option>
                  ))}
                </select>
                <button disabled={!destino || guardando} className={botonSecundario}
                  onClick={() => guardar(() => repo.moverContrato(contrato.id, Number(destino)), onCerrar)}>Mover</button>
              </div>
            </div>
            <button onClick={() => setSalida(fechaLocal())}
              className="py-2 rounded-xl text-sm border border-red-500/40 text-red-400 hover:bg-red-500/10">
              Liberar puesto
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
