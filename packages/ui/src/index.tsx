// ─── @shop/ui ────────────────────────────────────────────────────────
// Shared React design system consumed by all MFEs as a singleton.
// All components use CSS-in-JS via inline styles + CSS variables.
// ────────────────────────────────────────────────────────────────────
import React, {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  HTMLAttributes,
  ReactNode,
  useEffect,
  useRef,
  CSSProperties,
} from 'react';

// ── Design tokens (injected as CSS vars by Shell) ─────────────────────
export const tokens = {
  colors: {
    brand: '#6e8efb',
    brandDark: '#4a6cf7',
    success: '#5ed4a0',
    warning: '#f5a623',
    danger: '#fb6060',
    shell: '#e060fb',
    textPrimary: '#e8e8f0',
    textMuted: '#7a7a8c',
    surface: '#16161a',
    surface2: '#1e1e24',
    surface3: '#26262e',
    border: 'rgba(255,255,255,0.08)',
    borderBright: 'rgba(255,255,255,0.18)',
  },
  radii: { sm: '6px', md: '8px', lg: '12px', xl: '16px', full: '999px' },
  fonts: { mono: '"DM Mono", monospace', head: '"Syne", sans-serif' },
};

// ── Button ────────────────────────────────────────────────────────────
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

const variantStyles: Record<ButtonVariant, CSSProperties> = {
  primary:   { background: tokens.colors.brand,   color: '#fff',  border: 'none' },
  secondary: { background: 'transparent',          color: tokens.colors.brand, border: `1px solid ${tokens.colors.brand}` },
  ghost:     { background: tokens.colors.surface2, color: tokens.colors.textPrimary, border: `1px solid ${tokens.colors.border}` },
  danger:    { background: tokens.colors.danger,   color: '#fff',  border: 'none' },
  success:   { background: tokens.colors.success,  color: '#000',  border: 'none' },
};

const sizeStyles: Record<ButtonSize, CSSProperties> = {
  sm: { padding: '6px 12px', fontSize: '11px' },
  md: { padding: '9px 18px', fontSize: '12px' },
  lg: { padding: '13px 24px', fontSize: '13px' },
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  children,
  disabled,
  style,
  ...rest
}) => (
  <button
    disabled={disabled || loading}
    style={{
      ...variantStyles[variant],
      ...sizeStyles[size],
      width: fullWidth ? '100%' : undefined,
      borderRadius: tokens.radii.md,
      cursor: disabled || loading ? 'not-allowed' : 'pointer',
      fontFamily: tokens.fonts.mono,
      fontWeight: 500,
      transition: 'opacity 0.15s, transform 0.1s',
      opacity: disabled || loading ? 0.6 : 1,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '8px',
      ...style,
    }}
    {...rest}
  >
    {loading ? <Spinner size={14} /> : children}
  </button>
);

// ── Input ─────────────────────────────────────────────────────────────
export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input: React.FC<InputProps> = ({ label, error, style, ...rest }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
    {label && (
      <label style={{ fontSize: '10px', color: tokens.colors.textMuted, letterSpacing: '0.5px', fontFamily: tokens.fonts.mono }}>
        {label.toUpperCase()}
      </label>
    )}
    <input
      style={{
        background: tokens.colors.surface2,
        border: `1px solid ${error ? tokens.colors.danger : tokens.colors.border}`,
        color: tokens.colors.textPrimary,
        padding: '9px 12px',
        borderRadius: tokens.radii.md,
        fontSize: '12px',
        fontFamily: tokens.fonts.mono,
        outline: 'none',
        width: '100%',
        boxSizing: 'border-box',
        transition: 'border-color 0.2s',
        ...style,
      }}
      {...rest}
    />
    {error && <span style={{ fontSize: '10px', color: tokens.colors.danger }}>{error}</span>}
  </div>
);

// ── Card ──────────────────────────────────────────────────────────────
export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: string;
  hover?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  padding = '20px',
  hover = false,
  style,
  ...rest
}) => (
  <div
    style={{
      background: tokens.colors.surface,
      border: `1px solid ${tokens.colors.border}`,
      borderRadius: tokens.radii.lg,
      padding,
      transition: hover ? 'border-color 0.2s, transform 0.2s' : undefined,
      ...style,
    }}
    {...rest}
  >
    {children}
  </div>
);

// ── Badge ─────────────────────────────────────────────────────────────
export type BadgeVariant = 'brand' | 'success' | 'warning' | 'danger' | 'neutral';

export interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
}

const badgeColors: Record<BadgeVariant, { bg: string; color: string; border: string }> = {
  brand:   { bg: 'rgba(110,142,251,0.1)', color: tokens.colors.brand,   border: 'rgba(110,142,251,0.3)' },
  success: { bg: 'rgba(94,212,160,0.1)',  color: tokens.colors.success,  border: 'rgba(94,212,160,0.3)' },
  warning: { bg: 'rgba(245,166,35,0.1)',  color: tokens.colors.warning,  border: 'rgba(245,166,35,0.3)' },
  danger:  { bg: 'rgba(251,96,96,0.1)',   color: tokens.colors.danger,   border: 'rgba(251,96,96,0.3)' },
  neutral: { bg: tokens.colors.surface3,  color: tokens.colors.textMuted, border: tokens.colors.border },
};

export const Badge: React.FC<BadgeProps> = ({ variant = 'neutral', children }) => {
  const c = badgeColors[variant];
  return (
    <span
      style={{
        background: c.bg,
        color: c.color,
        border: `1px solid ${c.border}`,
        padding: '2px 8px',
        borderRadius: tokens.radii.full,
        fontSize: '10px',
        fontFamily: tokens.fonts.mono,
        fontWeight: 500,
        display: 'inline-block',
      }}
    >
      {children}
    </span>
  );
};

// ── Spinner ───────────────────────────────────────────────────────────
export const Spinner: React.FC<{ size?: number; color?: string }> = ({
  size = 20,
  color = tokens.colors.brand,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    style={{ animation: 'shop-spin 0.8s linear infinite' }}
  >
    <style>{`@keyframes shop-spin { to { transform: rotate(360deg); } }`}</style>
    <circle cx="12" cy="12" r="10" stroke={color} strokeWidth="2" strokeOpacity="0.2" />
    <path d="M12 2a10 10 0 0 1 10 10" stroke={color} strokeWidth="2" strokeLinecap="round" />
  </svg>
);

// ── Toast ─────────────────────────────────────────────────────────────
export type ToastType = 'info' | 'success' | 'warning' | 'error';

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
}

const toastColors: Record<ToastType, string> = {
  info:    tokens.colors.brand,
  success: tokens.colors.success,
  warning: tokens.colors.warning,
  error:   tokens.colors.danger,
};

const toastIcons: Record<ToastType, string> = {
  info: 'ℹ️', success: '✅', warning: '⚠️', error: '❌',
};

export const Toast: React.FC<{ toast: ToastMessage; onClose: (id: string) => void }> = ({
  toast,
  onClose,
}) => {
  useEffect(() => {
    const t = setTimeout(() => onClose(toast.id), 3000);
    return () => clearTimeout(t);
  }, [toast.id, onClose]);

  return (
    <div
      style={{
        background: tokens.colors.surface,
        border: `1px solid ${toastColors[toast.type]}`,
        borderRadius: tokens.radii.md,
        padding: '10px 14px',
        fontSize: '12px',
        fontFamily: tokens.fonts.mono,
        color: tokens.colors.textPrimary,
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        minWidth: '240px',
        boxShadow: '0 4px 24px rgba(0,0,0,0.4)',
        animation: 'shopToastIn 0.25s ease',
      }}
    >
      <style>{`@keyframes shopToastIn { from { opacity:0; transform: translateX(16px); } }`}</style>
      <span style={{ fontSize: '14px' }}>{toastIcons[toast.type]}</span>
      <span>{toast.message}</span>
    </div>
  );
};

// ── ToastContainer ────────────────────────────────────────────────────
import { useState, useCallback } from 'react';

export function useToast() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return { toasts, addToast, removeToast };
}

export const ToastContainer: React.FC<{
  toasts: ToastMessage[];
  onClose: (id: string) => void;
}> = ({ toasts, onClose }) => (
  <div
    style={{
      position: 'fixed',
      top: '72px',
      right: '16px',
      zIndex: 9999,
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
    }}
  >
    {toasts.map((t) => (
      <Toast key={t.id} toast={t} onClose={onClose} />
    ))}
  </div>
);

// ── Modal ─────────────────────────────────────────────────────────────
export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ open, onClose, title, children }) => {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    if (open) document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      ref={overlayRef}
      onClick={(e) => e.target === overlayRef.current && onClose()}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.6)',
        zIndex: 9998,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
    >
      <div
        style={{
          background: tokens.colors.surface,
          border: `1px solid ${tokens.colors.borderBright}`,
          borderRadius: tokens.radii.xl,
          padding: '24px',
          width: '100%',
          maxWidth: '480px',
          maxHeight: '80vh',
          overflowY: 'auto',
        }}
      >
        {title && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '20px',
            }}
          >
            <h2 style={{ fontFamily: tokens.fonts.head, fontSize: '18px', fontWeight: 700, color: tokens.colors.textPrimary, margin: 0 }}>
              {title}
            </h2>
            <button
              onClick={onClose}
              style={{ background: 'none', border: 'none', color: tokens.colors.textMuted, cursor: 'pointer', fontSize: '18px' }}
            >
              ✕
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
};

// ── Divider ───────────────────────────────────────────────────────────
export const Divider: React.FC = () => (
  <hr style={{ border: 'none', borderTop: `1px solid ${tokens.colors.border}`, margin: '16px 0' }} />
);

// ── Typography ────────────────────────────────────────────────────────
export const Heading: React.FC<{ level?: 1 | 2 | 3; children: ReactNode; style?: CSSProperties }> = ({
  level = 2,
  children,
  style,
}) => {
  const sizes = { 1: '24px', 2: '18px', 3: '14px' };
  const Tag = `h${level}` as 'h1' | 'h2' | 'h3';
  return (
    <Tag
      style={{
        fontFamily: tokens.fonts.head,
        fontSize: sizes[level],
        fontWeight: 700,
        letterSpacing: '-0.3px',
        color: tokens.colors.textPrimary,
        margin: 0,
        ...style,
      }}
    >
      {children}
    </Tag>
  );
};

export const Text: React.FC<{ muted?: boolean; size?: 'sm' | 'md'; children: ReactNode; style?: CSSProperties }> = ({
  muted = false,
  size = 'md',
  children,
  style,
}) => (
  <p
    style={{
      fontFamily: tokens.fonts.mono,
      fontSize: size === 'sm' ? '11px' : '13px',
      color: muted ? tokens.colors.textMuted : tokens.colors.textPrimary,
      margin: 0,
      lineHeight: 1.6,
      ...style,
    }}
  >
    {children}
  </p>
);

// ── MFE Label (debug helper) ──────────────────────────────────────────
export const MfeLabel: React.FC<{ name: string; port: number; color: string }> = ({ name, port, color }) => (
  <div
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '6px',
      fontSize: '10px',
      fontFamily: tokens.fonts.mono,
      color,
      background: `${color}11`,
      border: `1px solid ${color}44`,
      padding: '3px 10px',
      borderRadius: tokens.radii.full,
    }}
  >
    <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: color, display: 'inline-block' }} />
    {name} · :{port}
  </div>
);
