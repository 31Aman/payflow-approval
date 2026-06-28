# ==========================================
# 1. Build Stage
# ==========================================
FROM node:20-slim AS builder

WORKDIR /app

# Install openssl for Prisma
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

# Copy workspace configs
COPY package.json package-lock.json tsconfig.json ./
COPY packages/shared-types packages/shared-types
COPY apps/backend apps/backend

# Install all dependencies (including devDependencies)
RUN npm clean-install

# Build all monorepo assets
RUN npm run build -w packages/shared-types
RUN npm run build -w apps/backend

# Prune dev dependencies for production size
RUN npm prune --omit=dev

# ==========================================
# 2. Production Stage
# ==========================================
FROM node:20-slim AS runner

WORKDIR /app

# Install openssl for Prisma
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

# Copy built node_modules and output from builder
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/packages/shared-types ./packages/shared-types
COPY --from=builder /app/apps/backend ./apps/backend

EXPOSE 3001

ENV NODE_ENV=production
ENV PORT=3001

WORKDIR /app/apps/backend

# CMD runs migrations first, then starts backend
CMD sh -c "npx prisma migrate deploy && npx prisma db seed && node dist/server.js"
