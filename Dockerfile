# Dockerfile — builds any of the 4 MFE apps
# ARG APP = shell | product-mfe | cart-mfe | checkout-mfe
# ARG PORT = 3000 | 3001 | 3002 | 3003

FROM node:20-alpine AS base
WORKDIR /app
RUN npm install -g yarn

# ── Install dependencies ──────────────────────────────────────────────
FROM base AS deps
COPY package.json yarn.lock* ./
COPY packages/ui/package.json      ./packages/ui/package.json
COPY packages/auth/package.json    ./packages/auth/package.json
COPY packages/api/package.json     ./packages/api/package.json
COPY packages/events/package.json  ./packages/events/package.json
ARG APP
COPY ${APP}/package.json ./${APP}/package.json
RUN yarn install --frozen-lockfile

# ── Build ─────────────────────────────────────────────────────────────
FROM deps AS builder
COPY . .
ARG APP
RUN yarn workspace ${APP} build

# ── Serve with nginx ──────────────────────────────────────────────────
FROM nginx:alpine AS runner
ARG APP
ARG PORT=3000
COPY --from=builder /app/${APP}/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE ${PORT}
CMD ["nginx", "-g", "daemon off;"]
