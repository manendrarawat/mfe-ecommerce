// ─── shell/src/index.tsx ─────────────────────────────────────────────
// IMPORTANT: Module Federation requires a dynamic import bootstrap.
// The actual app code lives in bootstrap.tsx — this file just kicks
// off the async chunk that allows shared modules to be negotiated
// before any code executes.
// ────────────────────────────────────────────────────────────────────
import('./bootstrap');
