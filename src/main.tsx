import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';
import './kalvin/kalvin.css';
import { initSession } from './sync';
import { initInstall } from './install';

initInstall();
initSession();
document.documentElement.dataset.theme = (() => { try { return localStorage.getItem('kalvin.theme') || 'glass'; } catch { return 'glass'; } })();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
