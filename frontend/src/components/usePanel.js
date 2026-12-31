import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

// El puesto abierto vive en la dirección (?puesto=3): así el botón "atrás" del
// celular cierra la hoja en vez de sacar a la persona de la app.
export function usePanel() {
  const [params, setParams] = useSearchParams();
  const navegar = useNavigate();
  const { state } = useLocation();
  return {
    numero: Number(params.get('puesto')) || null,
    vista: params.get('ver') || 'ficha',
    abrir: (numero, vista) => setParams(vista ? { puesto: numero, ver: vista } : { puesto: numero }, { state: { desdeLaApp: true } }),
    cerrar: () => (state?.desdeLaApp ? navegar(-1) : setParams({}, { replace: true })),
  };
}
