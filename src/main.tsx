import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
import { initTheme } from './components/common/useTheme';
import { mirrorRouteToContainer } from './lib/flextudio-bridge';

mirrorRouteToContainer();
initTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
