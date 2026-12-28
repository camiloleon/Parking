import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useDatos } from '../datos/contexto';
import { useGuardar } from './useGuardar';
import { Campo, MensajeError } from './ui';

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

// La web no puede abrir otra app directamente. La página de la tienda sí muestra
// el botón "Abrir" cuando ya está instalada, y si no, permite instalarla.
function enlaceCannyCam() {
  const dispositivo = navigator.userAgent;
  if (/android/i.test(dispositivo)) return 'https://play.google.com/store/apps/details?id=com.ficam.ficama';
  if (/iphone|ipad|ipod/i.test(dispositivo)) return 'https://apps.apple.com/app/id1533623272';
  return null;
}

export default function CamaraPuesto({ puesto }) {
  const { repo } = useDatos();
  const [video, setVideo] = useState(puesto.video);
  const { guardando, error, guardar } = useGuardar();
  const cannyCam = enlaceCannyCam();
  const configurada = puesto.video || puesto.camara;

  function subirQR(e) {
    const archivo = e.target.files[0];
    if (archivo) guardar(async () => repo.guardarCamara(puesto.numero, await leerImagen(archivo)));
  }

  const compartida = !!puesto.contrato?.entrega?.camara;

  return (
    <>
      {puesto.contrato && (
        <section className={`rounded-xl p-4 flex flex-col gap-3 ${compartida ? 'bg-bien-claro' : 'bg-piso'}`}>
          <p><strong>{puesto.cliente?.nombre}</strong> {compartida ? 'tiene acceso a esta cámara.' : 'todavía no tiene acceso. Compártesela desde Canny Cam y anótalo aquí.'}</p>
          <button disabled={guardando} className={`boton ${compartida ? 'boton-secundario' : 'boton-principal'}`}
            onClick={() => guardar(() => repo.marcarCamara(puesto.contrato.id, !compartida))}>
            {compartida ? 'Ya le quité el acceso' : 'Ya se la compartí'}
          </button>
        </section>
      )}
      {puesto.video && (
        <div className="flex flex-col gap-2">
          <iframe src={puesto.video} title={`Video en vivo del puesto ${puesto.numero}`} className="w-full aspect-video rounded-xl bg-asfalto"
            allow="autoplay; fullscreen" allowFullScreen referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin" />
          <a href={puesto.video} target="_blank" rel="noopener noreferrer" className="boton boton-secundario"><ExternalLink size={20} aria-hidden />Abrir en pantalla completa</a>
        </div>
      )}
      {puesto.camara && (
        <div className="flex flex-col items-center gap-3 text-center">
          <img src={puesto.camara} alt={`Código QR de la cámara del puesto ${puesto.numero}`} className="w-56 h-56 object-contain border border-linea rounded-xl p-2 bg-white" />
          <p>Escanea este código desde Canny Cam para agregar la cámara a ese celular.</p>
          <p className="text-suave text-sm">Este código es para ti. Al dueño del puesto compártele la cámara desde Canny Cam: así puedes quitarle el acceso cuando se vaya.</p>
        </div>
      )}
      {!configurada && <p className="text-suave">Esta cámara todavía no está configurada. Sube el código QR que trae la cámara para tenerlo siempre a mano.</p>}
      <div className="flex flex-col gap-2">
        {cannyCam && <a href={cannyCam} target="_blank" rel="noopener noreferrer" className="boton boton-secundario"><ExternalLink size={20} aria-hidden />Ver en Canny Cam</a>}
        <p className="text-sm text-suave">
          {cannyCam ? 'En la tienda, toca Abrir. ' : 'Para ver esta cámara en vivo, usa Canny Cam en el celular. '}
          Ponle a cada cámara el nombre de su puesto en Canny Cam (“Puesto {puesto.numero}”) para encontrarla rápido.
        </p>
      </div>

      <details open={!configurada} className="border-t border-linea pt-3">
        <summary className="font-semibold min-h-11 flex items-center text-senal underline">Configurar cámara</summary>
        <div className="flex flex-col gap-5 pt-2">
          <label className={`boton boton-secundario cursor-pointer has-focus-visible:outline-3 outline-senal ${guardando ? 'opacity-50' : ''}`}>
            {puesto.camara ? 'Cambiar código QR' : 'Subir código QR'}
            <input type="file" accept="image/*" className="sr-only" disabled={guardando} onChange={subirQR} />
          </label>
          <details open={!!puesto.video}>
            <summary className="min-h-11 flex items-center text-suave underline">Video en vivo dentro de esta app (avanzado)</summary>
            <form className="flex flex-col gap-3 pt-2" onSubmit={e => { e.preventDefault(); guardar(() => repo.guardarVideo(puesto.numero, video)); }}>
              <Campo titulo="Enlace del video" ayuda="Una dirección https:// que muestre la cámara en el navegador. Canny Cam no documenta una: normalmente requiere un equipo encendido en el parqueadero.">
                <input type="url" className="campo" value={video} onChange={e => setVideo(e.target.value)} />
              </Campo>
              <button disabled={guardando || video === puesto.video} className="boton boton-principal">Guardar enlace</button>
            </form>
          </details>
        </div>
      </details>
      <MensajeError>{error}</MensajeError>
    </>
  );
}
