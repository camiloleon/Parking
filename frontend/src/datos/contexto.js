import { createContext, useContext } from 'react';

export const ContextoDatos = createContext(null);
export const useDatos = () => useContext(ContextoDatos);
