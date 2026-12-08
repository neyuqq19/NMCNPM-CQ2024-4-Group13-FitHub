# syntax=docker/dockerfile:1

FROM node:22-slim AS builder
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app/src

COPY src/package.json src/package-lock.json ./
COPY src/shared/package.json ./shared/
COPY src/backend/package.json ./backend/
COPY src/web-client/package.json ./web-client/
COPY src/mobile-client/package.json ./mobile-client/

RUN npm ci --ignore-scripts

COPY src/shared ./shared
COPY src/backend ./backend

RUN npx prisma generate --schema=backend/prisma/schema.prisma \
  && npm run build -w @fithub/contracts \
  && npm run build -w @fithub/api

FROM node:22-slim AS runner
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app/src

COPY src/package.json src/package-lock.json ./
COPY src/shared/package.json ./shared/
COPY src/backend/package.json ./backend/
COPY src/web-client/package.json ./web-client/
COPY src/mobile-client/package.json ./mobile-client/

RUN npm ci --omit=dev --ignore-scripts --workspace=@fithub/contracts --workspace=@fithub/api --include-workspace-root=false

COPY --from=builder /app/src/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/src/node_modules/@prisma/client ./node_modules/@prisma/client
COPY --from=builder /app/src/shared/dist ./shared/dist
COPY --from=builder /app/src/backend/dist ./backend/dist
COPY --from=builder /app/src/backend/prisma ./backend/prisma

WORKDIR /app/src/backend
EXPOSE 3000

CMD ["node", "dist/src/main.js"]
