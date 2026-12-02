FROM node:24-alpine AS builder
WORKDIR /app

ARG VITE_GAME_WS_URL=wss://ws-dungeoncrawl2d.austinwasinger.com/ws
ENV VITE_GAME_WS_URL=${VITE_GAME_WS_URL}

COPY package.json package-lock.json ./
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/content/package.json packages/content/package.json
COPY packages/engine/package.json packages/engine/package.json
COPY packages/game-server/package.json packages/game-server/package.json
COPY packages/client/package.json packages/client/package.json

RUN npm ci --workspace=@dc2d/client --workspace=@dc2d/engine --workspace=@dc2d/content --workspace=@dc2d/contracts --include-workspace-root

COPY tsconfig.base.json ./
COPY assets/music assets/music
COPY packages/contracts packages/contracts
COPY packages/content packages/content
COPY packages/engine packages/engine
COPY packages/client packages/client

RUN npm run build -w @dc2d/client

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

COPY infra/home-server/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/packages/client/dist /usr/share/nginx/html

EXPOSE 8080
