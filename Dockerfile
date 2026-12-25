FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json .npmrc ./
RUN npm ci

COPY . .
RUN CLIENT_ID=__CLIENT_ID__ APP_URL=__APP_URL__ npm run build


FROM caddy:2-alpine

COPY caddy/Caddyfile /etc/caddy/Caddyfile
COPY --from=builder /app/dist /srv

CMD ["sh", "-ec", ": \"${CLIENT_ID:?}\" \"${APP_URL:?}\"; sed -i \"s|__CLIENT_ID__|$CLIENT_ID|g; s|__APP_URL__|$APP_URL|g\" /srv/assets/*.js; exec caddy run --config /etc/caddy/Caddyfile"]
