// Franja superior de cada sección. El contenido que sigue se monta un poco sobre ella.
export default function Encabezado({ titulo, detalle, accion, children }) {
  return (
    <header className="bg-marca-fuerte text-white">
      <div className="contenido pt-5 pb-16 md:pt-8 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3 min-h-12">
          <div>
            <h1 className="text-2xl md:text-[1.75rem]">{titulo}</h1>
            {detalle && <p className="text-white/75 first-letter:uppercase">{detalle}</p>}
          </div>
          {accion}
        </div>
        {children}
      </div>
    </header>
  );
}

// Una cifra con su nombre, para la franja superior.
export const Dato = ({ titulo, children, className = '' }) => (
  <div className={`min-w-0 ${className}`}>
    <dt className="text-sm text-white/75 leading-tight">{titulo}</dt>
    <dd className="cifra text-lg max-[359px]:text-base sm:text-2xl mt-1">{children}</dd>
  </div>
);
