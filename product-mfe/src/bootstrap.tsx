// Standalone bootstrap — only used when running product-mfe in isolation
// (not needed when loaded by Shell via Module Federation)
import React from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from '@shop/auth';
import ProductApp from './ProductApp';

const el = document.getElementById('root');
if (el) {
  createRoot(el).render(
    <React.StrictMode>
      <AuthProvider>
        <ProductApp />
      </AuthProvider>
    </React.StrictMode>
  );
}
