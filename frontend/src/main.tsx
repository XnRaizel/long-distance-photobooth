import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App';
import { sound } from './lib/sound';
import './index.css';

// Browsers only allow audio after a user gesture: unlock it on the first tap/click.
window.addEventListener('pointerdown', () => sound.unlock(), { once: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
