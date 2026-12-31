import { createContext, createElement, useContext } from 'react';
import { MemoryRouter } from 'react-router-dom';

// La demostración no usa la dirección del navegador: aquí se dice dónde empieza.
export const Inicio = createContext('/');
export const Enrutador = ({ children }) => createElement(MemoryRouter, { initialEntries: [useContext(Inicio)] }, children);
