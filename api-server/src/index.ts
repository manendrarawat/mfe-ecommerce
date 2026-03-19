// ─── api-server/src/index.ts ──────────────────────────────────────────
// Express mock API server for the MFE E-Commerce app.
//
// Routes:
//   POST /auth/login          → returns JWT + user
//   POST /auth/refresh        → refreshes JWT
//   GET  /auth/me             → returns current user (requires auth)
//
//   GET  /products            → list products (?category=&q=)
//   GET  /products/categories → unique category list
//   GET  /products/:id        → single product
//
//   GET    /cart              → get cart for current user (requires auth)
//   PUT    /cart/items        → add / update item (requires auth)
//   DELETE /cart/items/:id    → remove item (requires auth)
//   DELETE /cart              → clear cart (requires auth)
//
//   POST /orders              → create order (requires auth)
//   GET  /orders/:id          → get order by ID (requires auth)
// ─────────────────────────────────────────────────────────────────────
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';

const app = express();
const PORT = process.env.PORT ?? 4000;
const JWT_SECRET = process.env.JWT_SECRET ?? 'super-secret-dev-key-change-in-prod';
const JWT_EXPIRES_IN = '24h';

// ── Middleware ────────────────────────────────────────────────────────
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json());

// Request logger
app.use((req, _res, next) => {
  console.log(`[API] ${req.method} ${req.path}`);
  next();
});

// ── Types ─────────────────────────────────────────────────────────────
interface Product {
  id: number;
  name: string;
  price: number;
  emoji: string;
  category: string;
  description: string;
  stock: number;
}

interface CartItem extends Product {
  qty: number;
}

interface Cart {
  id: string;
  userId: string;
  items: CartItem[];
  updatedAt: string;
}

interface Order {
  id: string;
  userId: string;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered';
  items: CartItem[];
  total: number;
  shipping: {
    firstName: string;
    lastName: string;
    address: string;
    city: string;
    zip: string;
  };
  payment: { cardLast4: string };
  createdAt: string;
}

interface StoredUser {
  id: string;
  email: string;
  name: string;
  password: string; // plaintext for demo — use bcrypt in prod
  roles: string[];
  avatar?: string;
}

// ── In-memory stores ──────────────────────────────────────────────────
// In production, replace with a real database (Postgres, MongoDB, etc.)

const USERS: StoredUser[] = [
  {
    id: 'usr_demo_001',
    email: 'demo@shop.com',
    name: 'Demo User',
    password: 'password',
    roles: ['customer'],
    avatar: '🧑‍💻',
  },
  {
    id: 'usr_admin_001',
    email: 'admin@shop.com',
    name: 'Admin User',
    password: 'admin123',
    roles: ['customer', 'admin'],
    avatar: '👑',
  },
];

const PRODUCTS: Product[] = [
  { id: 1,  name: 'Wireless Headphones',  price: 89,  emoji: '🎧', category: 'Audio',       description: 'Premium over-ear headphones with ANC',           stock: 42 },
  { id: 2,  name: 'Mechanical Keyboard',  price: 149, emoji: '⌨️', category: 'Peripherals', description: 'TKL with Cherry MX Red switches, per-key RGB',    stock: 18 },
  { id: 3,  name: 'USB-C Hub',            price: 49,  emoji: '🔌', category: 'Accessories', description: '7-in-1 hub: HDMI, USB-A ×3, SD, PD 100W',        stock: 95 },
  { id: 4,  name: 'Webcam 4K',            price: 119, emoji: '📷', category: 'Video',       description: '4K 30fps autofocus, dual noise-cancel mic',       stock: 27 },
  { id: 5,  name: 'LED Desk Lamp',        price: 39,  emoji: '💡', category: 'Lighting',    description: 'Touch-dimm, 5 colour temps, USB-C charge port',   stock: 60 },
  { id: 6,  name: 'Laptop Stand',         price: 59,  emoji: '💻', category: 'Ergonomics',  description: 'Adjustable aluminium stand, folds flat',          stock: 33 },
  { id: 7,  name: 'Desk Mat XL',          price: 29,  emoji: '🖱️', category: 'Accessories', description: 'Non-slip 90×40 cm desk mat, stitched edge',       stock: 80 },
  { id: 8,  name: 'Monitor Light Bar',    price: 45,  emoji: '🔦', category: 'Lighting',    description: 'USB-C powered, asymmetric optics, no glare',      stock: 54 },
  { id: 9,  name: 'Ergonomic Mouse',      price: 79,  emoji: '🖱️', category: 'Peripherals', description: 'Vertical grip, 6 buttons, 4000 DPI',              stock: 22 },
  { id: 10, name: 'Cable Management Kit', price: 19,  emoji: '🗂️', category: 'Accessories', description: 'Velcro ties, clips, and under-desk cable tray',   stock: 120 },
];

// Mutable in-memory carts: { [userId]: Cart }
const CARTS: Record<string, Cart> = {};

// Mutable in-memory orders
const ORDERS: Order[] = [];

// ── JWT helpers ───────────────────────────────────────────────────────
function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

function verifyToken(token: string): { sub: string } {
  return jwt.verify(token, JWT_SECRET) as { sub: string };
}

// ── Auth middleware ───────────────────────────────────────────────────
interface AuthRequest extends Request {
  userId?: string;
  user?: StoredUser;
}

function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ code: 'UNAUTHORIZED', message: 'Missing bearer token' });
    return;
  }

  try {
    const token = header.slice(7);
    const { sub } = verifyToken(token);
    const user = USERS.find((u) => u.id === sub);
    if (!user) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'User not found' });
      return;
    }
    req.userId = sub;
    req.user = user;
    next();
  } catch (err) {
    res.status(401).json({ code: 'TOKEN_EXPIRED', message: 'Token is invalid or expired' });
  }
}

// ── Helper: safe user shape (no password) ────────────────────────────
function safeUser(u: StoredUser) {
  const { password: _, ...rest } = u;
  return rest;
}

// ── Helper: cart totals ───────────────────────────────────────────────
function cartTotals(cart: Cart) {
  const total = cart.items.reduce((s, i) => s + i.price * i.qty, 0);
  const itemCount = cart.items.reduce((s, i) => s + i.qty, 0);
  return { total: Math.round(total * 100) / 100, itemCount };
}

// ═════════════════════════════════════════════════════════════════════
// AUTH ROUTES
// ═════════════════════════════════════════════════════════════════════

// POST /auth/login
app.post('/auth/login', (req: Request, res: Response) => {
  const { email, password } = req.body as { email?: string; password?: string };

  if (!email || !password) {
    res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Email and password are required' });
    return;
  }

  const user = USERS.find((u) => u.email.toLowerCase() === email.toLowerCase());

  if (!user || user.password !== password) {
    // Consistent error — do not reveal which field is wrong
    res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    return;
  }

  const token = signToken(user.id);

  res.json({
    token,
    user: safeUser(user),
    expiresIn: JWT_EXPIRES_IN,
  });
});

// POST /auth/refresh
app.post('/auth/refresh', requireAuth, (req: AuthRequest, res: Response) => {
  const token = signToken(req.userId!);
  res.json({ token, expiresIn: JWT_EXPIRES_IN });
});

// GET /auth/me
app.get('/auth/me', requireAuth, (req: AuthRequest, res: Response) => {
  res.json({ user: safeUser(req.user!) });
});

// ═════════════════════════════════════════════════════════════════════
// PRODUCTS ROUTES
// ═════════════════════════════════════════════════════════════════════

// GET /products
app.get('/products', (req: Request, res: Response) => {
  const { category, q } = req.query as { category?: string; q?: string };

  let results = [...PRODUCTS];

  if (category) {
    results = results.filter((p) => p.category === category);
  }

  if (q) {
    const lower = q.toLowerCase();
    results = results.filter(
      (p) =>
        p.name.toLowerCase().includes(lower) ||
        p.description.toLowerCase().includes(lower) ||
        p.category.toLowerCase().includes(lower)
    );
  }

  res.json(results);
});

// GET /products/categories
app.get('/products/categories', (_req: Request, res: Response) => {
  const categories = [...new Set(PRODUCTS.map((p) => p.category))].sort();
  res.json(categories);
});

// GET /products/:id
app.get('/products/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const product = PRODUCTS.find((p) => p.id === id);

  if (!product) {
    res.status(404).json({ code: 'NOT_FOUND', message: `Product ${id} not found` });
    return;
  }

  res.json(product);
});

// ═════════════════════════════════════════════════════════════════════
// CART ROUTES  (server-side cart — this fixes the cross-MFE state loss)
// ═════════════════════════════════════════════════════════════════════

function getOrCreateCart(userId: string): Cart {
  if (!CARTS[userId]) {
    CARTS[userId] = {
      id: `cart_${userId}`,
      userId,
      items: [],
      updatedAt: new Date().toISOString(),
    };
  }
  return CARTS[userId];
}

// GET /cart
app.get('/cart', requireAuth, (req: AuthRequest, res: Response) => {
  const cart = getOrCreateCart(req.userId!);
  res.json({ ...cart, ...cartTotals(cart) });
});

// PUT /cart/items  — body: { productId, qty }
//   qty > 0 → set/add quantity
//   qty = 0 → remove item
app.put('/cart/items', requireAuth, (req: AuthRequest, res: Response) => {
  const { productId, qty } = req.body as { productId?: number; qty?: number };

  if (productId === undefined || qty === undefined) {
    res.status(400).json({ code: 'VALIDATION_ERROR', message: 'productId and qty are required' });
    return;
  }

  const product = PRODUCTS.find((p) => p.id === productId);
  if (!product) {
    res.status(404).json({ code: 'NOT_FOUND', message: `Product ${productId} not found` });
    return;
  }

  const cart = getOrCreateCart(req.userId!);

  if (qty <= 0) {
    // Remove
    cart.items = cart.items.filter((i) => i.id !== productId);
  } else {
    const existing = cart.items.find((i) => i.id === productId);
    if (existing) {
      existing.qty = qty;
    } else {
      cart.items.push({ ...product, qty });
    }
  }

  cart.updatedAt = new Date().toISOString();
  res.json({ ...cart, ...cartTotals(cart) });
});

// DELETE /cart/items/:productId  — remove one item
app.delete('/cart/items/:productId', requireAuth, (req: AuthRequest, res: Response) => {
  const productId = Number(req.params.productId);
  const cart = getOrCreateCart(req.userId!);
  cart.items = cart.items.filter((i) => i.id !== productId);
  cart.updatedAt = new Date().toISOString();
  res.json({ ...cart, ...cartTotals(cart) });
});

// DELETE /cart  — clear entire cart
app.delete('/cart', requireAuth, (req: AuthRequest, res: Response) => {
  const cart = getOrCreateCart(req.userId!);
  cart.items = [];
  cart.updatedAt = new Date().toISOString();
  res.json({ ...cart, ...cartTotals(cart) });
});

// ═════════════════════════════════════════════════════════════════════
// ORDERS ROUTES
// ═════════════════════════════════════════════════════════════════════

// POST /orders
app.post('/orders', requireAuth, (req: AuthRequest, res: Response) => {
  const { items, shipping, payment } = req.body as {
    items?: CartItem[];
    shipping?: Order['shipping'];
    payment?: Order['payment'];
  };

  if (!items?.length || !shipping || !payment) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'items, shipping, and payment are required',
    });
    return;
  }

  const total = items.reduce((s, i) => s + i.price * i.qty, 0);

  const order: Order = {
    id: 'ORD-' + Math.random().toString(36).substr(2, 8).toUpperCase(),
    userId: req.userId!,
    status: 'confirmed',
    items,
    total: Math.round(total * 100) / 100,
    shipping,
    payment,
    createdAt: new Date().toISOString(),
  };

  ORDERS.push(order);

  // Clear user cart after successful order
  const cart = getOrCreateCart(req.userId!);
  cart.items = [];
  cart.updatedAt = new Date().toISOString();

  res.status(201).json(order);
});

// GET /orders/:id
app.get('/orders/:id', requireAuth, (req: AuthRequest, res: Response) => {
  const order = ORDERS.find((o) => o.id === req.params.id && o.userId === req.userId);

  if (!order) {
    res.status(404).json({ code: 'NOT_FOUND', message: `Order ${req.params.id} not found` });
    return;
  }

  res.json(order);
});

// GET /orders  — list all orders for the user
app.get('/orders', requireAuth, (req: AuthRequest, res: Response) => {
  const userOrders = ORDERS.filter((o) => o.userId === req.userId);
  res.json(userOrders);
});

// ── Health check ──────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── 404 catch-all ────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ code: 'NOT_FOUND', message: 'Route not found' });
});

// ── Start ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀  API Server running on http://localhost:${PORT}`);
  console.log(`\n📋  Demo credentials:`);
  console.log(`    demo@shop.com  /  password`);
  console.log(`    admin@shop.com /  admin123`);
  console.log(`\n📌  Endpoints:`);
  console.log(`    POST   /auth/login`);
  console.log(`    GET    /auth/me`);
  console.log(`    GET    /products`);
  console.log(`    GET    /products/categories`);
  console.log(`    GET    /products/:id`);
  console.log(`    GET    /cart           (auth)`);
  console.log(`    PUT    /cart/items     (auth)`);
  console.log(`    DELETE /cart/items/:id (auth)`);
  console.log(`    DELETE /cart           (auth)`);
  console.log(`    POST   /orders         (auth)`);
  console.log(`    GET    /orders/:id     (auth)`);
  console.log(`    GET    /health\n`);
});

export default app;
