import { ExternalLink } from 'lucide-react';
import { useDatos } from '../datos/contexto';
import { textoPuestos } from '../datos/dominio';
import { useGuardar } from './useGuardar';
import { MensajeError } from './ui';

// La web no puede abrir otra app directamente. La página de la tienda sí muestra
// el botón "Abrir" cuando ya está instalada, y si no, permite instalarla.
function enlaceCannyCam() {
  const dispositivo = navigator.userAgent;
  if (/android/i.test(dispositivo)) return 'https://play.google.com/store/apps/details?id=com.ficam.ficama';
  if (/iphone|ipad|ipod/i.test(dispositivo)) return 'https://apps.apple.com/app/id1533623272';
  return null;
}

// La cámara y cómo abrirla.
export default function VistaCamara({ camara }) {
  const cannyCam = enlaceCannyCam();
  return (
    <div className="flex flex-col gap-4">
      {camara.video && (
        <>
          <iframe src={camara.video} title={`Video en vivo de ${camara.nombre}`} className="w-full aspect-video rounded-xl bg-asfalto"
            allow="autoplay; fullscreen" allowFullScreen referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin" />
          <a href={camara.video} target="_blank" rel="noopener noreferrer" className="boton boton-secundario"><ExternalLink size={20} aria-hidden />Abrir en pantalla completa</a>
        </>
      )}
      <div className="flex flex-col gap-2">
        {cannyCam && <a href={cannyCam} target="_blank" rel="noopener noreferrer" className="boton boton-secundario"><ExternalLink size={20} aria-hidden />Ver en Canny Cam</a>}
        <p className="text-sm text-suave">
          {cannyCam ? 'En la tienda, toca Abrir. ' : 'Para verla en vivo, usa Canny Cam en el celular. '}
          Búscala allá como “{camara.nombre}”: conviene ponerle el mismo nombre.
        </p>
      </div>
      {camara.qr && (
        <details>
          <summary className="font-semibold min-h-11 flex items-center text-marca underline">Código QR</summary>
          <div className="flex flex-col items-center gap-3 text-center pt-2">
            <img src={camara.qr} alt={`Código QR de la cámara ${camara.nombre}`} className="w-56 h-56 object-contain border border-linea rounded-xl p-2 bg-white" />
            <p className="text-sm text-suave">Es para agregar la cámara a tu propio Canny Cam. A los clientes no les des este código: compárteles la cámara, y así puedes quitarles el acceso.</p>
          </div>
        </details>
      )}
    </div>
  );
}

// Anota si a un cliente ya se le compartió esta cámara.
export function AccesoCamara({ camara, contrato, cliente }) {
  const { repo } = useDatos();
  const { guardando, error, guardar } = useGuardar();
  const tiene = !!contrato.camaras?.includes(camara.id);
  const vecinos = camara.puestos.filter(n => n !== contrato.puesto);
  return (
    <section className={`rounded-xl p-4 flex flex-col gap-3 ${tiene ? 'bg-bien-claro' : 'bg-piso'}`}>
      <p>
        <strong>{cliente?.nombre}</strong> {tiene ? 'tiene acceso a esta cámara.' : 'no tiene acceso a esta cámara.'}
        {!tiene && vecinos.length > 0 && ` Si se la compartes, también verá ${textoPuestos(vecinos)}.`}
      </p>
      <MensajeError>{error}</MensajeError>
      <button disabled={guardando} className="boton bg-white text-marca hover:bg-marca-claro" onClick={() => guardar(() => repo.marcarCamara(contrato.id, camara.id, !tiene))}>
        {tiene ? 'Ya le quité el acceso' : 'Ya se la compartí'}
      </button>
    </section>
  );
}
