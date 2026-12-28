import { useOutletContext } from 'react-router-dom';
import { Cctv, Plus, QrCode, Video } from 'lucide-react';
import { Placa } from '../components/ui';

export default function Camaras() {
  const { puestos, abrir } = useOutletContext();
  const listas = puestos.filter(p => p.video || p.camara).length;
  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-extrabold flex items-center gap-2"><Cctv size={28} aria-hidden />Cámaras</h1>
        <p className="text-suave">
          {listas === 0 ? 'Toca un puesto para guardar el código QR de su cámara.' : `${listas} de ${puestos.length} configuradas. Toca un puesto para ver su cámara.`}
        </p>
      </header>
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {puestos.map(p => {
          const lista = p.video || p.camara;
          const Icono = p.video ? Video : p.camara ? QrCode : Plus;
          return (
            <li key={p.numero}>
              <button onClick={() => abrir(p.numero, 'camara')}
                className={`w-full h-32 rounded-xl p-3 flex flex-col justify-between text-left ${lista ? 'bg-asfalto text-white hover:bg-[#2c343b]' : 'border-2 border-dashed border-[#8595a3] hover:bg-hoja'}`}>
                <span className="flex justify-between items-start w-full">
                  <span className="text-2xl font-extrabold leading-none">{p.numero}</span>
                  {p.contrato && <Placa placa={p.contrato.vehiculoId} className="text-sm" />}
                </span>
                <span>
                  {p.contrato && <span className="block truncate text-sm">{p.contrato.entrega?.camara ? `La ve ${p.cliente?.nombre}` : 'Sin compartir'}</span>}
                  <span className="flex items-center gap-2 font-semibold text-[.9375rem]">
                    <Icono size={20} aria-hidden />{p.video ? 'Ver en vivo' : p.camara ? 'Ver código QR' : 'Configurar'}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
