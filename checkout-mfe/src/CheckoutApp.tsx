// ─── checkout-mfe/src/CheckoutApp.tsx ────────────────────────────────
// Exposed as './CheckoutApp' via Module Federation.
//
// KEY CHANGE: Cart is now loaded from the Express API (GET /cart),
// not from localStorage. This ensures checkout always sees the
// real server-side cart — no stale / lost state.
// ────────────────────────────────────────────────────────────────────
import React, { useState, useEffect, useCallback } from 'react';
import { EventBus } from '@shop/events';
import type { CartItem } from '@shop/events';
import { cartApi, ordersApi } from '@shop/api';
import type { CreateOrderPayload } from '@shop/api';
import { useAuth } from '@shop/auth';
import {
  Button,
  Card,
  Badge,
  Heading,
  Text,
  Input,
  Divider,
  Spinner,
  MfeLabel,
  tokens,
} from '@shop/ui';

// ── Types ─────────────────────────────────────────────────────────────
interface ShippingForm {
  firstName: string;
  lastName: string;
  address: string;
  city: string;
  zip: string;
  email: string;
}

interface PaymentForm {
  cardNumber: string;
  expiry: string;
  cvv: string;
  nameOnCard: string;
}

type Step = 'shipping' | 'payment' | 'review' | 'success';

const STEPS: Step[] = ['shipping', 'payment', 'review', 'success'];
const STEP_LABELS: Record<Step, string> = {
  shipping: 'Shipping',
  payment: 'Payment',
  review: 'Review',
  success: 'Confirmed',
};

// ── Step Indicator ────────────────────────────────────────────────────
const StepIndicator: React.FC<{ current: Step }> = ({ current }) => {
  const currentIdx = STEPS.indexOf(current);
  return (
    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '28px' }}>
      {STEPS.map((step, i) => {
        const done = i < currentIdx;
        const active = i === currentIdx;
        return (
          <React.Fragment key={step}>
            <div
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}
            >
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '11px',
                  fontFamily: tokens.fonts.mono,
                  fontWeight: 500,
                  background: done
                    ? tokens.colors.success
                    : active
                    ? tokens.colors.brand
                    : tokens.colors.surface3,
                  color: done || active ? '#fff' : tokens.colors.textMuted,
                  border: `2px solid ${
                    done
                      ? tokens.colors.success
                      : active
                      ? tokens.colors.brand
                      : tokens.colors.border
                  }`,
                  transition: 'all 0.3s',
                }}
              >
                {done ? '✓' : i + 1}
              </div>
              <span
                style={{
                  fontSize: '10px',
                  fontFamily: tokens.fonts.mono,
                  color: active
                    ? tokens.colors.brand
                    : done
                    ? tokens.colors.success
                    : tokens.colors.textMuted,
                }}
              >
                {STEP_LABELS[step]}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                style={{
                  flex: 1,
                  height: '2px',
                  background: i < currentIdx ? tokens.colors.success : tokens.colors.border,
                  margin: '0 4px',
                  marginBottom: '18px',
                  transition: 'background 0.3s',
                }}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

// ── Form Section ──────────────────────────────────────────────────────
const FormSection: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <div style={{ marginBottom: '20px' }}>
    <div
      style={{
        fontSize: '11px',
        fontFamily: tokens.fonts.mono,
        color: tokens.colors.success,
        letterSpacing: '1px',
        textTransform: 'uppercase',
        marginBottom: '12px',
      }}
    >
      {title}
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>{children}</div>
  </div>
);

// ── Order Summary Sidebar ─────────────────────────────────────────────
const OrderSummary: React.FC<{ items: CartItem[]; total: number }> = ({ items, total }) => {
  const count = items.reduce((s, i) => s + i.qty, 0);
  return (
    <Card padding="16px 20px">
      <div
        style={{
          fontFamily: tokens.fonts.head,
          fontSize: '13px',
          fontWeight: 600,
          marginBottom: '14px',
          color: tokens.colors.textPrimary,
        }}
      >
        Order Summary
        <Badge variant="neutral" style={{ marginLeft: '8px' }}>
          {count} items
        </Badge>
      </div>

      {items.map((item) => (
        <div
          key={item.id}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '6px 0',
            borderBottom: `1px solid ${tokens.colors.border}`,
            gap: '8px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flex: 1,
              minWidth: 0,
            }}
          >
            <span style={{ fontSize: '18px' }}>{item.emoji}</span>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '11px',
                  fontFamily: tokens.fonts.mono,
                  color: tokens.colors.textPrimary,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {item.name}
              </div>
              <div style={{ fontSize: '10px', color: tokens.colors.textMuted }}>× {item.qty}</div>
            </div>
          </div>
          <div
            style={{
              fontSize: '12px',
              fontFamily: tokens.fonts.mono,
              color: tokens.colors.warning,
              flexShrink: 0,
            }}
          >
            ${(item.price * item.qty).toFixed(2)}
          </div>
        </div>
      ))}

      <div
        style={{
          paddingTop: '12px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Text muted>Total</Text>
        <div
          style={{
            fontFamily: tokens.fonts.head,
            fontSize: '20px',
            fontWeight: 700,
            color: tokens.colors.success,
          }}
        >
          ${total.toFixed(2)}
        </div>
      </div>
    </Card>
  );
};

// ── CheckoutApp ───────────────────────────────────────────────────────
const CheckoutApp: React.FC = () => {
  const { user, isAuthenticated } = useAuth();

  const [step, setStep] = useState<Step>('shipping');
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartTotal, setCartTotal] = useState(0);
  const [cartLoading, setCartLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [shipping, setShipping] = useState<ShippingForm>({
    firstName: user?.name?.split(' ')[0] ?? '',
    lastName: user?.name?.split(' ')[1] ?? '',
    address: '',
    city: '',
    zip: '',
    email: user?.email ?? '',
  });

  const [payment, setPayment] = useState<PaymentForm>({
    cardNumber: '4242 4242 4242 4242',
    expiry: '12/26',
    cvv: '123',
    nameOnCard: user?.name ?? '',
  });

  // ── Load cart from server (not localStorage) ────────────────────────
  useEffect(() => {
    if (!isAuthenticated) {
      setCartLoading(false);
      return;
    }

    cartApi
      .get()
      .then((data) => {
        setCartItems(data.items);
        setCartTotal(data.total);
      })
      .catch((err) => {
        console.error('[Checkout] Failed to load cart:', err);
      })
      .finally(() => setCartLoading(false));

    // Also keep in sync if Cart MFE emits an update while on this page
    const off = EventBus.on('CART_UPDATED', ({ items, total }) => {
      setCartItems(items);
      setCartTotal(total);
    });

    return off;
  }, [isAuthenticated]);

  // Pre-fill form when user loads
  useEffect(() => {
    if (user) {
      setShipping((s) => ({
        ...s,
        firstName: s.firstName || user.name?.split(' ')[0] || '',
        lastName: s.lastName || user.name?.split(' ')[1] || '',
        email: s.email || user.email || '',
      }));
      setPayment((p) => ({
        ...p,
        nameOnCard: p.nameOnCard || user.name || '',
      }));
    }
  }, [user]);

  // ── Validation ──────────────────────────────────────────────────────
  const validateShipping = () => {
    const e: Record<string, string> = {};
    if (!shipping.firstName.trim()) e.firstName = 'Required';
    if (!shipping.lastName.trim()) e.lastName = 'Required';
    if (!shipping.address.trim()) e.address = 'Required';
    if (!shipping.city.trim()) e.city = 'Required';
    if (!shipping.zip.trim()) e.zip = 'Required';
    if (!shipping.email.trim()) e.email = 'Required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validatePayment = () => {
    const e: Record<string, string> = {};
    if (payment.cardNumber.replace(/\s/g, '').length < 16) e.cardNumber = 'Invalid card number';
    if (!payment.expiry.match(/^\d{2}\/\d{2}$/)) e.expiry = 'Format: MM/YY';
    if (payment.cvv.length < 3) e.cvv = 'Invalid CVV';
    if (!payment.nameOnCard.trim()) e.nameOnCard = 'Required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleNext = () => {
    if (step === 'shipping' && !validateShipping()) return;
    if (step === 'payment' && !validatePayment()) return;
    const idx = STEPS.indexOf(step);
    if (idx < STEPS.length - 1) setStep(STEPS[idx + 1]);
  };

  const handleBack = () => {
    const idx = STEPS.indexOf(step);
    if (idx > 0) setStep(STEPS[idx - 1]);
  };

  // ── Place order ─────────────────────────────────────────────────────
  // Calls POST /orders — server stores order and clears the cart.
  const handlePlaceOrder = async () => {
    setSubmitting(true);
    try {
      const payload: CreateOrderPayload = {
        items: cartItems,
        shipping: {
          firstName: shipping.firstName,
          lastName: shipping.lastName,
          address: shipping.address,
          city: shipping.city,
          zip: shipping.zip,
        },
        payment: { cardLast4: payment.cardNumber.slice(-4) },
      };

      const order = await ordersApi.create(payload);
      setOrderId(order.id);

      // Server has already cleared the cart.
      // Emit ORDER_PLACED so Shell + Cart MFE update their state.
      EventBus.emit('ORDER_PLACED', {
        orderId: order.id,
        items: cartItems.length,
        total: order.total,
      });

      setStep('success');
    } catch (err) {
      console.error('[Checkout] Order failed:', err);
    } finally {
      setSubmitting(false);
    }
  };

  // ── Not authenticated ───────────────────────────────────────────────
  if (!isAuthenticated) {
    return (
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '20px',
          }}
        >
          <Heading level={2}>Checkout</Heading>
          <MfeLabel name="Checkout MFE" port={3003} color={tokens.colors.success} />
        </div>
        <Card style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🔒</div>
          <Heading level={3} style={{ marginBottom: '8px', color: tokens.colors.textMuted }}>
            Sign in required
          </Heading>
          <Text muted size="sm" style={{ marginBottom: '20px' }}>
            Please sign in to proceed to checkout.
          </Text>
          <Button variant="secondary" onClick={() => EventBus.emit('NAVIGATE', { path: '/products' })}>
            Browse Products →
          </Button>
        </Card>
      </div>
    );
  }

  // ── Cart loading ────────────────────────────────────────────────────
  if (cartLoading) {
    return (
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '20px',
          }}
        >
          <Heading level={2}>Checkout</Heading>
          <MfeLabel name="Checkout MFE" port={3003} color={tokens.colors.success} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '80px' }}>
          <Spinner size={32} />
        </div>
      </div>
    );
  }

  // ── No items ────────────────────────────────────────────────────────
  if (cartItems.length === 0 && step !== 'success') {
    return (
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '20px',
          }}
        >
          <Heading level={2}>Checkout</Heading>
          <MfeLabel name="Checkout MFE" port={3003} color={tokens.colors.success} />
        </div>
        <Card style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🧾</div>
          <Heading level={3} style={{ marginBottom: '8px', color: tokens.colors.textMuted }}>
            No items to checkout
          </Heading>
          <Text muted size="sm" style={{ marginBottom: '20px' }}>
            Add items to your cart first
          </Text>
          <Button
            variant="secondary"
            onClick={() => EventBus.emit('NAVIGATE', { path: '/products' })}
          >
            Browse Products →
          </Button>
        </Card>
      </div>
    );
  }

  // ── Success ─────────────────────────────────────────────────────────
  if (step === 'success') {
    return (
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '20px',
          }}
        >
          <Heading level={2}>Checkout</Heading>
          <MfeLabel name="Checkout MFE" port={3003} color={tokens.colors.success} />
        </div>
        <Card style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div
            style={{
              fontSize: '64px',
              marginBottom: '16px',
              animation: 'shopSuccessBounce 0.4s ease',
            }}
          >
            <style>{`@keyframes shopSuccessBounce { 0%{transform:scale(0.5);opacity:0} 70%{transform:scale(1.1)} 100%{transform:scale(1);opacity:1} }`}</style>
            ✅
          </div>
          <Heading level={2} style={{ marginBottom: '8px', color: tokens.colors.success }}>
            Order Confirmed!
          </Heading>
          <div
            style={{
              display: 'inline-block',
              fontFamily: tokens.fonts.mono,
              fontSize: '12px',
              color: tokens.colors.textMuted,
              background: tokens.colors.surface2,
              border: `1px solid ${tokens.colors.border}`,
              padding: '4px 12px',
              borderRadius: tokens.radii.full,
              marginBottom: '16px',
            }}
          >
            {orderId}
          </div>
          <Text muted size="sm" style={{ marginBottom: '8px' }}>
            <code style={{ color: tokens.colors.success }}>ORDER_PLACED</code> event emitted ·
            cart cleared on server
          </Text>
          <Text muted size="sm" style={{ marginBottom: '24px' }}>
            Cart MFE, Shell badge, and Analytics MFEs are all notified
          </Text>
          <Button
            variant="secondary"
            onClick={() => EventBus.emit('NAVIGATE', { path: '/products' })}
          >
            Continue Shopping →
          </Button>
        </Card>
      </div>
    );
  }

  // ── Main checkout layout ─────────────────────────────────────────────
  return (
    <div>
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
            Checkout
          </Heading>
          <Text muted size="sm">
            Loaded from{' '}
            <code style={{ color: tokens.colors.success }}>checkoutMFE/CheckoutApp</code> · Cart
            from <code style={{ color: tokens.colors.success }}>GET /cart</code>
          </Text>
        </div>
        <MfeLabel name="Checkout MFE" port={3003} color={tokens.colors.success} />
      </div>

      <StepIndicator current={step} />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 300px',
          gap: '24px',
          alignItems: 'start',
        }}
      >
        {/* Form */}
        <Card padding="24px">
          {/* Shipping */}
          {step === 'shipping' && (
            <FormSection title="Shipping Address">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <Input
                  label="First Name"
                  value={shipping.firstName}
                  onChange={(e) => setShipping((s) => ({ ...s, firstName: e.target.value }))}
                  error={errors.firstName}
                />
                <Input
                  label="Last Name"
                  value={shipping.lastName}
                  onChange={(e) => setShipping((s) => ({ ...s, lastName: e.target.value }))}
                  error={errors.lastName}
                />
              </div>
              <Input
                label="Email"
                value={shipping.email}
                onChange={(e) => setShipping((s) => ({ ...s, email: e.target.value }))}
                error={errors.email}
              />
              <Input
                label="Address"
                value={shipping.address}
                onChange={(e) => setShipping((s) => ({ ...s, address: e.target.value }))}
                error={errors.address}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
                <Input
                  label="City"
                  value={shipping.city}
                  onChange={(e) => setShipping((s) => ({ ...s, city: e.target.value }))}
                  error={errors.city}
                />
                <Input
                  label="ZIP"
                  value={shipping.zip}
                  onChange={(e) => setShipping((s) => ({ ...s, zip: e.target.value }))}
                  error={errors.zip}
                />
              </div>
            </FormSection>
          )}

          {/* Payment */}
          {step === 'payment' && (
            <FormSection title="Payment Details">
              <Input
                label="Name on Card"
                value={payment.nameOnCard}
                onChange={(e) => setPayment((p) => ({ ...p, nameOnCard: e.target.value }))}
                error={errors.nameOnCard}
              />
              <Input
                label="Card Number"
                value={payment.cardNumber}
                onChange={(e) => setPayment((p) => ({ ...p, cardNumber: e.target.value }))}
                error={errors.cardNumber}
                placeholder="4242 4242 4242 4242"
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <Input
                  label="Expiry"
                  value={payment.expiry}
                  onChange={(e) => setPayment((p) => ({ ...p, expiry: e.target.value }))}
                  error={errors.expiry}
                  placeholder="MM/YY"
                />
                <Input
                  label="CVV"
                  value={payment.cvv}
                  onChange={(e) => setPayment((p) => ({ ...p, cvv: e.target.value }))}
                  error={errors.cvv}
                  placeholder="123"
                />
              </div>
              <div
                style={{
                  padding: '10px 12px',
                  background: 'rgba(94,212,160,0.08)',
                  border: `1px solid rgba(94,212,160,0.3)`,
                  borderRadius: tokens.radii.md,
                  fontSize: '11px',
                  color: tokens.colors.success,
                  fontFamily: tokens.fonts.mono,
                }}
              >
                🔒 Payments processed securely via Stripe SDK
              </div>
            </FormSection>
          )}

          {/* Review */}
          {step === 'review' && (
            <div>
              <FormSection title="Shipping To">
                <div
                  style={{
                    fontSize: '13px',
                    fontFamily: tokens.fonts.mono,
                    color: tokens.colors.textPrimary,
                    lineHeight: 1.7,
                  }}
                >
                  {shipping.firstName} {shipping.lastName}
                  <br />
                  {shipping.address}
                  <br />
                  {shipping.city}, {shipping.zip}
                  <br />
                  <span style={{ color: tokens.colors.textMuted }}>{shipping.email}</span>
                </div>
              </FormSection>
              <Divider />
              <FormSection title="Paying With">
                <div
                  style={{
                    fontSize: '13px',
                    fontFamily: tokens.fonts.mono,
                    color: tokens.colors.textPrimary,
                  }}
                >
                  💳 •••• •••• •••• {payment.cardNumber.slice(-4)}
                  <span style={{ color: tokens.colors.textMuted, marginLeft: '8px' }}>
                    exp {payment.expiry}
                  </span>
                </div>
              </FormSection>
              <Divider />
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '4px 0',
                }}
              >
                <Text>Order total</Text>
                <div
                  style={{
                    fontFamily: tokens.fonts.head,
                    fontSize: '22px',
                    fontWeight: 700,
                    color: tokens.colors.success,
                  }}
                >
                  ${cartTotal.toFixed(2)}
                </div>
              </div>
            </div>
          )}

          {/* Nav buttons */}
          <div
            style={{
              display: 'flex',
              gap: '12px',
              marginTop: '24px',
              justifyContent: 'flex-end',
            }}
          >
            {step !== 'shipping' && (
              <Button variant="ghost" onClick={handleBack}>
                ← Back
              </Button>
            )}
            {step !== 'review' ? (
              <Button variant="primary" onClick={handleNext}>
                Continue →
              </Button>
            ) : (
              <Button
                variant="success"
                size="lg"
                onClick={handlePlaceOrder}
                loading={submitting}
              >
                {submitting ? '' : `Place Order · $${cartTotal.toFixed(2)}`}
              </Button>
            )}
          </div>
        </Card>

        {/* Sidebar */}
        <div>
          <OrderSummary items={cartItems} total={cartTotal} />
          <div
            style={{
              marginTop: '16px',
              padding: '12px 16px',
              background: tokens.colors.surface,
              border: `1px solid ${tokens.colors.border}`,
              borderRadius: tokens.radii.lg,
              fontFamily: tokens.fonts.mono,
              fontSize: '10px',
              color: tokens.colors.textMuted,
              lineHeight: 1.8,
            }}
          >
            <div style={{ color: tokens.colors.success, marginBottom: '6px' }}>
              🌐 API calls
            </div>
            <div>
              ← <span style={{ color: tokens.colors.success }}>GET /cart</span> on mount
            </div>
            <div>
              → <span style={{ color: tokens.colors.success }}>POST /orders</span> on submit
            </div>
            <div style={{ marginTop: '4px', color: tokens.colors.brand }}>⚡ EventBus</div>
            <div>← CART_UPDATED (live sync)</div>
            <div>→ ORDER_PLACED</div>
            <div>→ NAVIGATE</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CheckoutApp;
