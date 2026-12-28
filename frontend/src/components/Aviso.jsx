export default function Aviso({ titulo, texto, children }) {
  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-6">
      <div className="w-full max-w-sm text-center flex flex-col gap-3">
        <h1 className="text-lg font-bold text-white">{titulo}</h1>
        {texto && <p className="text-sm text-gray-400">{texto}</p>}
        {children}
      </div>
    </div>
  );
}
