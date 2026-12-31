import { useState } from 'react';
import { useDatos } from '../datos/contexto';
import {
  avisoDeInicio, cambiosDeTarifa, deudaAnterior, fechaCorta, fechaLocal, formatoPesos, normalizarCedula, normalizarPlaca, precioActual, precioProgramado, preciosAlEditar, preciosIniciales,
  primeraCuotaDesde, tarifaEn, textoPuestos,
} from '../datos/dominio';
import { useGuardar } from './useGuardar';
import { Campo, CampoDinero, Cantidad, Casilla, MensajeError, Opciones } from './ui';

function formularioDe({ contrato, cliente, vehiculo }, cambios) {
  if (!contrato) {
    return {
      nombre: '', cedula: '', telefono: '', placa: '', color: '', tipo: 'auto', duracion: 'mes',
      precio: tarifaEn(cambios, fechaLocal()).auto.mes, fechaInicio: fechaLocal(), llaves: 1, camaras: [],
    };
  }
  return {
    nombre: cliente?.nombre || '', cedula: cliente?.cedula || '', telefono: cliente?.telefono || '',
    placa: contrato.vehiculoId, color: vehiculo?.color || '', tipo: vehiculo?.tipo || 'auto',
    duracion: contrato.duracion, precio: precioActual(contrato), fechaInicio: contrato.fechaInicio,
    llaves: contrato.entrega?.llaves || 0, precioDesde: 'hoy',
  };
}

const PASOS = ['El carro', 'El dueño', 'El pago y la entrega'];

// Recibir un carro va en tres pasos cortos. Editar muestra todo junto.
export default function FormularioContrato({ puesto, onListo }) {
  const { datos, repo } = useDatos();
  const { contrato } = puesto;
  const [visto] = useState(() => formularioDe(puesto, cambiosDeTarifa(datos)));
  const [f, setF] = useState(visto);
  const [paso, setPaso] = useState(0);
  const [conocido, setConocido] = useState('');
  const [inicioConfirmado, setInicioConfirmado] = useState('');
  const { guardando, error, guardar } = useGuardar();
  const tienePagos = !!contrato && Object.keys(contrato.cuotasPagadas).length > 0;
  const ultimo = !!contrato || paso === PASOS.length - 1;
  const ver = n => !!contrato || paso === n;
  const aviso = f.fechaInicio !== visto.fechaInicio ? avisoDeInicio(f) : null;
  const cambiaPrecio = !!contrato && !tienePagos && f.duracion === contrato.duracion && f.precio !== visto.precio && f.fechaInicio < fechaLocal();
  const cambios = cambiosDeTarifa(datos);
  const tarifaDe = x => tarifaEn(cambios, x.fechaInicio || fechaLocal())[x.tipo][x.duracion];
  const programado = f.fechaInicio && precioProgramado({
    fechaInicio: f.fechaInicio,
    precios: contrato ? preciosAlEditar(contrato, { ...f, precioDesde: tienePagos ? 'hoy' : f.precioDesde }, fechaLocal(), cambios) : preciosIniciales(f, cambios),
  });
  const base = contrato ? tarifaEn(cambios, fechaLocal())[f.tipo][f.duracion] : tarifaDe(f);
  const cedula = normalizarCedula(f.cedula);
  const deudaVieja = contrato ? 0 : deudaAnterior(datos, {
    clienteId: cedula && datos.clientes.find(c => c.cedula === cedula)?.id, vehiculoId: normalizarPlaca(f.placa), nombre: f.nombre,
  });
  const tieneAcceso = !!contrato && datos.accesos.some(a => a.activo && a.clienteId === contrato.clienteId);
  const poner = campo => e => setF(x => ({ ...x, [campo]: e.target.value }));
  const conTarifa = cambio => setF(x => {
    const y = { ...x, ...cambio };
    return { ...y, precio: tarifaDe(y) };
  });
  // Quien paga el precio base paga el que regía el día en que empieza.
  const ponerInicio = e => setF(x => {
    const y = { ...x, fechaInicio: e.target.value };
    return !contrato && x.precio === tarifaDe(x) ? { ...y, precio: tarifaDe(y) } : y;
  });

  // Una placa o cédula que ya estuvo aquí trae sus datos.
  function completarDesdePlaca() {
    const v = !contrato && datos.vehiculos.find(x => x.id === normalizarPlaca(f.placa));
    const c = v && datos.clientes.find(x => x.id === v.clienteId);
    if (!v) return setConocido('');
    setConocido(v.contratoId ? 'Esta placa ya tiene un puesto asignado.' : `Ya estuvo aquí: es de ${c?.nombre}. Traje sus datos.`);
    setF(x => ({
      ...x, tipo: v.tipo, color: x.color || v.color, precio: tarifaDe({ ...x, tipo: v.tipo }),
      nombre: x.nombre || c?.nombre || '', telefono: x.telefono || c?.telefono || '', cedula: x.cedula || c?.cedula || '',
    }));
  }
  function completarDesdeCedula() {
    const cedula = normalizarCedula(f.cedula);
    const c = !contrato && cedula && datos.clientes.find(x => x.cedula === cedula);
    if (c) setF(x => ({ ...x, nombre: x.nombre || c.nombre, telefono: x.telefono || c.telefono }));
  }

  function enviar(e) {
    e.preventDefault();
    if (!ultimo) return setPaso(paso + 1);
    guardar(() => (contrato ? repo.editarContrato(contrato.id, f, visto) : repo.ocuparPuesto(puesto.numero, f)), onListo);
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={enviar}>
      {!contrato && <p className="text-suave -mt-3">Paso {paso + 1} de {PASOS.length}. {PASOS[paso]}.</p>}

      {ver(0) && (
        <>
          <Campo titulo="Placa">
            <input required autoFocus={!contrato} autoCapitalize="characters" autoComplete="off" className="campo uppercase font-bold"
              value={f.placa} onChange={poner('placa')} onBlur={completarDesdePlaca} />
          </Campo>
          {conocido && <p role="status" className="bg-marca-claro rounded-[.8rem] px-3 py-2">{conocido}</p>}
          <Opciones titulo="Tipo" valor={f.tipo} opciones={[['auto', 'Automóvil'], ['camioneta', 'Camioneta']]} 
            onCambiar={tipo => (contrato ? setF(x => ({ ...x, tipo })) : conTarifa({ tipo }))} />
          <Campo titulo="Color y marca" ayuda="Por ejemplo: rojo, Mazda 3">
            <input className="campo" value={f.color} onChange={poner('color')} />
          </Campo>
        </>
      )}

      {deudaVieja > 0 && <p role="status" className="bg-alerta-claro text-alerta font-semibold rounded-[.8rem] px-3 py-2">Este cliente quedó debiendo {formatoPesos(deudaVieja)} la vez anterior.</p>}

      {ver(1) && (
        <>
          <Campo titulo="Nombre del dueño">
            <input required autoFocus={!contrato} autoComplete="off" className="campo" value={f.nombre} onChange={poner('nombre')} />
          </Campo>
          {tieneAcceso && f.nombre.trim() !== visto.nombre && (
            <p role="status" className="bg-aviso-claro rounded-[.8rem] px-3 py-2">Este cliente ve su cuenta en la app. Si el puesto pasa a otra persona, no cambies el nombre: registra la salida y recibe el carro de nuevo.</p>
          )}
          <Campo titulo="Celular" ayuda="Sirve para llamar y para cobrar por WhatsApp">
            <input type="tel" autoComplete="off" className="campo" value={f.telefono} onChange={poner('telefono')} />
          </Campo>
          <Campo titulo="Cédula (opcional)">
            <input inputMode="numeric" autoComplete="off" className="campo" value={f.cedula} onChange={poner('cedula')} onBlur={completarDesdeCedula} />
          </Campo>
        </>
      )}

      {ver(2) && (
        <>
          <Opciones titulo="Paga" valor={f.duracion} opciones={[['mes', 'Por mes'], ['dia', 'Por día']]} disabled={tienePagos}
            onCambiar={duracion => conTarifa({ duracion })} />
          <Campo titulo={f.duracion === 'mes' ? 'Valor del mes' : 'Valor del día'} ayuda={tienePagos ? 'Un valor nuevo rige para las cuotas que empiecen desde hoy.' : ''}>
            <CampoDinero required valor={f.precio} onCambiar={precio => setF(x => ({ ...x, precio }))} />
          </Campo>
          {cambiaPrecio && (
            <div>
              <Opciones titulo="¿Desde cuándo vale el precio nuevo?" valor={f.precioDesde} opciones={[['hoy', 'Desde hoy'], ['inicio', 'Desde el inicio']]}
                onCambiar={precioDesde => setF(x => ({ ...x, precioDesde }))} />
              <p className="text-sm text-suave mt-1">{f.precioDesde === 'inicio' ? 'Corrige también lo que ya debe.' : 'Lo que ya debe conserva el precio anterior.'}</p>
            </div>
          )}
          <Campo titulo="Se cobra desde" ayuda={tienePagos ? 'Ya hay pagos registrados: esta fecha queda fija.' : 'Si el cliente ya estaba, pon el inicio del período que todavía no ha pagado.'}>
            <input type="date" required disabled={tienePagos} className="campo" value={f.fechaInicio} onChange={ponerInicio} />
          </Campo>
          {f.precio > 0 && f.precio !== base && <p role="status" className="bg-aviso-claro rounded-[.8rem] px-3 py-2">Precio particular: el base es {formatoPesos(base)}. Este carro conserva el suyo cuando cambie el base.</p>}
          {programado && <p role="status" className="bg-marca-claro rounded-[.8rem] px-3 py-2">Pasa a {formatoPesos(programado.valor)} desde su cuota del {fechaCorta(primeraCuotaDesde(f, programado.desde))}, por el cambio de precios.</p>}
          {aviso && (
            <div role="status" className="bg-aviso-claro rounded-[.8rem] px-3 py-2">
              <p>{aviso}</p>
              <Casilla marcada={inicioConfirmado === f.fechaInicio} onCambiar={si => setInicioConfirmado(si ? f.fechaInicio : '')}>La fecha está bien</Casilla>
            </div>
          )}
          <Cantidad titulo="Llaves entregadas" valor={f.llaves} onCambiar={llaves => setF(x => ({ ...x, llaves }))} />
          {!contrato && puesto.camaras.map(c => (
            <Casilla key={c.id} marcada={f.camaras.includes(c.id)}
              onCambiar={si => setF(x => ({ ...x, camaras: si ? [...x.camaras, c.id] : x.camaras.filter(id => id !== c.id) }))}>
              <span className="font-semibold">Ya le compartí la cámara {c.nombre}</span>
              <span className="block text-sm text-suave">Muestra {textoPuestos(c.puestos)}. Se comparte desde Canny Cam; si lo haces después, lo anotas en “Cámara”, en la ficha del puesto.</span>
            </Casilla>
          ))}
        </>
      )}

      <MensajeError>{error}</MensajeError>
      <div className="flex gap-2">
        {!contrato && paso > 0 && <button type="button" onClick={() => setPaso(paso - 1)} className="boton boton-secundario">Atrás</button>}
        <button disabled={guardando || (ver(2) && !!aviso && inicioConfirmado !== f.fechaInicio)} className="boton boton-principal flex-1">
          {guardando ? 'Guardando…' : contrato ? 'Guardar cambios' : ultimo ? `Recibir por ${formatoPesos(f.precio)}` : 'Seguir'}
        </button>
      </div>
    </form>
  );
}
