// ─── @shop/api ───────────────────────────────────────────────────────
// Typed API client shared across all MFEs.
// Calls the Express API server (api-server/) for all data.
// Handles auth token injection, retries, and error normalization.
//
// Cart is now SERVER-SIDE → no more localStorage state loss when
// navigating between MFEs. Any MFE that calls cartApi.get() will
// always see the live, up-to-date cart for the current user.
// ─────────────────────────────────────────────────────────────────────

import type { Product, CartItem } from '@shop/events';

// ── Config ────────────────────────────────────────────────────────────
// Default: local Express server on port 4000.
// Override via REACT_APP_API_URL env var for staging / production.
const API_BASE =
  (typeof process !== 'undefined' && (process.env as any)?.REACT_APP_API_URL) ||
  'http://localhost:4000';

const TOKEN_KEY = '__shop_auth_token__';

// ── API Error ─────────────────────────────────────────────────────────
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// ── Request options ───────────────────────────────────────────────────
interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  retry?: number;
  skipAuth?: boolean;
}

// ── Core fetch wrapper ────────────────────────────────────────────────
async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, retry = 1, skipAuth = false, ...init } = options;

  // Inject JWT from sessionStorage (written by @shop/auth on login)
  let token: string | null = null;
  if (!skipAuth) {
    try {
      const stored = sessionStorage.getItem(TOKEN_KEY);
      if (stored) {
        token = JSON.parse(stored).token ?? null;
      }
    } catch {
      // sessionStorage unavailable (SSR / worker) — skip silently
    }
  }

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...init.headers,
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  // Retry on 5xx
  if (response.status >= 500 && retry > 0) {
    await new Promise((r) => setTimeout(r, 500));
    return request<T>(path, { ...options, retry: retry - 1 });
  }

  if (!response.ok) {
    let code = 'UNKNOWN_ERROR';
    let message = response.statusText;
    try {
      const err = await response.json();
      code = err.code ?? code;
      message = err.message ?? message;
    } catch {
      /* ignore */
    }
    throw new ApiError(response.status, code, message);
  }

  // 204 No Content
  if (response.status === 204) return undefined as T;

  return response.json() as Promise<T>;
}

// ═════════════════════════════════════════════════════════════════════
// AUTH API
// ═════════════════════════════════════════════════════════════════════

export interface LoginResponse {
  token: string;
  user: {
    id: string;
    email: string;
    name: string;
    roles: string[];
    avatar?: string;
  };
  expiresIn: string;
}

export const authApi = {
  /** Authenticate with email + password → returns JWT + user */
  login: (email: string, password: string) =>
    request<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { email, password },
      skipAuth: true,
    }),

  /** Refresh the current token (requires valid Bearer token) */
  refresh: () =>
    request<{ token: string; expiresIn: string }>('/auth/refresh', { method: 'POST' }),

  /** Fetch the currently authenticated user */
  me: () => request<{ user: LoginResponse['user'] }>('/auth/me'),
};

// ═════════════════════════════════════════════════════════════════════
// PRODUCTS API
// ═════════════════════════════════════════════════════════════════════

export const productsApi = {
  /** List products with optional category and search filters */
  list: (params?: { category?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.q) qs.set('q', params.q);
    const query = qs.toString() ? `?${qs}` : '';
    return request<Product[]>(`/products${query}`, { skipAuth: true });
  },

  /** Fetch a single product by ID */
  get: (id: number) => request<Product>(`/products/${id}`, { skipAuth: true }),

  /** Get all unique category names */
  categories: () => request<string[]>('/products/categories', { skipAuth: true }),
};

// ═════════════════════════════════════════════════════════════════════
// CART API  (server-side — fixes cross-MFE state loss)
// ═════════════════════════════════════════════════════════════════════
//
// The server stores the cart per-user. All MFEs call the same endpoints
// so the cart is always in sync, regardless of which MFE is mounted.

export interface CartResponse {
  id: string;
  userId: string;
  items: CartItem[];
  total: number;
  itemCount: number;
  updatedAt: string;
}

export const cartApi = {
  /** Fetch the full cart for the authenticated user */
  get: () => request<CartResponse>('/cart'),

  /**
   * Set the quantity of a product in the cart.
   * qty = 0 will remove the item.
   */
  upsertItem: (productId: number, qty: number) =>
    request<CartResponse>('/cart/items', {
      method: 'PUT',
      body: { productId, qty },
    }),

  /**
   * Increment a product's cart quantity by `delta`.
   * Fetches current cart first, then sets the new qty.
   */
  addItem: async (productId: number, delta = 1): Promise<CartResponse> => {
    const cart = await cartApi.get();
    const existing = cart.items.find((i) => i.id === productId);
    const newQty = (existing?.qty ?? 0) + delta;
    return cartApi.upsertItem(productId, newQty);
  },

  /** Remove one item from the cart */
  removeItem: (productId: number) =>
    request<CartResponse>(`/cart/items/${productId}`, { method: 'DELETE' }),

  /** Clear the entire cart */
  clear: () => request<CartResponse>('/cart', { method: 'DELETE' }),
};

// ═════════════════════════════════════════════════════════════════════
// ORDERS API
// ═════════════════════════════════════════════════════════════════════

export interface CreateOrderPayload {
  items: CartItem[];
  shipping: {
    firstName: string;
    lastName: string;
    address: string;
    city: string;
    zip: string;
  };
  payment: {
    cardLast4: string;
  };
}

export interface Order {
  id: string;
  userId: string;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered';
  items: CartItem[];
  total: number;
  shipping: CreateOrderPayload['shipping'];
  payment: CreateOrderPayload['payment'];
  createdAt: string;
}

export const ordersApi = {
  /** Create a new order. Server will also clear the user's cart. */
  create: (payload: CreateOrderPayload) =>
    request<Order>('/orders', { method: 'POST', body: payload }),

  /** Fetch a single order by ID */
  get: (orderId: string) => request<Order>(`/orders/${orderId}`),

  /** List all orders for the current user */
  list: () => request<Order[]>('/orders'),
};

// ── Named exports ─────────────────────────────────────────────────────
export const shopApi = {
  auth: authApi,
  products: productsApi,
  cart: cartApi,
  orders: ordersApi,
};

export default shopApi;
