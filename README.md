# 🛍️ MFE E-Commerce — Webpack Module Federation

A production-grade Micro-Frontend e-commerce system built with **Webpack Module Federation**, **React 18**, and **TypeScript**.

## Architecture

```
mfe-ecommerce/
├── shell/              # Host app — routing + auth (port 3000)
├── product-mfe/        # Remote — product catalog (port 3001)
├── cart-mfe/           # Remote — shopping cart (port 3002)
├── checkout-mfe/       # Remote — checkout flow (port 3003)
└── packages/
    ├── ui/             # @shop/ui    — shared design system
    ├── auth/           # @shop/auth  — auth hooks & context
    ├── api/            # @shop/api   — typed API client
    └── events/         # @shop/events — typed EventBus
```

## How Module Federation Works Here

```
Shell (Host)
 ├── loads productMFE@http://localhost:3001/remoteEntry.js
 ├── loads cartMFE@http://localhost:3002/remoteEntry.js
 └── loads checkoutMFE@http://localhost:3003/remoteEntry.js

Each Remote exposes:
  productMFE → './ProductApp'
  cartMFE    → './CartApp'
  checkoutMFE→ './CheckoutApp'

Shared singletons (never duplicated):
  react, react-dom, @shop/ui, @shop/auth, @shop/api, @shop/events
```

## Event-Driven Communication

```
User clicks "Add to Cart" (Product MFE)
  → EventBus.emit('ADD_TO_CART', { product, qty })
    → Cart MFE handler fires → updates Redux state
      → Shell cart badge re-renders

User clicks "Checkout" (Cart MFE)
  → EventBus.emit('CHECKOUT_INITIATED', { cartId })
    → Shell router navigates to /checkout

User submits order (Checkout MFE)
  → EventBus.emit('ORDER_PLACED', { orderId, items })
    → Analytics, Email MFEs could subscribe
```

## Quick Start

```bash
# 1. Install all dependencies
yarn install

# 2. Build shared packages first
yarn workspace @shop/ui build
yarn workspace @shop/auth build
yarn workspace @shop/api build
yarn workspace @shop/events build

# 3. Start everything (opens on http://localhost:3000)
yarn start

# Or start individually
yarn workspace shell start          # :3000
yarn workspace product-mfe start    # :3001
yarn workspace cart-mfe start       # :3002
yarn workspace checkout-mfe start   # :3003
```

## Shared Libraries

| Package | Purpose |
|---------|---------|
| `@shop/ui` | Button, Card, Badge, Toast, Spinner, Input, Modal |
| `@shop/auth` | `useAuth()`, `useUser()`, `AuthProvider`, `withAuthGuard()` |
| `@shop/api` | Typed fetch client, interceptors, product/cart/order endpoints |
| `@shop/events` | Typed EventBus with Zod payload validation |

## Key Design Decisions

- **Singleton React** — all remotes share the same React instance via `shared: { react: { singleton: true } }`
- **No direct MFE-to-MFE imports** — all cross-MFE communication goes through `@shop/events` EventBus
- **Auth in Shell only** — remotes consume auth state via `@shop/auth` hooks, never manage tokens
- **Independent deployment** — each MFE can be built and deployed separately; Shell loads them at runtime
