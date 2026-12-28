export default function Modal({ titulo, children }) {
  return (
    <div className="fixed inset-0 bg-black/70 z-50 overflow-y-auto">
      <div className="min-h-full flex items-center justify-center p-4">
        <div role="dialog" aria-modal="true" aria-label={titulo}
          className="bg-gray-900 border border-gray-700 rounded-2xl p-6 w-full max-w-sm flex flex-col gap-4">
          <h2 className="text-white font-bold text-lg">{titulo}</h2>
          {children}
        </div>
      </div>
    </div>
  );
}
