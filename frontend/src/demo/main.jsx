import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import Demo from './Demo';
import { sembrar } from './semilla';

await sembrar();
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Demo />
  </StrictMode>,
);
