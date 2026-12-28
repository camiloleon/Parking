import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import App from '../App';
import { sembrar } from './semilla';

await sembrar();
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <p className="bg-tinta text-white text-sm text-center px-4 py-2 md:pl-56">Demostración con datos inventados. Toca lo que quieras: nada se guarda.</p>
    <App />
  </StrictMode>,
);
