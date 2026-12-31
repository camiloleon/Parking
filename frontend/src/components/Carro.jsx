import { useId } from 'react';

// Pinta el carro del color que se anotó, si se reconoce.
const PINTURA = [
  [/blanc/, '#eef1f2'], [/negr/, '#23292e'], [/roj/, '#c4352b'], [/vinotinto/, '#7c1f2d'], [/azul/, '#2f6fb5'], [/verde/, '#3c7d58'],
  [/amarill/, '#e6b422'], [/naranj/, '#db7428'], [/caf|marr/, '#76553f'], [/beige|crema|dorad/, '#cbb78e'], [/plat/, '#c3cbd0'], [/gris/, '#87939b'],
];
const pinturaDe = color => (PINTURA.find(([r]) => r.test((color || '').toLowerCase())) || [null, '#a3adb3'])[1];

const espejo = forma => <>{forma}<g transform="matrix(-1 0 0 1 60 0)">{forma}</g></>;

// Vista desde arriba, con el frente hacia arriba; "ancho" lo acuesta con el frente a la derecha.
export default function Carro({ color, tipo, ancho, className = '' }) {
  const id = useId().replace(/\W/g, '');
  const camioneta = tipo === 'camioneta';
  const cuerpo = camioneta
    ? 'M13 6Q30 1 47 6 54 9 55 20L56 104Q56 117 48 119 30 122 12 119 4 117 4 104L5 20Q6 9 13 6Z'
    : 'M16 7Q30 1 44 7 52 11 53.5 25L55 60 54.5 100Q54 114 45 118 30 122 15 118 6 114 5.5 100L5 60 6.5 25Q8 11 16 7Z';
  const pintura = pinturaDe(color);
  return (
    <svg viewBox={ancho ? '-2 -2 128 64' : '-2 -2 64 128'} className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".42" /><stop offset=".16" stopColor="#000" stopOpacity=".04" />
          <stop offset=".34" stopColor="#fff" stopOpacity=".3" /><stop offset=".62" stopColor="#fff" stopOpacity=".04" />
          <stop offset=".86" stopColor="#000" stopOpacity=".08" /><stop offset="1" stopColor="#000" stopOpacity=".45" />
        </linearGradient>
      </defs>
      <g transform={ancho ? 'matrix(0 1 -1 0 124 0)' : undefined}>
        <path d={cuerpo} fill="#000" opacity=".35" transform="translate(1.5 2.5)" />
        {espejo(<path d="M6 45Q-1 43 0 48 1 51 7 50Z" fill={pintura} stroke="#0c1317" strokeOpacity=".5" strokeWidth=".6" />)}
        <path d={cuerpo} fill={pintura} />
        <path d={cuerpo} fill={`url(#${id})`} stroke="#0c1317" strokeOpacity=".55" strokeWidth=".8" />
        {/* Capó y baúl */}
        {espejo(<path d="M15 41Q16 22 20 10" fill="none" stroke="#000" strokeOpacity=".25" strokeWidth=".9" />)}
        <path d={camioneta ? 'M13 116Q30 119 47 116' : 'M13 106Q30 111 47 106'} fill="none" stroke="#000" strokeOpacity=".28" strokeWidth=".9" />
        {/* Vidrios */}
        <path d="M10.5 45Q30 34 49.5 45L45 59Q30 54 15 59Z" fill="#17232a" />
        <path d="M13 45.500Q22 40.5 30 40.300L24 55.700Q19 56.3 16 57Z" fill="#fff" opacity=".16" />
        <path d={camioneta ? 'M14 106Q30 109 46 106L48.5 113Q30 116.5 11.5 113Z' : 'M16 88Q30 92 44 88L48 100Q30 106 12 100Z'} fill="#17232a" />
        {espejo(<path d={camioneta ? 'M8.5 49L13 62V102L8.5 109Z' : 'M9 50L13.5 62V87L9.5 97Z'} fill="#17232a" />)}
        {espejo(<path d={camioneta ? 'M8 74H13.500M8 90H13.5' : 'M8.5 74H14'} stroke={pintura} strokeWidth="1.8" />)}
        {/* Techo */}
        <path d={camioneta ? 'M16 62Q30 57 44 62V102Q30 105 16 102Z' : 'M16.5 62Q30 57 43.5 62V86Q30 89 16.5 86Z'} fill="#fff" opacity=".1" />
        {camioneta && espejo(<path d="M17.5 64V101" stroke="#0c1317" strokeOpacity=".55" strokeWidth="1.5" strokeLinecap="round" />)}
        {/* Luces */}
        {espejo(<path d="M8 20Q9 12 17 8.500L17.5 11.500Q12 14.5 10.5 21Z" fill="#fffbe6" stroke="#0c1317" strokeOpacity=".3" strokeWidth=".5" />)}
        {espejo(<path d="M7 107Q8 114.5 16 117L16.5 114.500Q10.5 112.5 9.5 106.500Z" fill="#e0382b" />)}
      </g>
    </svg>
  );
}
