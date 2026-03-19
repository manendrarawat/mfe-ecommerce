// ─── @shop/events ───────────────────────────────────────────────────
// Typed, singleton EventBus for cross-MFE communication.
// All MFEs communicate exclusively through this bus — never directly.
// ────────────────────────────────────────────────────────────────────

export interface Product {
  id: number;
  name: string;
  price: number;
  emoji: string;
  category: string;
}

// ── Event payload type map ────────────────────────────────────────────
export interface EventPayloadMap {
  ADD_TO_CART: { product: Product; qty: number };
  REMOVE_FROM_CART: { productId: number };
  CART_UPDATED: { items: CartItem[]; total: number };
  CHECKOUT_INITIATED: { cartId: string };
  ORDER_PLACED: { orderId: string; items: number; total: number };
  PRODUCT_VIEWED: { productId: number };
  USER_SIGNED_IN: { userId: string; email: string };
  USER_SIGNED_OUT: Record<string, never>;
  NAVIGATE: { path: string };
}

export type EventType = keyof EventPayloadMap;
export type EventHandler<T extends EventType> = (payload: EventPayloadMap[T]) => void;

export interface CartItem extends Product {
  qty: number;
}

// ── Singleton EventBus ────────────────────────────────────────────────
// Stored on window so all MFEs share the exact same instance,
// regardless of which bundle they were loaded from.

declare global {
  interface Window {
    __SHOP_EVENT_BUS__: EventBusInstance;
  }
}

interface EventBusInstance {
  emit<T extends EventType>(type: T, payload: EventPayloadMap[T]): void;
  on<T extends EventType>(type: T, handler: EventHandler<T>): () => void;
  off<T extends EventType>(type: T, handler: EventHandler<T>): void;
  once<T extends EventType>(type: T, handler: EventHandler<T>): void;
  clear(type?: EventType): void;
}

function createEventBus(): EventBusInstance {
  const handlers = new Map<EventType, Set<EventHandler<any>>>();

  return {
    emit<T extends EventType>(type: T, payload: EventPayloadMap[T]) {
      if (process.env.NODE_ENV === 'development') {
        console.log(`[EventBus] 📡 ${type}`, payload);
      }

      // Dispatch as a native CustomEvent so devtools can observe it
      window.dispatchEvent(
        new CustomEvent(`shop:${type}`, { detail: payload })
      );

      const set = handlers.get(type);
      if (set) {
        set.forEach((fn) => {
          try {
            fn(payload);
          } catch (err) {
            console.error(`[EventBus] Handler error for ${type}:`, err);
          }
        });
      }
    },

    on<T extends EventType>(type: T, handler: EventHandler<T>): () => void {
      if (!handlers.has(type)) {
        handlers.set(type, new Set());
      }
      handlers.get(type)!.add(handler);
      // Returns an unsubscribe function
      return () => this.off(type, handler);
    },

    off<T extends EventType>(type: T, handler: EventHandler<T>) {
      handlers.get(type)?.delete(handler);
    },

    once<T extends EventType>(type: T, handler: EventHandler<T>) {
      const wrapper: EventHandler<T> = (payload) => {
        handler(payload);
        this.off(type, wrapper);
      };
      this.on(type, wrapper);
    },

    clear(type?: EventType) {
      if (type) {
        handlers.delete(type);
      } else {
        handlers.clear();
      }
    },
  };
}

// Ensure singleton across all MFE bundles
if (!window.__SHOP_EVENT_BUS__) {
  window.__SHOP_EVENT_BUS__ = createEventBus();
}

export const EventBus = window.__SHOP_EVENT_BUS__;
export default EventBus;
