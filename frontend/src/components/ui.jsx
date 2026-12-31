import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { formatoPesos, formatoPlaca } from '../datos/dominio';

export const Placa = ({ placa, className = '' }) => <span className={`placa ${className}`}>{formatoPlaca(placa)}</span>;

// Ventana sobre la página. <dialog> se encarga del foco, de Escape y del fondo.
export function Hoja({ titulo, onCerrar, children }) {
  const ref = useRef(null);
  const id = useId();
  // Con algo escrito, un toque fuera de la hoja no la cierra: se perdería.
  const escrito = useRef(false);
  useEffect(() => {
    const dialogo = ref.current;
    dialogo.showModal();
    return () => dialogo.close();
  }, []);
  // Al cambiar de paso dentro de la misma hoja, se vuelve arriba.
  useEffect(() => { ref.current.scrollTop = 0; }, [titulo]);
  return (
    <dialog ref={ref} className="panel" aria-labelledby={id}
      onCancel={e => { if (e.target === ref.current) { e.preventDefault(); onCerrar(); } }}
      onClose={e => { if (e.target === ref.current && !e.target.open) onCerrar(); }}
      onInput={() => { escrito.current = true; }}
      onMouseDown={e => { if (e.target === ref.current && !escrito.current) onCerrar(); }}>
      <div className="p-5 pb-8 md:p-6 flex flex-col gap-5">
        <header className="flex items-center justify-between gap-3">
          <h2 id={id} className="text-xl">{titulo}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="size-11 grid shrink-0 place-items-center rounded-full bg-piso text-suave hover:bg-linea">
            <X size={22} aria-hidden />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function Campo({ titulo, ayuda, children }) {
  return (
    <label className="block">
      <span className="block font-semibold mb-1">{titulo}</span>
      {children}
      {ayuda && <span className="block text-sm text-suave mt-1">{ayuda}</span>}
    </label>
  );
}

// Muestra $70.000 mientras se escribe y entrega solo el número.
export function CampoDinero({ valor, onCambiar, ...props }) {
  return (
    <input {...props} inputMode="numeric" autoComplete="off" className="campo" value={valor === '' ? '' : formatoPesos(valor)}
      onChange={e => { const n = e.target.value.replace(/\D/g, ''); onCambiar(n === '' ? '' : Number(n)); }} />
  );
}

export function Opciones({ titulo, valor, opciones, onCambiar, disabled }) {
  const nombre = useId();
  return (
    <fieldset disabled={disabled}>
      <legend className="font-semibold mb-1">{titulo}</legend>
      <div className="flex flex-wrap gap-2">
        {opciones.map(([v, texto]) => (
          <label key={v} className={`flex-1 min-h-12 px-3 grid place-items-center text-center rounded-[.8rem] border-[1.5px] font-semibold has-focus-visible:outline-3 outline-marca outline-offset-2 ${
            disabled ? 'opacity-60' : 'cursor-pointer'} ${valor === v ? 'bg-marca border-marca text-white' : 'bg-white border-borde'}`}>
            <input type="radio" name={nombre} className="sr-only" checked={valor === v} onChange={() => onCambiar(v)} />
            {texto}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Casilla({ marcada, onCambiar, children }) {
  return (
    <label className="flex items-center gap-3 min-h-12 cursor-pointer">
      <input type="checkbox" checked={marcada} onChange={e => onCambiar(e.target.checked)} className="size-6 shrink-0 accent-marca" />
      <span className="flex-1 min-w-0">{children}</span>
    </label>
  );
}

export function Cantidad({ titulo, ayuda, valor, onCambiar, max = 9 }) {
  const boton = 'boton boton-secundario w-12 px-0 text-xl';
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="font-semibold">{titulo}</p>
        {ayuda && <p className="text-sm text-suave">{ayuda}</p>}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button type="button" className={boton} disabled={valor <= 0} aria-label={`Menos: ${titulo}`} onClick={() => onCambiar(valor - 1)}>−</button>
        <output className="w-9 text-center text-xl font-bold">{valor}</output>
        <button type="button" className={boton} disabled={valor >= max} aria-label={`Más: ${titulo}`} onClick={() => onCambiar(valor + 1)}>+</button>
      </div>
    </div>
  );
}

export const MensajeError = ({ children }) => (children
  ? <p role="alert" className="bg-alerta-claro text-alerta font-semibold rounded-[.8rem] px-3 py-2">{children}</p> : null);

export const Vacio = ({ children }) => <p className="text-suave py-8 px-4 text-center">{children}</p>;

export const Lista = ({ children }) => <ul className="divide-y divide-linea">{children}</ul>;

// Bloque blanco con título; todas las páginas se arman con estos.
export function Tarjeta({ titulo, detalle, children, className = '' }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`tarjeta overflow-hidden ${className}`}>
      <div className="px-5 pt-4 pb-2 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id={id} className="text-lg">{titulo}</h2>
        {detalle && <p className="text-sm text-suave">{detalle}</p>}
      </div>
      {children}
    </section>
  );
}

const TONOS = {
  bien: 'bg-bien-claro text-bien', alerta: 'bg-alerta-claro text-alerta', aviso: 'bg-aviso-claro text-aviso', marca: 'bg-marca-claro text-marca', neutro: 'bg-piso text-suave',
};

export const Icono = ({ tono = 'marca', children }) => <span aria-hidden className={`size-11 shrink-0 grid place-items-center rounded-xl ${TONOS[tono]}`}>{children}</span>;

export const Etiqueta = ({ tono = 'neutro', children }) => <span className={`inline-block rounded-md px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${TONOS[tono]}`}>{children}</span>;
