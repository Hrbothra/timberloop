# ==========================================
# MULTI-STAGE PRODUCTION DOCKERFILE
# ==========================================

# Stage 1: Build the React application
FROM node:20-alpine AS builder

WORKDIR /app

# Switch to node user for the build process (least privilege)
RUN chown -R node:node /app
USER node

# Install dependencies first for better caching
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci

# Copy the rest of the application code
COPY --chown=node:node . .

# Build the application
RUN npm run build

# Stage 2: Serve the application with Nginx (non-root)
FROM nginxinc/nginx-unprivileged:alpine

# Copy custom Nginx configuration with unprivileged ownership
COPY --chown=nginx:nginx nginx.conf /etc/nginx/conf.d/default.conf

# Copy the built assets from the builder stage with unprivileged ownership
COPY --chown=nginx:nginx --from=builder /app/dist /usr/share/nginx/html

# Explicit non-root execution
USER nginx

# Unprivileged nginx listens on 8080 by default
EXPOSE 8080

# Health check to ensure Nginx is running
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:8080/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
