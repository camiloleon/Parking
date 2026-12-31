import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ChevronRight, Plus } from 'lucide-react';
import Encabezado from '../components/Encabezado';
import FormularioCamara from '../components/FormularioCamara';
import VistaCamara, { AccesoCamara } from '../components/VistaCamara';
import { Etiqueta, Hoja } from '../components/ui';
import { useDatos } from '../datos/contexto';
import { TOTAL_PUESTOS, camarasPorQuitar, textoPuestos } from '../datos/dominio';

export default function Camaras() {
  const { datos } = useDatos();
  const { puestos } = useOutletContext();
  const [abierta, setAbierta] = useState(null);
  const [editando, setEditando] = useState(false);
  const camaras = [...datos.camaras].sort((a, b) => (a.puestos[0] ?? 99) - (b.puestos[0] ?? 99));
  const camara = camaras.find(c => c.id === abierta);
  const sinCamara = puestos.filter(p => !p.camaras.length).map(p => p.numero);
  const cerrar = () => { setAbierta(null); setEditando(false); };

  return (
    <>
      <Encabezado titulo="Cámaras" detalle={camaras.length ? `${camaras.length} ${camaras.length === 1 ? 'cámara' : 'cámaras'}` : ''}
        accion={<button onClick={() => setEditando(true)} className="boton boton-placa focus-visible:outline-white"><Plus size={20} aria-hidden />Agregar cámara</button>} />
      <div className="contenido -mt-10 flex flex-col gap-4">
        {!camaras.length && <p className="tarjeta p-5">Agrega cada cámara una sola vez y marca los puestos que ve. Así sabrás a quién se la compartiste y cuándo quitarle el acceso.</p>}
        <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {camaras.map(c => {
            const conAcceso = datos.contratos.filter(x => x.camaras?.includes(c.id)).length;
            return (
              <li key={c.id}>
                <button onClick={() => setAbierta(c.id)} className="tarjeta w-full h-full overflow-hidden text-left hover:bg-marca-claro/40 transition-colors">
                  <MiniPatio puestos={c.puestos} />
                  <span className="flex items-center gap-3 p-4">
                    <span className="flex-1 min-w-0">
                      <span className="block font-titulo text-lg font-bold leading-tight">{c.nombre}</span>
                      <span className="block text-suave">{c.puestos.length ? `Ve ${textoPuestos(c.puestos)}` : 'No ve ningún puesto'}</span>
                    </span>
                    <Etiqueta tono={conAcceso ? 'marca' : 'neutro'}>{conAcceso === 0 ? 'Sin compartir' : `${conAcceso} ${conAcceso === 1 ? 'cliente' : 'clientes'}`}</Etiqueta>
                    <ChevronRight size={18} aria-hidden className="shrink-0 text-suave -ml-1" />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {camaras.length > 0 && sinCamara.length > 0 && <p className="text-suave px-1">Ninguna cámara ve {textoPuestos(sinCamara)}.</p>}
      </div>

      {editando ? (
        <Hoja titulo={camara ? `Editar ${camara.nombre}` : 'Agregar cámara'} onCerrar={cerrar}>
          <FormularioCamara camara={camara} onListo={() => setEditando(false)} />
        </Hoja>
      ) : camara && (
        <Hoja titulo={camara.nombre} onCerrar={cerrar}>
          <Detalle camara={camara} onEditar={() => setEditando(true)} />
        </Hoja>
      )}
    </>
  );
}

// El patio en pequeño, con los puestos que ve la cámara iluminados.
function MiniPatio({ puestos }) {
  return (
    <span aria-hidden className="grid grid-cols-10 gap-x-[3px] gap-y-3 bg-asfalto p-4">
      {Array.from({ length: TOTAL_PUESTOS }, (_, i) => (
        <span key={i} className={`h-9 rounded-[4px] grid place-items-center font-placa font-bold text-sm pt-0.5 ${puestos.includes(i + 1) ? 'bg-placa text-tinta' : 'bg-white/10 text-white/60'}`}>{i + 1}</span>
      ))}
    </span>
  );
}

function Detalle({ camara, onEditar }) {
  const { datos } = useDatos();
  const clientes = new Map(datos.clientes.map(c => [c.id, c]));
  const sobran = datos.contratos.filter(c => camarasPorQuitar(c, [camara]).length);
  const actuales = datos.contratos.filter(c => c.estado === 'activo' && camara.puestos.includes(c.puesto)).sort((a, b) => a.puesto - b.puesto);
  const grupo = (titulo, contratos) => contratos.length > 0 && (
    <section className="flex flex-col gap-3">
      <h3 className="text-lg">{titulo}</h3>
      {contratos.map(c => <AccesoCamara key={c.id} camara={camara} contrato={c} cliente={clientes.get(c.clienteId)} />)}
    </section>
  );
  return (
    <>
      <div className="rounded-2xl overflow-hidden"><MiniPatio puestos={camara.puestos} /></div>
      <div className="flex items-center justify-between gap-3">
        <p>{camara.puestos.length ? `Ve ${textoPuestos(camara.puestos)}.` : 'No ve ningún puesto.'}</p>
        <button onClick={onEditar} className="min-h-11 text-marca font-semibold underline">Editar</button>
      </div>
      <VistaCamara camara={camara} />
      {grupo('Quítales el acceso', sobran)}
      {grupo('Clientes de estos puestos', actuales)}
    </>
  );
}
