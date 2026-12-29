import { useState } from 'react';
import { Banknote, Download, History, LogOut } from 'lucide-react';
import { signOut } from 'firebase/auth';
import Encabezado from '../components/Encabezado';
import { useGuardar } from '../components/useGuardar';
import { Campo, Icono, MensajeError } from '../components/ui';
import { auth } from '../firebase';
import { useDatos } from '../datos/contexto';
import { fechaLocal } from '../datos/dominio';

function descargar(nombre, contenido) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(contenido, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Lo que la versión anterior guardaba solo en este navegador. Nunca se borra.
function datosAnteriores() {
  try {
    const claves = Object.keys(localStorage).filter(k => k.startsWith('parkcontrol_') && k !== 'parkcontrol_config');
    return Object.fromEntries(claves.map(k => [k, localStorage.getItem(k)]));
  } catch {
    return {}; // El navegador tiene bloqueado el almacenamiento.
  }
}

export default function Mas() {
  const { datos } = useDatos();
  const [anteriores] = useState(datosAnteriores);
  const hoy = fechaLocal();
  return (
    <>
      <Encabezado titulo="Más" detalle="Copias y cuenta" />
      <div className="contenido -mt-10">
        <div className="tarjeta max-w-2xl divide-y divide-linea">
          <DatosDePago />
          <Ajuste icono={<Download size={22} />} titulo="Copia de seguridad"
            texto="Descarga clientes, carros, contratos, pagos, gastos y deudas en un archivo. Tiene datos personales: guárdalo en un lugar privado.">
            <button className="boton boton-principal" onClick={() => descargar(`parqueadero-${hoy}.json`, { fecha: hoy, version: 1, ...datos })}>Descargar copia</button>
          </Ajuste>
          {Object.keys(anteriores).length > 0 && (
            <Ajuste icono={<History size={22} />} titulo="Datos de la versión anterior"
              texto="Este navegador todavía tiene datos de la app vieja. Descárgalos antes de borrar el historial del navegador.">
              <button className="boton boton-secundario" onClick={() => descargar(`parqueadero-version-anterior-${hoy}.json`, anteriores)}>Descargar datos anteriores</button>
            </Ajuste>
          )}
          <Ajuste icono={<LogOut size={22} />} titulo="Tu cuenta" texto="Al cerrar la sesión, los datos siguen guardados.">
            <button className="boton boton-secundario" onClick={() => signOut(auth)}>Cerrar sesión</button>
          </Ajuste>
        </div>
      </div>
    </>
  );
}

function DatosDePago() {
  const { datos, repo } = useDatos();
  const guardado = datos.ajustes.find(a => a.id === 'cobro')?.texto || '';
  const [visto, setVisto] = useState(guardado);
  const [texto, setTexto] = useState(guardado);
  const { guardando, error, guardar } = useGuardar();
  return (
    <Ajuste icono={<Banknote size={22} />} titulo="Datos para pagar" texto="Se agregan a los recordatorios de WhatsApp, para que el cliente sepa a dónde pagar.">
      <form className="w-full flex flex-col items-start gap-3" onSubmit={e => { e.preventDefault(); guardar(() => repo.guardarDatosDePago(texto, visto), () => setVisto(texto)); }}>
        <Campo titulo="Cuenta o llave" ayuda="Por ejemplo: Nequi 300 000 0000, a nombre de Ana Ruiz">
          <input className="campo" maxLength={200} autoComplete="off" value={texto} onChange={e => setTexto(e.target.value)} />
        </Campo>
        <MensajeError>{error}</MensajeError>
        <button disabled={guardando || texto === visto} className="boton boton-secundario">{guardando ? 'Guardando…' : visto && texto === visto ? 'Guardado' : 'Guardar'}</button>
      </form>
    </Ajuste>
  );
}

function Ajuste({ icono, titulo, texto, children }) {
  return (
    <section className="p-5 flex gap-4">
      <Icono>{icono}</Icono>
      <div className="flex-1 min-w-0 flex flex-col items-start gap-3">
        <div>
          <h2 className="text-lg">{titulo}</h2>
          <p className="text-suave mt-0.5">{texto}</p>
        </div>
        {children}
      </div>
    </section>
  );
}
