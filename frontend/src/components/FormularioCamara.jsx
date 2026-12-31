import { useState } from 'react';
import { useDatos } from '../datos/contexto';
import { TOTAL_PUESTOS } from '../datos/dominio';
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

const PUESTOS = Array.from({ length: TOTAL_PUESTOS }, (_, i) => i + 1);

export default function FormularioCamara({ camara, onListo }) {
  const { repo } = useDatos();
  const [visto] = useState(camara);
  const [f, setF] = useState(() => camara || { nombre: '', puestos: [], qr: '', video: '' });
  const { guardando, error, guardar } = useGuardar();
  const poner = campo => valor => setF(x => ({ ...x, [campo]: valor }));

  function elegirQR(e) {
    const archivo = e.target.files[0];
    if (archivo) guardar(async () => poner('qr')(await leerImagen(archivo)));
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); guardar(() => repo.guardarCamara(camara?.id, f, visto), onListo); }}>
      <Campo titulo="Nombre" ayuda="El mismo que tiene en Canny Cam. Por ejemplo: Entrada">
        <input required autoComplete="off" className="campo" value={f.nombre} onChange={e => poner('nombre')(e.target.value)} />
      </Campo>
      <fieldset>
        <legend className="font-semibold mb-1">¿Qué puestos ve?</legend>
        <div className="grid grid-cols-5 gap-2">
          {PUESTOS.map(n => {
            const marcado = f.puestos.includes(n);
            return (
              <label key={n} className={`min-h-12 grid place-items-center rounded-[.8rem] border-[1.5px] font-bold cursor-pointer has-focus-visible:outline-3 outline-marca outline-offset-2 ${marcado ? 'bg-marca border-marca text-white' : 'bg-white border-borde'}`}>
                <input type="checkbox" className="sr-only" checked={marcado}
                  onChange={() => poner('puestos')(marcado ? f.puestos.filter(x => x !== n) : [...f.puestos, n])} />
                {n}
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="flex items-center gap-3">
        {f.qr && <img src={f.qr} alt="Código QR de la cámara" className="size-20 object-contain border border-linea rounded-lg p-1 bg-white" />}
        <label className="boton boton-secundario flex-1 cursor-pointer has-focus-visible:outline-3 outline-marca">
          {f.qr ? 'Cambiar código QR' : 'Subir código QR (opcional)'}
          <input type="file" accept="image/*" className="sr-only" disabled={guardando} onChange={elegirQR} />
        </label>
      </div>
      <details open={!!camara?.video}>
        <summary className="min-h-11 flex items-center text-suave underline">Video en vivo dentro de esta app (avanzado)</summary>
        <Campo titulo="Enlace del video" ayuda="Una dirección https:// que muestre la cámara en el navegador. Canny Cam no documenta una: normalmente requiere un equipo encendido en el parqueadero.">
          <input type="url" className="campo" value={f.video} onChange={e => poner('video')(e.target.value)} />
        </Campo>
      </details>
      <MensajeError>{error}</MensajeError>
      <button disabled={guardando} className="boton boton-principal">{guardando ? 'Guardando…' : 'Guardar cámara'}</button>
    </form>
  );
}
