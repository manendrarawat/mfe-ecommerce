// ─── product-mfe/src/ProductApp.tsx ──────────────────────────────────
// Exposed as './ProductApp' via Module Federation.
// Consumed by Shell: import('productMFE/ProductApp')
//
// Responsibilities:
//   • Fetch & display product catalog from GET /products
//   • Search + category filter
//   • On "Add to Cart": emits ADD_TO_CART via EventBus
//     → Cart MFE listens and calls PUT /cart/items on the server
//     → If user is not signed in, Cart MFE will prompt them to log in
// ────────────────────────────────────────────────────────────────────
import React, { useState, useEffect, useCallback, CSSProperties } from 'react';
import { EventBus } from '@shop/events';
import type { Product } from '@shop/events';
import { productsApi } from '@shop/api';
import {
  Button,
  Card,
  Badge,
  Spinner,
  Heading,
  Text,
  Input,
  MfeLabel,
  tokens,
} from '@shop/ui';

// ── Product Card ──────────────────────────────────────────────────────
const ProductCard: React.FC<{ product: Product; onAdd: (p: Product) => void }> = ({
  product,
  onAdd,
}) => {
  const [adding, setAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const handleAdd = async () => {
    setAdding(true);
    // Emit ADD_TO_CART — Cart MFE listens and calls the API
    EventBus.emit('ADD_TO_CART', { product, qty: 1 });
    EventBus.emit('PRODUCT_VIEWED', { productId: product.id });
    await new Promise((r) => setTimeout(r, 400));
    setAdding(false);
    setJustAdded(true);
    onAdd(product);
    setTimeout(() => setJustAdded(false), 2000);
  };

  return (
    <Card
      hover
      style={{
        display: 'flex',
        flexDirection: 'column',
        cursor: 'default',
        transition: 'border-color 0.2s, transform 0.2s',
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(110,142,251,0.4)';
        (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-2px)';
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor = tokens.colors.border;
        (e.currentTarget as HTMLDivElement).style.transform = 'none';
      }}
      padding="0"
    >
      {/* Product image area */}
      <div
        style={{
          height: '140px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '52px',
          background: tokens.colors.surface2,
          borderBottom: `1px solid ${tokens.colors.border}`,
          borderRadius: `${tokens.radii.lg} ${tokens.radii.lg} 0 0`,
          userSelect: 'none',
        }}
      >
        {product.emoji}
      </div>

      {/* Info */}
      <div
        style={{
          padding: '14px',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
          }}
        >
          <Heading level={3}>{product.name}</Heading>
          <Badge variant="neutral">{product.category}</Badge>
        </div>

        <div
          style={{
            fontFamily: tokens.fonts.head,
            fontSize: '20px',
            fontWeight: 700,
            color: tokens.colors.brand,
          }}
        >
          ${product.price}
        </div>

        <Button
          variant={justAdded ? 'success' : 'secondary'}
          size="sm"
          fullWidth
          loading={adding}
          onClick={handleAdd}
          style={{ marginTop: 'auto' }}
        >
          {adding ? '' : justAdded ? '✓ Added!' : '+ Add to Cart'}
        </Button>
      </div>
    </Card>
  );
};

// ── Category Filter ───────────────────────────────────────────────────
const CategoryFilter: React.FC<{
  categories: string[];
  active: string;
  onChange: (c: string) => void;
}> = ({ categories, active, onChange }) => (
  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
    {['All', ...categories].map((cat) => {
      const value = cat === 'All' ? '' : cat;
      const isActive = active === value;
      return (
        <button
          key={cat}
          onClick={() => onChange(value)}
          style={{
            fontFamily: tokens.fonts.mono,
            fontSize: '11px',
            padding: '5px 12px',
            borderRadius: tokens.radii.full,
            cursor: 'pointer',
            border: `1px solid ${isActive ? tokens.colors.brand : tokens.colors.border}`,
            background: isActive ? 'rgba(110,142,251,0.1)' : 'transparent',
            color: isActive ? tokens.colors.brand : tokens.colors.textMuted,
            transition: 'all 0.15s',
          }}
        >
          {cat}
        </button>
      );
    })}
  </div>
);

// ── Main ProductApp ───────────────────────────────────────────────────
const ProductApp: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  // Fetch products + categories from the Express API
  useEffect(() => {
    setLoading(true);
    Promise.all([
      productsApi.list({ category: category || undefined, q: search || undefined }),
      productsApi.categories(),
    ])
      .then(([prods, cats]) => {
        setProducts(prods);
        setCategories(cats);
      })
      .catch((err) => console.error('[ProductApp] fetch error:', err))
      .finally(() => setLoading(false));
  }, [search, category]);

  const handleAdded = useCallback((_product: Product) => {
    // Visual feedback handled inside ProductCard (justAdded state)
  }, []);

  return (
    <div>
      {/* MFE Header */}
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
            Product Catalog
          </Heading>
          <Text muted size="sm">
            Loaded from{' '}
            <code style={{ color: tokens.colors.brand }}>productMFE/ProductApp</code> · Data
            from <code style={{ color: tokens.colors.success }}>GET /products</code>
          </Text>
        </div>
        <MfeLabel name="Product MFE" port={3001} color={tokens.colors.brand} />
      </div>

      {/* Search + Filter */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          marginBottom: '24px',
        }}
      >
        <Input
          placeholder="Search products…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <CategoryFilter
          categories={categories}
          active={category}
          onChange={setCategory}
        />
      </div>

      {/* Grid */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '60px' }}>
          <Spinner size={32} />
        </div>
      ) : products.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '60px',
            color: tokens.colors.textMuted,
            fontFamily: tokens.fonts.mono,
            fontSize: '13px',
          }}
        >
          No products found.
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            gap: '16px',
          }}
        >
          {products.map((p) => (
            <ProductCard key={p.id} product={p} onAdd={handleAdded} />
          ))}
        </div>
      )}

      {/* EventBus info */}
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
        <div style={{ marginBottom: '8px', color: tokens.colors.brand }}>
          ⚡ Events emitted · 🌐 API calls made by this MFE
        </div>
        <div>
          → <span style={{ color: tokens.colors.warning }}>ADD_TO_CART</span>
          {'  { product, qty }'}
          {'  '}
          <span style={{ color: tokens.colors.textMuted }}>
            (Cart MFE handles the API call)
          </span>
        </div>
        <div>
          → <span style={{ color: tokens.colors.textMuted }}>PRODUCT_VIEWED</span>
          {'  { productId }'}
        </div>
        <div style={{ marginTop: '6px' }}>
          ← <span style={{ color: tokens.colors.success }}>GET /products</span>
          {'  (on mount + filter change)'}
        </div>
        <div>
          ← <span style={{ color: tokens.colors.success }}>GET /products/categories</span>
        </div>
      </div>
    </div>
  );
};

export default ProductApp;
