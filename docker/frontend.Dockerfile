# ==========================================
# 1. Build Stage
# ==========================================
FROM node:20-slim AS builder

WORKDIR /app

# Copy monorepo workspace files
COPY package.json package-lock.json tsconfig.json ./
COPY packages/shared-types packages/shared-types
COPY apps/frontend apps/frontend

# Install dependencies
RUN npm clean-install

# Set env VITE_API_URL to relative root for same-origin proxying in Docker
ENV VITE_API_URL="/"

# Build shared-types, then build frontend React app
RUN npm run build -w packages/shared-types
RUN npm run build -w apps/frontend

# ==========================================
# 2. Production Stage
# ==========================================
FROM nginx:alpine

# Copy custom Nginx configuration
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf

# Copy static assets from build stage
COPY --from=builder /app/apps/frontend/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
