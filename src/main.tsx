import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
// Self-hosted so the APK renders correct type with no network on first launch.
// Variable fonts: one woff2 per family per subset covers every weight we use.
// NOTE: these register the families as '… Variable' — see --ui/--mono in index.css.
import '@fontsource-variable/space-grotesk/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import './index.css';

// Belt and braces. If an SW-bearing bundle ever lands in the WebView, its cache would
// outlive the APK update that replaced the assets and there'd be no user-facing way to
// clear it. Nothing registers a service worker natively, so this only ever cleans up a
// mistake — and it's eliminated from the web build, where the SW is wanted.
if (__NATIVE__ && 'serviceWorker' in navigator) {
  void navigator.serviceWorker
    .getRegistrations()
    .then((regs) => Promise.all(regs.map((r) => r.unregister())))
    .catch(() => undefined);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
