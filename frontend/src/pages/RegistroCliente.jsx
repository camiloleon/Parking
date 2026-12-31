import { useEffect, useMemo, useRef, useState } from 'react';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { Check, LogOut, MessageCircle } from 'lucide-react';
import Aviso from '../components/Aviso';
import Encabezado from '../components/Encabezado';
import { useGuardar } from '../components/useGuardar';
import { Campo, Casilla, MensajeError, Opciones, Placa } from '../components/ui';
import { MEDIOS, NOMBRE, enlaceWhatsApp, fechaCorta, formatoPesos, formatoPlaca, primeraCuotaDesde } from '../datos/dominio';
import { RAIZ } from '../datos/repositorio';
import { crearRepositorioCliente } from '../datos/repositorioCliente';
import { auth, db } from '../firebase';

// El cliente abre el enlace, acepta el valor, escribe sus datos y avisa el
// pago. Queda a la espera de que un administrador lo reciba.
export default function RegistroCliente({ codigo, sesion, onAceptado }) {
  const { uid, correo } = sesion;
  const [registro, setRegistro] = useState(undefined);
  const [error, setError] = useState('');
  const repo = useMemo(() => crearRepositorioCliente(db, { uid, correo }), [uid, correo]);
  const alAceptar = useRef(onAceptado);
  useEffect(() => { alAceptar.current = onAceptado; });

  useEffect(() => {
    const ref = doc(db, `${RAIZ}/registros/${codigo}`);
    let cancelar = null;
    let vigente = true;
    const fallar = e => { console.error(e); if (vigente) setError(e.code === 'permission-denied' ? 'permiso' : 'red'); };
    // Se lee una vez antes de escuchar: si las reglas rechazan una escucha recién
    // abierta, Firestore puede quedar inservible hasta recargar la página.
    getDoc(ref).then(() => {
      if (!vigente) return;
      cancelar = onSnapshot(ref, { includeMetadataChanges: true }, s => {
        if (!s.exists() && s.metadata.fromCache) return;
        setRegistro(s.data() || null);
        if (s.data()?.estado === 'aceptado') alAceptar.current();
      }, fallar);
    }).catch(fallar);
    return () => { vigente = false; cancelar?.(); };
  }, [codigo]);
  // La hora de llegada basta para saber si el enlace venció.
  const [llegada] = useState(() => Date.now());

  const cuenta = <button onClick={() => signOut(auth)} className="boton boton-secundario">Usar otra cuenta</button>;
  if (error === 'red') return <Aviso titulo="Sin conexión" texto="Revisa tu internet y vuelve a cargar la página." />;
  if (error || registro === null || registro?.estado === 'anulado' || (registro?.estado === 'abierto' && registro.venceEn <= llegada)) {
    return <Aviso titulo="Este enlace ya no sirve" texto="Ya se usó con otra cuenta, se anuló o venció. Pide uno nuevo al administrador.">{cuenta}</Aviso>;
  }
  if (!registro || registro.estado === 'aceptado') return <Aviso titulo="Cargando…" />;
  return (
    <>
      <Encabezado titulo={`Puesto ${registro.puesto}`} detalle={NOMBRE}
        accion={<button onClick={() => signOut(auth)} className="min-h-11 flex items-center gap-2 font-semibold focus-visible:outline-placa"><LogOut size={20} aria-hidden />Salir</button>} />
      <main className="contenido -mt-10 pb-12">
        <div className="tarjeta max-w-xl mx-auto p-5"><Contenido registro={registro} codigo={codigo} repo={repo} correo={correo} /></div>
      </main>
    </>
  );
}

function Contenido({ registro, codigo, repo, correo }) {
  const [corrigiendo, setCorrigiendo] = useState(false);
  if (registro.estado === 'abierto' || corrigiendo) return <Formulario registro={registro} correo={correo} onGuardar={f => repo.llenarRegistro(codigo, f)} onListo={() => setCorrigiendo(false)} />;
  return <Enviado registro={registro} onPago={m => repo.avisarPago(codigo, m)} onCorregir={() => setCorrigiendo(true)} />;
}

function Formulario({ registro, correo, onGuardar, onListo }) {
  const { tarifas, datos, fechaInicio } = registro;
  const [f, setF] = useState(datos || { nombre: '', telefono: '', cedula: '', placa: '', tipo: '', color: '' });
  const proximo = registro.proximos?.[f.tipo];
  const [acepta, setAcepta] = useState(false);
  const { guardando, error, guardar } = useGuardar();
  const poner = campo => e => setF(x => ({ ...x, [campo]: e.target.value }));
  return (
    <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); guardar(() => onGuardar(f), onListo); }}>
      <div>
        <h2 className="text-xl">Regístrate</h2>
        <p className="text-suave">Entraste como <span className="break-all">{correo}</span>. Con esta cuenta verás después tu puesto y tus pagos.</p>
      </div>
      <Opciones titulo="Tu vehículo" valor={f.tipo} onCambiar={tipo => setF(x => ({ ...x, tipo }))}
        opciones={[['auto', 'Automóvil'], ['camioneta', 'Camioneta']].map(([t, texto]) => [t, <span key={t} className="py-1.5">{texto}<span className="block text-sm font-medium">{formatoPesos(tarifas[t])} al mes</span></span>])} />
      <Campo titulo="Placa"><input required autoCapitalize="characters" autoComplete="off" maxLength={10} className="campo uppercase font-bold" value={f.placa} onChange={poner('placa')} /></Campo>
      <Campo titulo="Color y marca" ayuda="Por ejemplo: rojo, Mazda 3"><input required maxLength={60} className="campo" value={f.color} onChange={poner('color')} /></Campo>
      <Campo titulo="Tu nombre"><input required autoComplete="name" maxLength={80} className="campo" value={f.nombre} onChange={poner('nombre')} /></Campo>
      <Campo titulo="Celular"><input required type="tel" autoComplete="tel-national" maxLength={20} className="campo" value={f.telefono} onChange={poner('telefono')} /></Campo>
      <Campo titulo="Cédula (opcional)"><input inputMode="numeric" autoComplete="off" maxLength={20} className="campo" value={f.cedula} onChange={poner('cedula')} /></Campo>
      {f.tipo && <p className="bg-marca-claro rounded-xl px-4 py-3">Pagas <strong>{formatoPesos(tarifas[f.tipo])} cada mes, por adelantado</strong>, desde el {fechaCorta(fechaInicio)}.{proximo && <> Pasa a <strong>{formatoPesos(proximo.valor)}</strong> desde tu cuota del {fechaCorta(primeraCuotaDesde({ fechaInicio, duracion: 'mes' }, proximo.desde))}.</>}</p>}
      <Casilla marcada={acepta} onCambiar={setAcepta}>Acepto el valor, y que {NOMBRE} guarde mis datos para administrar el puesto.</Casilla>
      <MensajeError>{error}</MensajeError>
      <button disabled={guardando || !acepta || !f.tipo} className="boton boton-principal">{guardando ? 'Enviando…' : 'Aceptar y registrarme'}</button>
    </form>
  );
}

function Enviado({ registro, onPago, onCorregir }) {
  const { datos, tarifas, pago, comoPagar, contacto, puesto } = registro;
  const [metodo, setMetodo] = useState(pago || 'nequi');
  const { guardando, error, guardar } = useGuardar();
  const valor = formatoPesos(tarifas[datos.tipo]);
  const aviso = enlaceWhatsApp(contacto, `Hola, soy ${datos.nombre}. Ya me registré para el puesto ${puesto}, placa ${formatoPlaca(datos.placa)}${pago ? `, y pagué ${valor} por ${pago}` : ''}.`);
  return (
    <div className="flex flex-col gap-5">
      <div role="status">
        <h2 className="text-xl flex items-center gap-2"><span aria-hidden className="size-8 grid place-items-center rounded-full bg-bien text-white"><Check size={18} /></span>Recibimos tu registro</h2>
        <p className="text-suave mt-1">Un administrador lo revisa y te entrega la llave. Después verás aquí mismo tu puesto y tu estado de cuenta.</p>
      </div>
      <p><Placa placa={datos.placa} className="text-lg mr-2" />{datos.nombre}, {datos.color}</p>
      {pago
        ? <p className="bg-bien-claro rounded-xl px-4 py-3"><strong>Avisaste que pagaste {valor} por {pago}.</strong> El administrador confirma cuando vea la plata.</p>
        : (
          <form className="bg-piso rounded-2xl p-4 flex flex-col gap-4" onSubmit={e => { e.preventDefault(); guardar(() => onPago(metodo)); }}>
            <div>
              <h3 className="text-lg">Paga tu primer mes: {valor}</h3>
              {comoPagar ? <p>Puedes pagar así: <strong className="select-all">{comoPagar}</strong></p> : <p>Pregúntale al administrador cómo pagar.</p>}
            </div>
            <Opciones titulo="¿Cómo pagaste?" valor={metodo} opciones={MEDIOS} onCambiar={setMetodo} />
            <MensajeError>{error}</MensajeError>
            <button disabled={guardando} className="boton boton-principal">{guardando ? 'Enviando…' : 'Ya pagué'}</button>
          </form>
        )}
      {aviso && <a href={aviso} target="_blank" rel="noopener noreferrer" className="boton boton-secundario"><MessageCircle size={20} aria-hidden />Avisar por WhatsApp</a>}
      <button onClick={onCorregir} className="min-h-11 self-start text-sm text-suave underline">Corregir mis datos</button>
    </div>
  );
}
