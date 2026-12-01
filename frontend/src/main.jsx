import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './app/App.jsx';
import { AuthProvider } from './app/AuthProvider.jsx';
import './styles/index.css';

document.addEventListener('invalid', ({ target }) => {
  const validity = target.validity;
  if (!validity) return;
  let message = 'Ingresá un valor válido.';
  if (validity.valueMissing) message = 'Completá este campo.';
  else if (validity.typeMismatch && target.type === 'email') message = 'Ingresá un correo electrónico válido.';
  else if (validity.tooShort) message = `Ingresá al menos ${target.minLength} caracteres.`;
  else if (validity.rangeUnderflow) message = `Ingresá un valor mayor o igual a ${target.min}.`;
  else if (validity.rangeOverflow) message = `Ingresá un valor menor o igual a ${target.max}.`;
  else if (validity.stepMismatch) message = 'Ingresá un número entero.';
  target.setCustomValidity(message);
}, true);

document.addEventListener('input', ({ target }) => {
  if (target.validity?.customError) target.setCustomValidity('');
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
