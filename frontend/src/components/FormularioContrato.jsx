import { useState } from 'react';
import { useDatos } from '../datos/contexto';
import {
  MEDIOS, avisoDeInicio, cambiosDeTarifa, deudaAnterior, fechaCorta, fechaLocal, formatoPesos, normalizarCedula, normalizarPlaca, precioActual, precioProgramado, preciosAlEditar,
  preciosIniciales, primeraCuotaDesde, tarifaEn, textoPuestos,
} from '../datos/dominio';
import { ErrorDeNegocio } from '../datos/repositorio';
import { useGuardar } from './useGuardar';
import { Campo, CampoDinero, Cantidad, Casilla, MensajeError, Opciones } from './ui';

function formularioDe({ contrato, cliente, vehiculo }, registro, cambios) {
  if (registro) {
    return { ...registro.datos, duracion: 'mes', precio: registro.tarifas[registro.datos.tipo], fechaInicio: registro.fechaInicio, llaves: 1, camaras: [], pagaAlFinal: false, aprobadoPor: '' };
  }
  if (!contrato) {
    return {
      nombre: '', cedula: '', telefono: '', placa: '', color: '', tipo: 'auto', duracion: 'mes',
      precio: tarifaEn(cambios, fechaLocal()).auto.mes, fechaInicio: fechaLocal(), llaves: 1, camaras: [], pagaAlFinal: false, aprobadoPor: '',
    };
  }
  return {
    nombre: cliente?.nombre || '', cedula: cliente?.cedula || '', telefono: cliente?.telefono || '',
    placa: contrato.vehiculoId, color: vehiculo?.color || '', tipo: vehiculo?.tipo || 'auto',
    duracion: contrato.duracion, precio: precioActual(contrato), fechaInicio: contrato.fechaInicio,
    llaves: contrato.entrega?.llaves || 0, precioDesde: 'hoy',
    pagaAlFinal: !!contrato.pagaAlFinal, aprobadoPor: contrato.aprobadoPor || '',
  };
}

const PASOS = ['El carro', 'El dueño', 'El pago y la entrega'];

// Recibir un carro va en tres pasos cortos. Editar, o revisar el registro que
// llenó el cliente, muestra todo junto.
export default function FormularioContrato({ puesto, registro, onListo }) {
  const { datos, repo } = useDatos();
  const { contrato } = puesto;
  const [visto] = useState(() => formularioDe(puesto, registro, cambiosDeTarifa(datos)));
  const [f, setF] = useState(visto);
  const [paso, setPaso] = useState(0);
  const [conocido, setConocido] = useState('');
  const [inicioConfirmado, setInicioConfirmado] = useState('');
  const [pago, setPago] = useState({ recibido: '', metodo: registro?.pago || 'efectivo' });
  const [mismaPersona, setMismaPersona] = useState(false);
  const { guardando, error, guardar } = useGuardar();
  const tienePagos = !!contrato && Object.keys(contrato.cuotasPagadas).length > 0;
  const todo = !!contrato || !!registro;
  const ultimo = todo || paso === PASOS.length - 1;
  const ver = n => todo || paso === n;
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
  const duenoDeCedula = registro && cedula && datos.clientes.find(c => c.cedula === cedula);
  const cuenta = registro && datos.accesos.find(a => a.id === registro.correo && a.activo);
  const cedulaAjena = duenoDeCedula && cuenta?.clienteId !== duenoDeCedula.id;
  const cobraHoy = !!registro && f.fechaInicio <= fechaLocal();
  const poner = campo => e => setF(x => ({ ...x, [campo]: e.target.value }));
  const conTarifa = cambio => setF(x => {
    const y = { ...x, ...cambio };
    return { ...y, precio: (y.duracion === 'mes' && registro?.tarifas[y.tipo]) || tarifaDe(y) };
  });
  // Quien paga el precio base paga el que regía el día en que empieza. Con un
  // enlace, vale el precio que el cliente aceptó.
  const ponerInicio = e => setF(x => {
    const y = { ...x, fechaInicio: e.target.value };
    return !todo && x.precio === tarifaDe(x) ? { ...y, precio: tarifaDe(y) } : y;
  });

  // Una placa o cédula que ya estuvo aquí trae sus datos.
  function completarDesdePlaca() {
    const v = !todo && datos.vehiculos.find(x => x.id === normalizarPlaca(f.placa));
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
    const c = !todo && cedula && datos.clientes.find(x => x.cedula === cedula);
    if (c) setF(x => ({ ...x, nombre: x.nombre || c.nombre, telefono: x.telefono || c.telefono }));
  }

  function enviar(e) {
    e.preventDefault();
    if (!ultimo) return setPaso(paso + 1);
    if (registro) {
      return guardar(() => {
        if (cobraHoy && !pago.recibido) throw new ErrorDeNegocio('Marca si ya recibiste el pago.');
        return repo.ocuparPuesto(puesto.numero, f, fechaLocal(), { codigo: registro.id, mismaPersona, metodo: cobraHoy && pago.recibido === 'si' ? pago.metodo : '' });
      }, onListo);
    }
    guardar(() => (contrato ? repo.editarContrato(contrato.id, f, visto) : repo.ocuparPuesto(puesto.numero, f)), onListo);
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={enviar}>
      {registro && <p className="text-suave -mt-3">Esto escribió el cliente. Corrige lo que haga falta.</p>}
      {!todo && <p className="text-suave -mt-3">Paso {paso + 1} de {PASOS.length}. {PASOS[paso]}.</p>}

      {ver(0) && (
        <>
          <Campo titulo="Placa">
            <input required autoFocus={!todo} autoCapitalize="characters" autoComplete="off" className="campo uppercase font-bold"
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
            <input required autoFocus={!todo} autoComplete="off" className="campo" value={f.nombre} onChange={poner('nombre')} />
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
          {cedulaAjena && (
            <div role="status" className="bg-alerta-claro rounded-[.8rem] px-3 py-2">
              <p>Esa cédula ya es de <strong>{duenoDeCedula.nombre}</strong>. Si aceptas, esta cuenta verá también los contratos y pagos anteriores de esa persona.</p>
              <Casilla marcada={mismaPersona} onCambiar={setMismaPersona}>Verifiqué que es la misma persona</Casilla>
            </div>
          )}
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
          <Opciones titulo="¿Cuándo paga?" valor={f.pagaAlFinal ? 'fin' : 'inicio'} opciones={[['inicio', 'Por adelantado'], ['fin', `Al terminar el ${f.duracion === 'mes' ? 'mes' : 'día'}`]]}
            onCambiar={v => setF(x => ({ ...x, pagaAlFinal: v === 'fin' }))} />
          {f.pagaAlFinal && (
            <Campo titulo="¿Qué socio lo aprobó?" ayuda="Es una excepción: lo normal es pagar por adelantado.">
              <input required autoComplete="off" maxLength={80} className="campo" value={f.aprobadoPor} onChange={poner('aprobadoPor')} />
            </Campo>
          )}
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

      {cobraHoy && (
        <div className="bg-piso rounded-2xl p-4 flex flex-col gap-4">
          <p>{registro.pago ? `El cliente dice que pagó por ${registro.pago}. Revisa que la plata haya llegado.` : 'El cliente no ha avisado que pagó.'}</p>
          <Opciones titulo={`¿Ya recibiste los ${formatoPesos(f.precio)}?`} valor={pago.recibido} opciones={[['si', 'Sí, ya llegó'], ['no', 'Todavía no']]} onCambiar={recibido => setPago(x => ({ ...x, recibido }))} />
          {pago.recibido === 'si' && <Opciones titulo="¿Cómo pagó?" valor={pago.metodo} opciones={MEDIOS} onCambiar={metodo => setPago(x => ({ ...x, metodo }))} />}
          {pago.recibido === 'no' && <p className="text-suave">La cuota queda por cobrar.</p>}
        </div>
      )}
      <MensajeError>{error}</MensajeError>
      <div className="flex gap-2">
        {!todo && paso > 0 && <button type="button" onClick={() => setPaso(paso - 1)} className="boton boton-secundario">Atrás</button>}
        <button disabled={guardando || (ver(2) && !!aviso && inicioConfirmado !== f.fechaInicio)} className="boton boton-principal flex-1">
          {guardando ? 'Guardando…' : contrato ? 'Guardar cambios' : registro ? 'Aceptar y entregar el puesto' : ultimo ? `Recibir por ${formatoPesos(f.precio)}` : 'Seguir'}
        </button>
      </div>
    </form>
  );
}
