// ─── cart-mfe/src/CartApp.tsx ─────────────────────────────────────────
// Exposed as './CartApp' via Module Federation.
//
// KEY CHANGE: Cart state is now stored SERVER-SIDE via cartApi.
// - No more localStorage — so state is never lost between MFEs.
// - On ADD_TO_CART event, we call cartApi.addItem() then re-fetch.
// - Cart is keyed by the authenticated user's ID on the server.
// - If the user is not signed in, we show a sign-in prompt.
// ────────────────────────────────────────────────────────────────────
import React, { useState, useEffect, useCallback } from 'react';
import { EventBus } from '@shop/events';
import type { CartItem } from '@shop/events';
import { cartApi } from '@shop/api';
import type { CartResponse } from '@shop/api';
import { useAuth } from '@shop/auth';
import { Button, Card, Badge, Heading, Text, Divider, Spinner, MfeLabel, tokens } from '@shop/ui';

// ── Cart Item Row ─────────────────────────────────────────────────────
const CartItemRow: React.FC<{
  item: CartItem;
  onQtyChange: (id: number, qty: number) => void;
  onRemove: (id: number) => void;
  disabled?: boolean;
}> = ({ item, onQtyChange, onRemove, disabled }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: '16px',
      padding: '14px 0',
      borderBottom: `1px solid ${tokens.colors.border}`,
      opacity: disabled ? 0.6 : 1,
      transition: 'opacity 0.2s',
    }}
  >
    {/* Emoji */}
    <div
      style={{
        width: '52px',
        height: '52px',
        borderRadius: tokens.radii.md,
        background: tokens.colors.surface2,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '28px',
        flexShrink: 0,
      }}
    >
      {item.emoji}
    </div>

    {/* Name + price */}
    <div style={{ flex: 1, minWidth: 0 }}>
      <div
        style={{
          fontFamily: tokens.fonts.head,
          fontSize: '13px',
          fontWeight: 600,
          color: tokens.colors.textPrimary,
          marginBottom: '4px',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {item.name}
      </div>
      <div style={{ fontSize: '12px', color: tokens.colors.warning, fontFamily: tokens.fonts.mono }}>
        ${item.price} each
      </div>
    </div>

    {/* Qty control */}
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        border: `1px solid ${tokens.colors.border}`,
        borderRadius: tokens.radii.md,
        overflow: 'hidden',
        flexShrink: 0,
      }}
    >
      {(['−', '+'] as const).map((sym) => (
        <button
          key={sym}
          disabled={disabled}
          onClick={() => onQtyChange(item.id, item.qty + (sym === '+' ? 1 : -1))}
          style={{
            background: 'none',
            border: 'none',
            color: tokens.colors.textPrimary,
            padding: '6px 10px',
            cursor: disabled ? 'not-allowed' : 'pointer',
            fontSize: '14px',
            fontFamily: tokens.fonts.mono,
            transition: 'background 0.1s',
          }}
          onMouseEnter={(e) => {
            if (!disabled) (e.currentTarget as HTMLElement).style.background = tokens.colors.surface3;
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.background = 'none';
          }}
        >
          {sym}
        </button>
      ))}
      <div
        style={{
          minWidth: '32px',
          textAlign: 'center',
          fontSize: '12px',
          fontFamily: tokens.fonts.mono,
          color: tokens.colors.textPrimary,
          padding: '0 4px',
          borderLeft: `1px solid ${tokens.colors.border}`,
          borderRight: `1px solid ${tokens.colors.border}`,
        }}
      >
        {item.qty}
      </div>
    </div>

    {/* Line total */}
    <div
      style={{
        minWidth: '60px',
        textAlign: 'right',
        fontFamily: tokens.fonts.head,
        fontSize: '14px',
        fontWeight: 700,
        color: tokens.colors.warning,
        flexShrink: 0,
      }}
    >
      ${(item.price * item.qty).toFixed(2)}
    </div>

    {/* Remove */}
    <button
      disabled={disabled}
      onClick={() => onRemove(item.id)}
      style={{
        background: 'none',
        border: 'none',
        color: tokens.colors.textMuted,
        cursor: disabled ? 'not-allowed' : 'pointer',
        fontSize: '16px',
        padding: '4px',
        transition: 'color 0.15s',
        flexShrink: 0,
      }}
      onMouseEnter={(e) => {
        if (!disabled) (e.currentTarget as HTMLElement).style.color = tokens.colors.danger;
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.color = tokens.colors.textMuted;
      }}
      title="Remove"
    >
      ✕
    </button>
  </div>
);

// ── CartApp ───────────────────────────────────────────────────────────
const CartApp: React.FC = () => {
  const { isAuthenticated, signIn } = useAuth();

  const [cart, setCart] = useState<CartResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false); // true while API call in flight
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  // ── Load cart from server ───────────────────────────────────────────
  const fetchCart = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const data = await cartApi.get();
      setCart(data);

      // Keep Shell badge in sync
      EventBus.emit('CART_UPDATED', {
        items: data.items,
        total: data.total,
        itemCount: data.itemCount,
      });
    } catch (err) {
      console.error('[CartApp] Failed to fetch cart:', err);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      setLoading(true);
      fetchCart();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated, fetchCart]);

  // ── Sync cart state from Shell's API calls ───────────────────────────
  // Shell intercepts ADD_TO_CART and calls PUT /cart/items (Shell is
  // always mounted; Cart MFE may not be). After the API call, Shell emits
  // CART_UPDATED with the fresh server response. Cart MFE just applies it.
  useEffect(() => {
    if (!isAuthenticated) return;

    const offCartUpdated = EventBus.on('CART_UPDATED', ({ items, total, itemCount }) => {
      setCart((prev) =>
        prev
          ? { ...prev, items, total, itemCount, updatedAt: new Date().toISOString() }
          : null
      );
    });

    // Re-fetch from server after order is placed (server cleared the cart)
    const offOrder = EventBus.on('ORDER_PLACED', async () => {
      const data = await cartApi.get().catch(() => null);
      if (data) setCart(data);
    });

    return () => {
      offCartUpdated();
      offOrder();
    };
  }, [isAuthenticated]);

  // ── Qty change ──────────────────────────────────────────────────────
  const handleQtyChange = useCallback(async (productId: number, qty: number) => {
    setMutating(true);
    try {
      const updated =
        qty <= 0
          ? await cartApi.removeItem(productId)
          : await cartApi.upsertItem(productId, qty);
      setCart(updated);
      EventBus.emit('CART_UPDATED', {
        items: updated.items,
        total: updated.total,
        itemCount: updated.itemCount,
      });
    } catch (err) {
      console.error('[CartApp] qty update failed:', err);
    } finally {
      setMutating(false);
    }
  }, []);

  // ── Remove ──────────────────────────────────────────────────────────
  const handleRemove = useCallback(async (productId: number) => {
    setMutating(true);
    try {
      const updated = await cartApi.removeItem(productId);
      setCart(updated);
      EventBus.emit('CART_UPDATED', {
        items: updated.items,
        total: updated.total,
        itemCount: updated.itemCount,
      });
    } catch (err) {
      console.error('[CartApp] remove failed:', err);
    } finally {
      setMutating(false);
    }
  }, []);

  // ── Checkout ────────────────────────────────────────────────────────
  const handleCheckout = () => {
    EventBus.emit('CHECKOUT_INITIATED', { cartId: cart?.id ?? 'cart' });
  };

  // ── Quick sign-in (demo) ────────────────────────────────────────────
  const handleQuickSignIn = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signIn('demo@shop.com', 'password');
    } catch {
      setAuthError('Sign-in failed. Make sure the API server is running.');
    } finally {
      setSigningIn(false);
    }
  };

  // ── Not authenticated ───────────────────────────────────────────────
  if (!isAuthenticated) {
    return (
      <div style={{ maxWidth: '640px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '20px',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <Heading level={2}>Shopping Cart</Heading>
          <MfeLabel name="Cart MFE" port={3002} color={tokens.colors.warning} />
        </div>
        <Card style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🔒</div>
          <Heading level={3} style={{ marginBottom: '8px', color: tokens.colors.textMuted }}>
            Sign in to view your cart
          </Heading>
          <Text muted size="sm" style={{ marginBottom: '20px' }}>
            Your cart is stored server-side and tied to your account.
          </Text>
          {authError && (
            <div
              style={{
                marginBottom: '16px',
                padding: '8px 12px',
                background: 'rgba(251,96,96,0.1)',
                border: `1px solid ${tokens.colors.danger}`,
                borderRadius: tokens.radii.md,
                fontSize: '12px',
                color: tokens.colors.danger,
                fontFamily: tokens.fonts.mono,
              }}
            >
              {authError}
            </div>
          )}
          <Button variant="primary" loading={signingIn} onClick={handleQuickSignIn}>
            {signingIn ? '' : 'Sign in as Demo User'}
          </Button>
        </Card>
      </div>
    );
  }

  // ── Loading ─────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={{ maxWidth: '640px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
          <Heading level={2}>Shopping Cart</Heading>
          <MfeLabel name="Cart MFE" port={3002} color={tokens.colors.warning} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '80px' }}>
          <Spinner size={32} />
        </div>
      </div>
    );
  }

  const items = cart?.items ?? [];
  const subtotal = cart?.total ?? 0;
  const itemCount = cart?.itemCount ?? 0;

  return (
    <div style={{ maxWidth: '640px' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '20px',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <Heading level={2} style={{ marginBottom: '4px' }}>
            Shopping Cart
          </Heading>
          <Text muted size="sm">
            Loaded from{' '}
            <code style={{ color: tokens.colors.warning }}>cartMFE/CartApp</code> · Cart
            persisted on <code style={{ color: tokens.colors.success }}>Express API</code>
          </Text>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {itemCount > 0 && <Badge variant="warning">{itemCount} items</Badge>}
          <MfeLabel name="Cart MFE" port={3002} color={tokens.colors.warning} />
        </div>
      </div>

      {/* Empty state */}
      {items.length === 0 ? (
        <Card style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🛒</div>
          <Heading level={3} style={{ marginBottom: '8px', color: tokens.colors.textMuted }}>
            Your cart is empty
          </Heading>
          <Text muted size="sm" style={{ marginBottom: '20px' }}>
            Add items from the Product catalog
          </Text>
          <Button
            variant="secondary"
            onClick={() => EventBus.emit('NAVIGATE', { path: '/products' })}
          >
            Browse Products →
          </Button>
        </Card>
      ) : (
        <>
          <Card padding="16px 20px">
            {items.map((item) => (
              <CartItemRow
                key={item.id}
                item={item}
                onQtyChange={handleQtyChange}
                onRemove={handleRemove}
                disabled={mutating}
              />
            ))}

            {/* Totals */}
            <div style={{ paddingTop: '16px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: '8px',
                }}
              >
                <Text muted>Subtotal ({itemCount} items)</Text>
                <Text>${subtotal.toFixed(2)}</Text>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: '8px',
                }}
              >
                <Text muted>Shipping</Text>
                <Text style={{ color: tokens.colors.success }}>Free</Text>
              </div>
              <Divider />
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div
                  style={{
                    fontFamily: tokens.fonts.head,
                    fontSize: '13px',
                    fontWeight: 600,
                    color: tokens.colors.textMuted,
                  }}
                >
                  Order Total
                </div>
                <div
                  style={{
                    fontFamily: tokens.fonts.head,
                    fontSize: '24px',
                    fontWeight: 700,
                    color: tokens.colors.warning,
                  }}
                >
                  ${subtotal.toFixed(2)}
                </div>
              </div>
            </div>
          </Card>

          <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
            <Button
              variant="ghost"
              onClick={() => EventBus.emit('NAVIGATE', { path: '/products' })}
            >
              ← Continue Shopping
            </Button>
            <Button
              variant="success"
              fullWidth
              size="lg"
              onClick={handleCheckout}
              disabled={mutating}
            >
              Proceed to Checkout →
            </Button>
          </div>
        </>
      )}

      {/* EventBus + API info panel */}
      <div
        style={{
          marginTop: '32px',
          padding: '16px',
          background: tokens.colors.surface,
          border: `1px solid ${tokens.colors.border}`,
          borderRadius: tokens.radii.lg,
          fontFamily: tokens.fonts.mono,
          fontSize: '11px',
          color: tokens.colors.textMuted,
        }}
      >
        <div style={{ marginBottom: '8px', color: tokens.colors.warning }}>
          ⚡ EventBus + 🌐 API wiring in this MFE
        </div>
        <div>
          ← <span style={{ color: tokens.colors.warning }}>ADD_TO_CART</span> event →{' '}
          <span style={{ color: tokens.colors.success }}>PUT /cart/items</span>
        </div>
        <div>
          ← <span style={{ color: tokens.colors.textMuted }}>ORDER_PLACED</span> event → re-fetches{' '}
          <span style={{ color: tokens.colors.success }}>GET /cart</span>
        </div>
        <div style={{ marginTop: '6px' }}>
          → <span style={{ color: tokens.colors.success }}>CART_UPDATED</span> emitted after every
          API mutation
        </div>
        <div>
          → <span style={{ color: tokens.colors.success }}>CHECKOUT_INITIATED</span>
        </div>
        <div style={{ marginTop: '6px', color: tokens.colors.brand }}>
          🔑 Cart ID: {cart?.id ?? '—'}
        </div>
      </div>
    </div>
  );
};

export default CartApp;
