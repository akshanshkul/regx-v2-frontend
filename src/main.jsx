import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { Provider } from 'react-redux';
import store from './store';

// Keep the PWA cache out of Vite development, where stale module responses can
// break HMR and module exports. Remove registrations left by earlier dev runs.
if ('serviceWorker' in navigator && import.meta.env.DEV) {
  navigator.serviceWorker.getRegistrations()
    .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
    .catch((err) => {
      console.warn('Development service worker cleanup failed:', err);
    });

  if ('caches' in window) {
    caches.keys()
      .then((cacheNames) => Promise.all(
        cacheNames
          .filter((name) => name.startsWith('regx-pwa-'))
          .map((name) => caches.delete(name))
      ))
      .catch((err) => {
        console.warn('Development PWA cache cleanup failed:', err);
      });
  }
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('PWA service worker registration failed:', err);
    });
  });
}

// React.StrictMode is intentionally not used here. In development it mounts,
// unmounts and remounts every component, which runs each useEffect twice and
// made every GET fire twice in the network tab. It never did this in a
// production build, but the duplicate dev requests were not worth the noise.
ReactDOM.createRoot(document.getElementById('root')).render(
  <Provider store={store}>
    <HelmetProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </HelmetProvider>
  </Provider>,
);

