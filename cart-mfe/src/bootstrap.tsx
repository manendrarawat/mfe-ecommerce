import React from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from '@shop/auth';
import CartApp from './CartApp';

const el = document.getElementById('root');
if (el) {
  createRoot(el).render(
    <React.StrictMode>
      <AuthProvider>
        <CartApp />
      </AuthProvider>
    </React.StrictMode>
  );
}
