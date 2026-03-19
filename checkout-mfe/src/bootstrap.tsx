import React from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from '@shop/auth';
import CheckoutApp from './CheckoutApp';

const el = document.getElementById('root');
if (el) {
  createRoot(el).render(
    <React.StrictMode>
      <AuthProvider>
        <CheckoutApp />
      </AuthProvider>
    </React.StrictMode>
  );
}
