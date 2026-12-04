# build stage
FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# serve stage
# non-root nginx on :8080, so the container runs read-only with every capability dropped
FROM nginxinc/nginx-unprivileged:1.31-alpine
# patched OS packages on every build (the weekly scheduled run rebuilds this layer)
USER root
RUN apk upgrade --no-cache
USER 101
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
HEALTHCHECK CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/"]
