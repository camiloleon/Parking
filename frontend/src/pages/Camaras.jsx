import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Cctv, ChevronRight, Plus } from 'lucide-react';
import FormularioCamara from '../components/FormularioCamara';
import VistaCamara, { AccesoCamara } from '../components/VistaCamara';
import { Hoja } from '../components/ui';
import { useDatos } from '../datos/contexto';
import { camarasPorQuitar, textoPuestos } from '../datos/dominio';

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
    <div className="flex flex-col gap-5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Cámaras</h1>
        <button onClick={() => setEditando(true)} className="boton boton-principal"><Plus size={20} aria-hidden />Agregar cámara</button>
      </header>
      {!camaras.length && <p className="text-suave">Agrega cada cámara una sola vez y marca los puestos que ve. Así sabrás a quién se la compartiste y cuándo quitarle el acceso.</p>}
      <ul className="grid sm:grid-cols-2 gap-3">
        {camaras.map(c => {
          const conAcceso = datos.contratos.filter(x => x.camaras?.includes(c.id)).length;
          return (
            <li key={c.id}>
              <button onClick={() => setAbierta(c.id)} className="w-full min-h-28 rounded-xl p-4 flex items-center gap-4 text-left bg-asfalto text-white hover:bg-[#2c343b]">
                <Cctv size={36} aria-hidden className="shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-lg font-extrabold leading-tight">{c.nombre}</span>
                  <span className="block">{c.puestos.length ? `Ve ${textoPuestos(c.puestos)}` : 'No ve ningún puesto'}</span>
                  <span className="block text-sm">{conAcceso === 0 ? 'Sin compartir' : `Compartida con ${conAcceso} ${conAcceso === 1 ? 'cliente' : 'clientes'}`}</span>
                </span>
                <ChevronRight aria-hidden className="shrink-0" />
              </button>
            </li>
          );
        })}
      </ul>
      {camaras.length > 0 && sinCamara.length > 0 && <p className="text-suave">Ninguna cámara ve {textoPuestos(sinCamara)}.</p>}

      {editando ? (
        <Hoja titulo={camara ? `Editar ${camara.nombre}` : 'Agregar cámara'} onCerrar={cerrar}>
          <FormularioCamara camara={camara} onListo={() => setEditando(false)} />
        </Hoja>
      ) : camara && (
        <Hoja titulo={camara.nombre} onCerrar={cerrar}>
          <Detalle camara={camara} onEditar={() => setEditando(true)} />
        </Hoja>
      )}
    </div>
  );
}

function Detalle({ camara, onEditar }) {
  const { datos } = useDatos();
  const clientes = new Map(datos.clientes.map(c => [c.id, c]));
  const sobran = datos.contratos.filter(c => camarasPorQuitar(c, [camara]).length);
  const actuales = datos.contratos.filter(c => c.estado === 'activo' && camara.puestos.includes(c.puesto)).sort((a, b) => a.puesto - b.puesto);
  const grupo = (titulo, contratos) => contratos.length > 0 && (
    <section className="flex flex-col gap-3">
      <h3 className="text-lg font-extrabold">{titulo}</h3>
      {contratos.map(c => <AccesoCamara key={c.id} camara={camara} contrato={c} cliente={clientes.get(c.clienteId)} />)}
    </section>
  );
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <p>{camara.puestos.length ? `Ve ${textoPuestos(camara.puestos)}.` : 'No ve ningún puesto.'}</p>
        <button onClick={onEditar} className="min-h-11 text-senal font-semibold underline">Editar</button>
      </div>
      <VistaCamara camara={camara} />
      {grupo('Quítales el acceso', sobran)}
      {grupo('Clientes de estos puestos', actuales)}
    </>
  );
}
