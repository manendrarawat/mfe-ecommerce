# Setup Guide

## Prerequisites

- Node.js 18+ 
- Yarn (`npm install -g yarn`)

## Step-by-step

### 1. Install dependencies

```bash
cd mfe-ecommerce
yarn install
```

Yarn workspaces will hoist shared deps and link `@shop/*` packages automatically.

### 2. Start all apps (4 terminals or use concurrently)

**Option A — All at once:**
```bash
yarn start
```

**Option B — Each app individually:**
```bash
# Terminal 1 — Shell (Host) on :3000
yarn workspace shell start

# Terminal 2 — Product MFE (Remote) on :3001  
yarn workspace product-mfe start

# Terminal 3 — Cart MFE (Remote) on :3002
yarn workspace cart-mfe start

# Terminal 4 — Checkout MFE (Remote) on :3003
yarn workspace checkout-mfe start
```

### 3. Open the app

```
http://localhost:3000
```

Each MFE can also run standalone:
- http://localhost:3001 → Product catalog only
- http://localhost:3002 → Cart only  
- http://localhost:3003 → Checkout only

---

## How Module Federation works here

When you open `http://localhost:3000`:

1. Shell loads its own `main.js`
2. Shell's `webpack.config.js` declares three remotes:
   ```js
   remotes: {
     productMFE:  'productMFE@http://localhost:3001/remoteEntry.js',
     cartMFE:     'cartMFE@http://localhost:3002/remoteEntry.js',
     checkoutMFE: 'checkoutMFE@http://localhost:3003/remoteEntry.js',
   }
   ```
3. When you navigate to `/products`, React.lazy triggers a dynamic import of `productMFE/ProductApp`
4. Webpack fetches `http://localhost:3001/remoteEntry.js` — this is the **federation manifest**
5. Webpack then fetches only the chunks it needs for `ProductApp`
6. React, `@shop/ui`, `@shop/auth`, `@shop/api`, `@shop/events` are **singletons** — 
   they're provided by the Shell and remotes reuse those copies

## Production build

```bash
# Build all apps
yarn build

# Each app outputs to its own dist/:
#   shell/dist/
#   product-mfe/dist/
#   cart-mfe/dist/
#   checkout-mfe/dist/

# Deploy each dist/ to its own CDN path or server
# Update Shell's remote URLs in webpack.config.js to point to CDN
```

## Folder structure

```
mfe-ecommerce/
├── package.json          ← Yarn workspaces root
├── tsconfig.base.json    ← Shared TS config
├── babel.config.json     ← Shared Babel config
│
├── shell/                ← HOST (port 3000)
│   ├── src/
│   │   ├── index.tsx     ← Async bootstrap entry
│   │   ├── bootstrap.tsx ← Mounts React root
│   │   ├── App.tsx       ← Router + AuthProvider + EventBus wiring
│   │   └── remotes.d.ts  ← TS types for remote imports
│   └── webpack.config.js ← ModuleFederationPlugin (host)
│
├── product-mfe/          ← REMOTE (port 3001)
│   ├── src/
│   │   ├── index.tsx
│   │   ├── bootstrap.tsx
│   │   └── ProductApp.tsx  ← Exposed as './ProductApp'
│   └── webpack.config.js   ← ModuleFederationPlugin (remote)
│
├── cart-mfe/             ← REMOTE (port 3002)
│   ├── src/
│   │   ├── index.tsx
│   │   ├── bootstrap.tsx
│   │   └── CartApp.tsx     ← Exposed as './CartApp'
│   └── webpack.config.js
│
├── checkout-mfe/         ← REMOTE (port 3003)
│   ├── src/
│   │   ├── index.tsx
│   │   ├── bootstrap.tsx
│   │   └── CheckoutApp.tsx ← Exposed as './CheckoutApp'
│   └── webpack.config.js
│
└── packages/
    ├── ui/src/index.tsx      ← @shop/ui     design system
    ├── auth/src/index.tsx    ← @shop/auth   hooks + AuthProvider
    ├── api/src/index.ts      ← @shop/api    typed fetch client
    └── events/src/index.ts   ← @shop/events typed EventBus singleton
```

## Common issues

**"Cannot find module 'productMFE/ProductApp'"**  
→ Make sure the product-mfe dev server is running on port 3001

**"Shared module is not available for eager consumption"**  
→ Make sure Shell's entry is `index.tsx → import('./bootstrap')` (async bootstrap pattern)

**"React hooks can only be called inside a function component"**  
→ Two copies of React are loaded. Ensure `singleton: true` in all webpack shared configs.

**Cart doesn't update when adding products**  
→ The EventBus must be a singleton. Check `window.__SHOP_EVENT_BUS__` is the same reference in all MFEs via browser console.
