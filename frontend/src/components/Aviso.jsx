export default function Aviso({ titulo, texto, children }) {
  return (
    <div className="min-h-dvh flex items-center justify-center p-6">
      <div className="w-full max-w-sm flex flex-col gap-4">
        <h1 className="text-2xl font-extrabold leading-tight">{titulo}</h1>
        {texto && <p className="text-suave">{texto}</p>}
        {children}
      </div>
    </div>
  );
}
