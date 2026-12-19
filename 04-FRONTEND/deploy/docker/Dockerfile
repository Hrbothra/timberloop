# ==========================================
# MULTI-STAGE PRODUCTION DOCKERFILE
# Build context: 04-FRONTEND
# ==========================================

# Stage 1: Build the React application
FROM node:22-alpine AS builder

WORKDIR /usr/src/timberloop
RUN chown -R node:node /usr/src/timberloop
USER node

# Install dependencies first for better caching
COPY --chown=node:node app/config/package.json app/config/package-lock.json ./app/config/
RUN cd app/config && npm ci && mv node_modules ../node_modules

# Copy the rest of the application code
COPY --chown=node:node app/ ./app/

# Build the application
RUN cd app/config && npm run build

# Stage 2: Serve the application with Nginx (non-root)
FROM nginxinc/nginx-unprivileged:alpine

COPY --chown=nginx:nginx deploy/nginx/nginx.conf /etc/nginx/conf.d/default.conf
COPY --chown=nginx:nginx deploy/nginx/snippets/ /etc/nginx/snippets/
COPY --chown=nginx:nginx --from=builder /usr/src/timberloop/app/dist /usr/share/nginx/html

USER nginx
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:8080/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
