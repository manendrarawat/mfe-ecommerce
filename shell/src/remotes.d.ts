// ─── shell/src/remotes.d.ts ───────────────────────────────────────────
// TypeScript declarations for Module Federation remote imports.
// Without these, `import('productMFE/ProductApp')` causes TS errors.
// ─────────────────────────────────────────────────────────────────────

declare module 'productMFE/ProductApp' {
  import React from 'react';
  const ProductApp: React.FC;
  export default ProductApp;
}

declare module 'cartMFE/CartApp' {
  import React from 'react';
  const CartApp: React.FC;
  export default CartApp;
}

declare module 'checkoutMFE/CheckoutApp' {
  import React from 'react';
  const CheckoutApp: React.FC;
  export default CheckoutApp;
}
