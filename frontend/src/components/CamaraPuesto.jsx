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
function enlaceVimtag() {
  const dispositivo = navigator.userAgent;
  if (/android/i.test(dispositivo)) return { url: 'https://play.google.com/store/apps/details?id=com.vimtag.vimtaga', celular: true };
  if (/iphone|ipad|ipod/i.test(dispositivo)) return { url: 'https://apps.apple.com/app/id1025437540', celular: true };
  return { url: 'https://www.vimtag.com/device?hl=en', celular: false };
}

export default function CamaraPuesto({ puesto }) {
  const { repo } = useDatos();
  const [video, setVideo] = useState(puesto.video);
  const { guardando, error, guardar } = useGuardar();
  const vimtag = enlaceVimtag();
  const configurada = puesto.video || puesto.camara;

  function subirQR(e) {
    const archivo = e.target.files[0];
    if (archivo) guardar(async () => repo.guardarCamara(puesto.numero, await leerImagen(archivo)));
  }

  return (
    <>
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
          <p>Escanea este código desde la app Vimtag para agregar la cámara a ese celular.</p>
          <p className="text-suave text-sm">Al dueño del puesto dale la clave de invitado, no la de administrador: así puedes quitarle el acceso cuando se vaya.</p>
        </div>
      )}
      {!configurada && <p className="text-suave">Esta cámara todavía no está configurada. Sube el código QR que trae la cámara para tenerlo siempre a mano.</p>}
      <div className="flex flex-col gap-2">
        <a href={vimtag.url} target="_blank" rel="noopener noreferrer" className="boton boton-principal"><ExternalLink size={20} aria-hidden />Ver en Vimtag</a>
        <p className="text-sm text-suave">
          {vimtag.celular && 'En la tienda, toca Abrir. '}Ponle a cada cámara el nombre de su puesto en Vimtag (“Puesto {puesto.numero}”) para encontrarla rápido.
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
              <Campo titulo="Enlace del video" ayuda="Una dirección https:// que muestre la cámara en el navegador. Las Vimtag no la dan por sí solas: requiere un equipo encendido en el parqueadero.">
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
