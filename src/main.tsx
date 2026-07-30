import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
// Self-hosted so the APK renders correct type with no network on first launch.
// Variable fonts: one woff2 per family per subset covers every weight we use.
// NOTE: these register the families as '… Variable' — see --ui/--mono in index.css.
import '@fontsource-variable/space-grotesk/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
