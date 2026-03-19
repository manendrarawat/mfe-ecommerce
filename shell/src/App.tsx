// ─── shell/src/App.tsx ───────────────────────────────────────────────
// Shell = Host container. Owns:
//   • React Router (all routes registered here)
//   • AuthProvider (wraps entire app) — login calls the Express API
//   • Cart badge counter — synced from CART_UPDATED events (which Cart
//     MFE fires after every server mutation) and by fetching GET /cart
//     when the user signs in.
//   • Lazy-loading remote MFEs via React.lazy + dynamic imports
//
// NOTE: Shell no longer owns any cart state directly.
//       The source of truth is the Express API server.
// ────────────────────────────────────────────────────────────────────
import React, {
  Suspense,
  lazy,
  useState,
  useEffect,
  useCallback,
  CSSProperties,
} from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  useNavigate,
} from 'react-router-dom';
import { AuthProvider, useAuth } from '@shop/auth';
import { EventBus } from '@shop/events';
import { cartApi } from '@shop/api';
import {
  Button,
  Badge,
  Spinner,
  ToastContainer,
  useToast,
  tokens,
  MfeLabel,
} from '@shop/ui';

// ── Remote MFE lazy imports ───────────────────────────────────────────
const ProductApp = lazy(() =>
  // @ts-ignore — Module Federation remote
  import('productMFE/ProductApp')
);
const CartApp = lazy(() =>
  // @ts-ignore
  import('cartMFE/CartApp')
);
const CheckoutApp = lazy(() =>
  // @ts-ignore
  import('checkoutMFE/CheckoutApp')
);

// ── MFE Error Boundary ────────────────────────────────────────────────
import { Component, ErrorInfo, ReactNode } from 'react';

interface EBState { hasError: boolean; error?: Error }

class MfeBoundary extends Component<
  { name: string; children: ReactNode },
  EBState
> {
  state: EBState = { hasError: false };

  static getDerivedStateFromError(error: Error): EBState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[Shell] MFE "${this.props.name}" crashed:`, error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            textAlign: 'center',
            padding: '60px 20px',
            fontFamily: tokens.fonts.mono,
          }}
        >
          <div style={{ fontSize: '32px', marginBottom: '12px' }}>⚠️</div>
          <div
            style={{
              color: tokens.colors.danger,
              fontSize: '13px',
              marginBottom: '8px',
            }}
          >
            {this.props.name} failed to load
          </div>
          <div style={{ color: tokens.colors.textMuted, fontSize: '11px' }}>
            {this.state.error?.message}
          </div>
          <div
            style={{
              color: tokens.colors.textMuted,
              fontSize: '11px',
              marginTop: '8px',
            }}
          >
            Make sure the remote dev server is running.
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ── Remote loader helper ──────────────────────────────────────────────
const RemoteMFE: React.FC<{
  name: string;
  component: React.LazyExoticComponent<any>;
  props?: Record<string, unknown>;
}> = ({ name, component: Cmp, props = {} }) => (
  <MfeBoundary name={name}>
    <Suspense
      fallback={
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '80px',
            gap: '12px',
          }}
        >
          <Spinner />
          <span style={{ fontSize: '12px', color: tokens.colors.textMuted }}>
            Loading {name}…
          </span>
        </div>
      }
    >
      <Cmp {...props} />
    </Suspense>
  </MfeBoundary>
);

// ── Shell NavBar ──────────────────────────────────────────────────────
const NavBar: React.FC<{ cartCount: number }> = ({ cartCount }) => {
  const { isAuthenticated, user, signIn, signOut, isLoading } = useAuth();
  const navigate = useNavigate();

  const handleSignIn = async () => {
    try {
      await signIn('demo@shop.com', 'password');
    } catch (e) {
      console.error('[Shell] sign-in error:', e);
    }
  };

  const navStyle: CSSProperties = {
    background: '#16161a',
    borderBottom: '1px solid rgba(255,255,255,0.08)',
    display: 'flex',
    alignItems: 'center',
    padding: '0 24px',
    height: '56px',
    position: 'sticky',
    top: 0,
    zIndex: 100,
    gap: '16px',
  };

  const linkStyle = ({
    isActive,
  }: {
    isActive: boolean;
  }): CSSProperties => ({
    fontFamily: tokens.fonts.mono,
    fontSize: '12px',
    color: isActive ? tokens.colors.brand : tokens.colors.textMuted,
    textDecoration: 'none',
    padding: '6px 10px',
    borderRadius: tokens.radii.md,
    background: isActive ? 'rgba(110,142,251,0.08)' : 'transparent',
    border: `1px solid ${
      isActive ? 'rgba(110,142,251,0.3)' : 'transparent'
    }`,
    transition: 'all 0.15s',
  });

  return (
    <nav style={navStyle}>
      {/* Logo */}
      <div
        style={{
          fontFamily: tokens.fonts.head,
          fontWeight: 800,
          fontSize: '16px',
          cursor: 'pointer',
          flexShrink: 0,
        }}
        onClick={() => navigate('/')}
      >
        <span
          style={{
            background: 'linear-gradient(135deg,#6e8efb,#e060fb)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          NEXUS
        </span>
        SHOP
      </div>

      <NavLink to="/products" style={linkStyle}>
        Products
      </NavLink>
      <NavLink to="/cart" style={linkStyle}>
        Cart
      </NavLink>
      <NavLink to="/checkout" style={linkStyle}>
        Checkout
      </NavLink>

      <div style={{ flex: 1 }} />

      {/* Cart badge */}
      <div
        onClick={() => navigate('/cart')}
        style={{
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          fontSize: '12px',
          fontFamily: tokens.fonts.mono,
          color: tokens.colors.textMuted,
        }}
      >
        🛒
        <Badge variant="warning">{cartCount}</Badge>
      </div>

      {/* Auth */}
      {isLoading ? (
        <Spinner size={16} />
      ) : isAuthenticated ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span
            style={{
              fontSize: '11px',
              color: tokens.colors.textMuted,
              fontFamily: tokens.fonts.mono,
            }}
          >
            {user?.email}
          </span>
          <Button variant="ghost" size="sm" onClick={signOut}>
            Sign out
          </Button>
        </div>
      ) : (
        <Button variant="secondary" size="sm" onClick={handleSignIn}>
          Sign in (demo)
        </Button>
      )}
    </nav>
  );
};

// ── Shell EventBus wiring ─────────────────────────────────────────────
// Shell is ALWAYS mounted, so it is the right place to call the cart API
// when ADD_TO_CART fires. Cart MFE may not be mounted at that moment
// (e.g. user is on /products), so we cannot rely on it to make the call.
//
// Flow:
//   ProductApp  →  EventBus.emit('ADD_TO_CART')
//   Shell       →  cartApi.addItem()  →  PUT /cart/items
//   Shell       →  EventBus.emit('CART_UPDATED')  (so Cart MFE badge syncs)

function useShellEventWiring(
  setCartCount: React.Dispatch<React.SetStateAction<number>>,
  addToast: (msg: string, type: any) => void,
  navigate: ReturnType<typeof useNavigate>
) {
  const { isAuthenticated } = useAuth();

  // Prime badge count from server whenever auth state changes
  useEffect(() => {
    if (!isAuthenticated) {
      setCartCount(0);
      return;
    }
    cartApi
      .get()
      .then((cart) => setCartCount(cart.itemCount))
      .catch(() => { /* cart may not exist yet for new user */ });
  }, [isAuthenticated, setCartCount]);

  useEffect(() => {
    // ── ADD_TO_CART ───────────────────────────────────────────────────
    // Shell makes the API call so it works from any page, regardless of
    // whether Cart MFE is currently mounted.
    const offAddToCart = EventBus.on('ADD_TO_CART', async ({ product, qty }) => {
      // Optimistic badge update — feels instant
      setCartCount((c) => c + qty);
      addToast(`🛒 ${product.name} added to cart`, 'success');

      if (!isAuthenticated) {
        addToast('Please sign in to save your cart', 'warning');
        return;
      }

      try {
        const updated = await cartApi.addItem(product.id, qty);
        // Confirm badge with real server count
        setCartCount(updated.itemCount);
        // Notify Cart MFE (if mounted) so it refreshes its list
        EventBus.emit('CART_UPDATED', {
          items: updated.items,
          total: updated.total,
          itemCount: updated.itemCount,
        });
      } catch (err) {
        console.error('[Shell] cartApi.addItem failed:', err);
        addToast('Failed to add item — is the API server running?', 'error');
        // Roll back optimistic update
        setCartCount((c) => Math.max(0, c - qty));
      }
    });

    // ── CART_UPDATED ──────────────────────────────────────────────────
    // Cart MFE emits this after its own mutations (qty change, remove).
    const offCartUpdated = EventBus.on('CART_UPDATED', ({ itemCount }) => {
      setCartCount(itemCount);
    });

    const offCheckout = EventBus.on('CHECKOUT_INITIATED', () => {
      navigate('/checkout');
    });

    const offOrderPlaced = EventBus.on('ORDER_PLACED', ({ orderId }) => {
      setCartCount(0);
      addToast(`✅ Order ${orderId} confirmed!`, 'success');
      setTimeout(() => navigate('/products'), 2000);
    });

    const offNavigate = EventBus.on('NAVIGATE', ({ path }) => {
      navigate(path);
    });

    return () => {
      offAddToCart();
      offCartUpdated();
      offCheckout();
      offOrderPlaced();
      offNavigate();
    };
  }, [isAuthenticated, setCartCount, addToast, navigate]);
}

// ── Inner App (needs Router context) ─────────────────────────────────
const InnerApp: React.FC = () => {
  const [cartCount, setCartCount] = useState(0);
  const { toasts, addToast, removeToast } = useToast();
  const navigate = useNavigate();

  useShellEventWiring(setCartCount, addToast, navigate);

  return (
    <div style={{ minHeight: '100vh', background: '#0f0f11' }}>
      <NavBar cartCount={cartCount} />

      {/* MFE Debug Banner */}
      <div
        style={{
          background: '#16161a',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          padding: '6px 24px',
          display: 'flex',
          gap: '10px',
          alignItems: 'center',
          flexWrap: 'wrap',
        }}
      >
        <span
          style={{
            fontSize: '10px',
            color: tokens.colors.textMuted,
            fontFamily: tokens.fonts.mono,
          }}
        >
          MFE STATUS:
        </span>
        <MfeLabel name="Shell" port={3000} color={tokens.colors.shell} />
        <MfeLabel name="Product MFE" port={3001} color={tokens.colors.brand} />
        <MfeLabel name="Cart MFE" port={3002} color={tokens.colors.warning} />
        <MfeLabel name="Checkout MFE" port={3003} color={tokens.colors.success} />
        <span
          style={{
            fontSize: '10px',
            color: tokens.colors.textMuted,
            fontFamily: tokens.fonts.mono,
            marginLeft: '8px',
          }}
        >
          API:
        </span>
        <MfeLabel name="Express API" port={4000} color={tokens.colors.brand} />
      </div>

      {/* Routes */}
      <main style={{ padding: '24px' }}>
        <Routes>
          <Route
            path="/"
            element={
              <div
                style={{
                  textAlign: 'center',
                  padding: '80px 20px',
                  fontFamily: tokens.fonts.mono,
                }}
              >
                <div
                  style={{
                    fontFamily: tokens.fonts.head,
                    fontSize: '32px',
                    fontWeight: 800,
                    marginBottom: '12px',
                  }}
                >
                  <span
                    style={{
                      background: 'linear-gradient(135deg,#6e8efb,#e060fb)',
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                    }}
                  >
                    MFE E-Commerce
                  </span>
                </div>
                <div
                  style={{
                    color: tokens.colors.textMuted,
                    fontSize: '13px',
                    marginBottom: '24px',
                  }}
                >
                  Webpack Module Federation · React 18 · TypeScript · Express API
                  + JWT
                </div>
                <Button onClick={() => navigate('/products')}>
                  Browse Products →
                </Button>
              </div>
            }
          />

          <Route
            path="/products"
            element={<RemoteMFE name="Product MFE" component={ProductApp} />}
          />

          <Route
            path="/cart"
            element={<RemoteMFE name="Cart MFE" component={CartApp} />}
          />

          <Route
            path="/checkout"
            element={<RemoteMFE name="Checkout MFE" component={CheckoutApp} />}
          />
        </Routes>
      </main>

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  );
};

// ── Root App ──────────────────────────────────────────────────────────
const App: React.FC = () => (
  <BrowserRouter>
    <AuthProvider>
      <InnerApp />
    </AuthProvider>
  </BrowserRouter>
);

export default App;
