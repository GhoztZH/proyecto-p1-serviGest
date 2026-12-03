import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './shared/styles/app.css';
import { aplicarTemaInicial } from './shared/hooks/useTema';
import App from './App';

aplicarTemaInicial();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
